// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// Draws a run's world (world.js) as a lantern-lit diorama and answers "which tile is under the mouse".

import { THREE, gfx, shared, renderScene, litMaterial } from './gfx.js';
import { Vox, vox, model, mats } from './models.js';
import { T, W, H, KINDS, idx, inside, footprint, biomeAt } from './world.js';
import { FOES, HERALDS, LOOKS } from './data.js';
import { hash2, fbm, clamp, lerp } from './util.js';

const S = 4; // terrain cells per tile edge
export const SIGIL = { broodmother: 0xc070ff, colossus: 0x8dffb0, ashdrake: 0xff6a2a, rimewyrm: 0x9fe8ff, tempest: 0xffe08a };
export const STONE = { atk: 0xff8a5a, def: 0x7fc4ff, lore: 0xc08aff };
// What drifts in a region's air: fireflies, spores, embers, snow, rain. One pool of specks follows the camera.
const MOTES = { drift: [0.25, 0.15, 0, 0.05], rise: [0.2, 0.2, 0.7, 0.05], fall: [0.5, 0.2, -0.9, 0.055], rain: [0.1, 0.05, -9, 0.03] }; // [sway, wander, lift, size]
class Motes {
  constructor(scene, n = 150) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.p = Array.from({ length: n }, (_, i) => ({ x: hash2(i, 1, 7) * 18 - 9, y: hash2(i, 2, 7) * 5, z: hash2(i, 3, 7) * 18 - 9, ph: i * 2.4 }));
    this.m = new THREE.Matrix4(); this.c = new THREE.Color(); this.now = new THREE.Color(0);
    scene.add(this.mesh);
  }
  update(dt, t, target, look) {
    const [hex, how] = look.mote, [sway, wander, lift, size] = MOTES[how], rain = how === 'rain';
    this.now.lerp(this.c.set(hex), 1 - Math.exp(-dt * 2));
    this.mesh.material.color.copy(this.now).multiplyScalar(how === 'fall' ? 1.1 : 2.2);
    this.p.forEach((p, i) => {
      p.y += lift * dt; p.x += Math.sin(t * 0.7 + p.ph) * sway * dt + (rain ? -2.2 * dt : 0); p.z += Math.cos(t * 0.5 + p.ph * 1.3) * wander * dt;
      if (p.y > 5) p.y -= 5; if (p.y < 0) p.y += 5; if (p.x < -9) p.x += 18; if (p.x > 9) p.x -= 18;
      const tw = how === 'drift' ? 0.4 + 0.6 * Math.max(0, Math.sin(t * 1.7 + p.ph)) : 1;
      this.m.makeScale(size * tw, size * (rain ? 9 : 1) * tw, size * tw).setPosition(target.x + p.x, p.y + 0.2, target.z + p.z);
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class WorldView {
  constructor(run) {
    this.run = run;
    const scene = this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
    this.target = new THREE.Vector3(run.hero.x + 0.5, 0, run.hero.y + 0.5);
    this.goal = this.target.clone();
    this.viewH = 11.5; this.follow = true;

    scene.add(new THREE.HemisphereLight(0x7890d8, 0x1c1826, 0.8));
    const moon = this.moon = new THREE.DirectionalLight(0xa9bcff, 1.5);
    moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0015; moon.shadow.normalBias = 0.03;
    const sc = moon.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 90;
    scene.add(moon, moon.target);
    this.lamps = [];
    for (let i = 0; i < 10; i++) { const l = new THREE.PointLight(0xffffff, 0, 7, 1.6); scene.add(l); this.lamps.push(l); }
    this.sources = [];

    this.look = (x, y) => LOOKS[biomeAt(run.world, clamp(x, 0, W - 1), clamp(y, 0, H - 1))];
    this.motes = new Motes(scene);
    this.buildTerrain();
    this.buildProps();
    this.objs = new Map();
    for (const o of run.world.objects) if (!o.gone) this.addObject(o);

    this.hero = model('rider', run.hero.cls);
    this.hero.scale.setScalar(0.8);
    scene.add(this.hero);
    this.heroLamp = { pos: new THREE.Vector3(), color: 0xffb060, power: 9, hero: true, seed: 1 };
    this.sources.push(this.heroLamp);
    this.placeHero(run.hero.x, run.hero.y);
    this.walk = null;

    // fog of war: one texel per tile, eased toward the run's `seen` grid
    this.fogData = new Uint8Array(W * H);
    this.fogNow = new Float32Array(W * H);
    this.fog = new THREE.DataTexture(this.fogData, W, H, THREE.RedFormat, THREE.UnsignedByteType);
    this.fog.magFilter = this.fog.minFilter = THREE.LinearFilter;
    for (let i = 0; i < W * H; i++) { this.fogNow[i] = run.seen[i]; this.fogData[i] = run.seen[i] * 255; }
    this.fog.needsUpdate = true;

    // path dots and the hover ring
    const { GLOW } = mats();
    this.dots = [];
    const dotGeo = new THREE.BoxGeometry(0.16, 0.08, 0.16);
    for (let i = 0; i < 70; i++) {
      const m = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffd060, toneMapped: false }));
      m.visible = false; scene.add(m); this.dots.push(m);
    }
    this.ring = model('ring'); this.ring.visible = false; scene.add(this.ring);
    this.ringGlow = GLOW;
    this.ray = new THREE.Raycaster();
    this.time = 0;
    this.syncVisibility();
  }

  // --- terrain ---------------------------------------------------------------------------------
  ground(x, y) {
    const { type, height } = this.run.world;
    x = clamp(x, 0, W - 1); y = clamp(y, 0, H - 1);
    const t = type[idx(x, y)], e = height[idx(x, y)];
    if (t === T.WATER) return -0.46;
    if (t === T.ROCK) return 0.16 + (e - 0.6) * 1.2;
    if (t === T.ROAD) return clamp((e - 0.5) * 0.5, -0.02, 0.1);
    return clamp((e - 0.48) * 1.1, -0.06, 0.34);
  }

  buildTerrain() {
    const { type } = this.run.world, seed = this.run.seed;
    const hc = this.hc = new Float32Array((W + 1) * (H + 1));
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
      hc[y * (W + 1) + x] = (this.ground(x - 1, y - 1) + this.ground(x, y - 1) + this.ground(x - 1, y) + this.ground(x, y)) / 4;
    }
    const pos = [], colr = [], c = new THREE.Color();
    const hAt = (wx, wz) => this.heightAt(wx, wz);
    const typeAt = (x, y) => type[idx(clamp(x, 0, W - 1), clamp(y, 0, H - 1))];
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const t = type[idx(tx, ty)];
      for (let cy = 0; cy < S; cy++) for (let cx = 0; cx < S; cx++) {
        const gx = tx * S + cx, gy = ty * S + cy;
        // ragged borders: edge cells sometimes take the neighbouring tile's ground
        let nx = tx, ny = ty;
        const r = hash2(gx, gy, seed);
        if (cx === 0 && r < 0.4) nx--; else if (cx === S - 1 && r > 0.6) nx++;
        else if (cy === 0 && r < 0.4) ny--; else if (cy === S - 1 && r > 0.6) ny++;
        let ct = typeAt(nx, ny);
        if (ct === T.WATER || t === T.WATER) ct = t;
        const pal = this.look(nx, ny).ground[ct]; // the neighbour's region too, so regions meet in a ragged line
        c.set(pal[Math.floor(hash2(gx, gy, seed + 5) * 3)]);
        const patch = 0.82 + fbm(gx / 9, gy / 9, seed + 9, 2) * 0.36;
        const dark = ct === T.ROAD && hash2(gx >> 1, gy, seed + 3) < 0.16 ? 0.72 : 1;
        c.multiplyScalar(patch * dark);
        const x0 = gx / S, x1 = (gx + 1) / S, z0 = gy / S, z1 = (gy + 1) / S;
        const y00 = hAt(x0, z0), y10 = hAt(x1, z0), y01 = hAt(x0, z1), y11 = hAt(x1, z1);
        pos.push(x0, y00, z0, x0, y01, z1, x1, y10, z0, x1, y10, z0, x0, y01, z1, x1, y11, z1);
        for (let k = 0; k < 6; k++) colr.push(c.r, c.g, c.b);
      }
    }
    // skirt: the cut edge of the slab, in strata
    const strata = [[0x7a5e40, 0.35], [0x94785a, 0.9], [0x66523f, 1.3], [0xa08a6a, 1.9], [0x574a54, 2.6], [0x3c3444, 3.6]];
    const wall = (ax, az, bx, bz) => {
      let top0 = hAt(ax, az), top1 = hAt(bx, bz), prev = 0;
      for (const [hex, depth] of strata) {
        c.set(hex).multiplyScalar(0.8 + hash2(Math.round(ax * 4 + bz * 4), Math.round(az * 4 + bx * 4), seed) * 0.4);
        const a0 = prev ? -prev : top0, a1 = prev ? -prev : top1, b0 = -depth;
        pos.push(ax, a0, az, ax, b0, az, bx, a1, bz, bx, a1, bz, ax, b0, az, bx, b0, bz);
        for (let k = 0; k < 6; k++) colr.push(c.r, c.g, c.b);
        prev = depth;
      }
    };
    const st = 1 / S;
    for (let x = 0; x < W; x += st) { wall(x, H, x + st, H); wall(x + st, 0, x, 0); }
    for (let z = 0; z < H; z += st) { wall(W, z + st, W, z); wall(0, z, 0, z + st); }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colr), 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, litMaterial({ grain: 16, amount: 0.2 }));
    mesh.receiveShadow = true; mesh.castShadow = true;
    this.scene.add(mesh);

    // water: a flat sheet just under the banks
    const wv = new Vox();
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      let near = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inside(tx + dx, ty + dy) && type[idx(tx + dx, ty + dy)] === T.WATER) near = true;
      if (!near) continue;
      for (let k = 0; k < 4; k++) {
        const sx = tx + (k & 1) * 0.5 + 0.25, sz = ty + (k >> 1) * 0.5 + 0.25, n = hash2(tx * 2 + (k & 1), ty * 2 + (k >> 1), seed + 77);
        const L = this.look(tx, ty); wv.b(sx, -0.3, sz, 0.5, 0.08, 0.5, L.water[n > 0.93 ? 2 : n > 0.5 ? 1 : 0], L.glow * (n > 0.93 ? 1.4 : n > 0.5 ? 1 : 0.7));
      }
    }
    const water = wv.build(1);
    if (water.userData.lit) water.userData.lit.castShadow = false;
    this.scene.add(water);
  }

  heightAt(wx, wz) {
    const x = clamp(wx, 0, W - 0.0001), z = clamp(wz, 0, H - 0.0001), xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, hc = this.hc, r = W + 1;
    return lerp(lerp(hc[zi * r + xi], hc[zi * r + xi + 1], fx), lerp(hc[(zi + 1) * r + xi], hc[(zi + 1) * r + xi + 1], fx), fz);
  }

  tileY(x, y) { return this.heightAt(x + 0.5, y + 0.5); }

  buildProps() {
    const { type, occ } = this.run.world, seed = this.run.seed, v = new Vox(), u = 1 / 16;
    const rockish = (x, y) => !inside(x, y) || type[idx(x, y)] === T.ROCK;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = type[idx(x, y)], r = hash2(x, y, seed + 21), r2 = hash2(x, y, seed + 22), r3 = hash2(x, y, seed + 23);
      const at = (dx, dz) => ({ x: x + 0.5 + dx, z: y + 0.5 + dz, y: this.heightAt(x + 0.5 + dx, y + 0.5 + dz) - 0.03 });
      const L = this.look(x, y), one = (m, k) => (Array.isArray(m) ? vox(m[0], m[1]) : vox(m, k));
      if (t === T.TREES) {
        const n = 1 + (r > 0.35 ? 1 : 0) + (r > 0.8 ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const a = hash2(x * 3 + i, y * 3, seed + 31), b = hash2(x * 3, y * 3 + i, seed + 32), k = hash2(x + i * 7, y, seed + 33);
          v.put(one(L.trees[Math.floor(k * L.trees.length)], Math.floor(a * 3)), { ...at((a - 0.5) * 0.7, (b - 0.5) * 0.7), s: u * (0.75 + k * 0.6), ry: Math.floor(b * 4) * 1.5708 });
        }
        if (r3 < 0.1) v.put(one(L.small[L.small.length - 1], 0), { ...at(0.3, 0.34), s: u });
      } else if (t === T.ROCK) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (rockish(x + dx, y + dy)) n++;
        const tall = n >= 9 ? 3 + Math.floor(r * 2) : n >= 7 ? 1 + Math.floor(r * 2) : 0;
        v.put(vox(L.mountain, tall + Math.floor(r2 * 3) * 5), { ...at((r2 - 0.5) * 0.2, (r3 - 0.5) * 0.2), s: u * (1.02 + r * 0.16), ry: Math.floor(r3 * 4) * 1.5708 });
      } else if (t === T.WATER) {
        let shore = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inside(x + dx, y + dy) && type[idx(x + dx, y + dy)] !== T.WATER) shore = true;
        if (shore && r < 0.3 && !L.glow) { const p = at((r2 - 0.5) * 0.6, (r3 - 0.5) * 0.6); v.put(vox('reed'), { ...p, y: -0.3, s: u }); }
      } else if (occ[idx(x, y)] < 0 && t !== T.ROAD && r < 0.26) {
        const p = at((r2 - 0.5) * 0.7, (r3 - 0.5) * 0.7), m = L.small[Math.floor(r / 0.26 * L.small.length)];
        v.put(one(m, Math.floor(r2 * 2)), { ...p, s: u * 0.85 });
      }
    }
    this.scene.add(v.build(1));
  }

  // --- things on the map -------------------------------------------------------------------------
  addObject(o) {
    const g = new THREE.Group(), kind = o.kind;
    const big = KINDS[kind].big;
    const px = o.x + 0.5, pz = big ? o.y : o.y + 0.5;
    g.position.set(px, big ? this.tileY(o.x, o.y - 1) - 0.02 : this.tileY(o.x, o.y) - 0.02, pz);
    const entry = { o, g, parts: {}, tiles: footprint(o) };
    const lamp = (dx, dy, dz, color, power) => this.sources.push({ pos: new THREE.Vector3(px + dx, g.position.y + dy, pz + dz), color, power, seed: o.id * 13.7 + dx, entry });
    const foeModel = (key, s) => { const m = model(FOES[key].model); m.scale.setScalar(s); return m; };
    const leader = (group) => group.reduce((a, b) => (FOES[b].tier > FOES[a].tier ? b : a));

    if (kind === 'rival') { // a herald rides as you do, on a dark horse, with a red ring so it cannot be missed
      const m = model('rider', HERALDS[o.cls].look); m.scale.setScalar(0.8); g.add(m); entry.parts.foe = m;
      const ring = model('ring', 0xff3a4a); ring.position.y = 0.05; ring.scale.setScalar(1.1); g.add(ring); entry.parts.ring = ring;
      lamp(0, 1, 0, { ash: 0xff5a2a, gale: 0xc9a0ff, hoar: 0x9fe8ff }[o.cls], 5);
    } else if (kind === 'stack' || kind === 'lair') {
      const key = leader(o.group), elite = kind === 'lair';
      if (elite) { g.add(model('dais', SIGIL[o.key])); lamp(0, 1, -0.2, SIGIL[o.key], 5); }
      const m = foeModel(key, elite ? 0.85 : 0.72); m.position.y = elite ? 0.11 : 0; g.add(m); entry.parts.foe = m;
      if (!elite) { const ring = model('ring', [0, 0x7dff8a, 0xffd24a, 0xff6a3a][o.tier]); ring.position.y = 0.05; ring.scale.setScalar(0.9); g.add(ring); entry.parts.ring = ring; }
      entry.float = ['bat', 'wraith'].includes(FOES[key].model);
      // show the rest of the pack as smaller figures
      o.group.filter((_, i) => i !== o.group.indexOf(key)).slice(0, 2).forEach((k, i) => { const s = foeModel(k, 0.46); s.position.set(i ? 0.38 : -0.38, 0, 0.28 - i * 0.1); g.add(s); });
    } else {
      g.add(model(kind, kind === 'mine' ? (o.owned ? 1 : undefined) : kind === 'stone' ? STONE[o.stat] : undefined));
      if (kind === 'stone' && !o.used) lamp(0, 0.6, 0.3, STONE[o.stat], 4);
      if (kind === 'gate') lamp(0, 0.7, 0.2, 0x7fe8ff, 6);
      if (kind === 'archive') lamp(0, 0.6, 0, 0xc9a0ff, 5);
      if (kind === 'spring') lamp(0, 0.5, 0, 0x9fd8ff, 5);
      if (kind === 'camp') { const f = model('flame'); g.add(f); entry.parts.flame = f; lamp(0, 0.5, 0, 0xff8a30, 7); }
      if (kind === 'keep') { lamp(0, 0.6, 1.2, 0xffb060, 10); lamp(-1.3, 1.2, 0.5, 0xffa040, 4); lamp(1.3, 1.2, 0.5, 0xffa040, 4); }
      if (kind === 'citadel') { lamp(0, 0.8, 1.3, 0xa050ff, 9); lamp(0, 3, 0, 0x9040ff, 6); }
      if (kind === 'forge') lamp(0.2, 0.5, 0.3, 0xff6a20, 5);
      if (kind === 'purge') lamp(0, 0.6, 0, 0x50d8ff, 5);
      if (kind === 'altar') lamp(0, 0.9, 0.1, 0xffd060, 5);
      if (kind === 'merchant') lamp(0.5, 0.8, 0.4, 0xffb45a, 5);
      if (kind === 'tower') lamp(0, 1.3, 0, 0xff8a30, 4);
      if (kind === 'house' && !o.used) lamp(0.1, 0.5, 0.4, 0xc9a0ff, 4);
      if (kind === 'mine') lamp(-0.2, 0.5, 0.4, 0xffb45a, 3);
      if (o.group && kind !== 'citadel') { // a guard stands in front
        const m = foeModel(leader(o.group), 0.5); m.position.set(0.42, 0, 0.42); g.add(m); entry.parts.guard = m;
      }
      if (kind === 'citadel') { const m = foeModel('king', 0.8); m.position.set(0, 0, 1.1); g.add(m); entry.parts.guard = m; }
    }
    this.scene.add(g);
    this.objs.set(o.id, entry);
    return entry;
  }

  // An object changed (guard beaten, mine claimed, thing used or taken): rebuild or drop its model.
  refreshObject(o) {
    const e = this.objs.get(o.id);
    if (e) { this.scene.remove(e.g); this.sources = this.sources.filter((s) => s.entry !== e); this.objs.delete(o.id); }
    if (!o.gone) this.addObject(o);
    this.syncVisibility();
  }

  syncVisibility() {
    const seen = this.run.seen;
    for (const e of this.objs.values()) e.g.visible = e.tiles.some(([x, y]) => inside(x, y) && seen[idx(x, y)]);
  }

  // --- hero ------------------------------------------------------------------------------------
  placeHero(x, y) { this.hero.position.set(x + 0.5, this.tileY(x, y), y + 0.5); }

  // Walk the hero along steps [{x,y}]. `onStep(i)` returns false to stop early.
  walkPath(steps, onStep, onDone) { this.walk = { steps, i: 0, t: 0, onStep, onDone }; }

  // --- camera & picking --------------------------------------------------------------------------
  placeCamera() {
    const aspect = gfx.dw / gfx.dh, h = this.viewH / 2, c = this.cam;
    c.left = -h * aspect; c.right = h * aspect; c.top = h; c.bottom = -h; c.updateProjectionMatrix();
    c.position.set(this.target.x + 40, this.target.y + 44, this.target.z + 40);
    c.lookAt(this.target);
    c.updateMatrixWorld();
  }

  pan(dx, dy) { // screen-space pan in world units
    const k = this.viewH / gfx.dh * (gfx.dw / innerWidth);
    const rx = (dx * k) * 0.7071, rz = (dy * k) * 1.63;
    this.goal.x += -rx - rz * 0.7071 * 1.0; this.goal.z += rx - rz * 0.7071 * 1.0;
    this.goal.x = clamp(this.goal.x, 0, W); this.goal.z = clamp(this.goal.z, 0, H);
    this.follow = false;
  }

  zoom(f) { this.viewH = clamp(this.viewH * f, 7, 34); }
  centerOn(x, y, snap) { this.goal.set(x + 0.5, 0, y + 0.5); if (snap) this.target.copy(this.goal); }

  pick(mx, my) {
    this.ray.setFromCamera(new THREE.Vector2((mx / innerWidth) * 2 - 1, -(my / innerHeight) * 2 + 1), this.cam);
    const o = this.ray.ray.origin, d = this.ray.ray.direction;
    for (let t = (o.y - 2.5) / -d.y; t < (o.y + 1) / -d.y; t += 0.04) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y <= this.heightAt(x, z) || y <= -0.3) return inside(Math.floor(x), Math.floor(z)) ? { x: Math.floor(x), y: Math.floor(z) } : null;
    }
    return null;
  }

  // Prefer what the eye sees: tall things hide the tiles behind them, so test objects first.
  pickObject(mx, my) {
    this.ray.setFromCamera(new THREE.Vector2((mx / innerWidth) * 2 - 1, -(my / innerHeight) * 2 + 1), this.cam);
    let best = null, bd = Infinity;
    for (const e of this.objs.values()) {
      if (!e.g.visible) continue;
      const hit = this.ray.intersectObject(e.g, true)[0];
      if (hit && hit.distance < bd) { bd = hit.distance; best = e.o; }
    }
    return best;
  }

  toScreen(wx, wy, wz) {
    const v = new THREE.Vector3(wx, wy, wz).project(this.cam);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }

  tileScreen(x, y, up = 0) { return this.toScreen(x + 0.5, this.tileY(x, y) + up, y + 0.5); }

  showPath(path, mp) {
    for (const d of this.dots) d.visible = false;
    this.ring.visible = false;
    if (!path) return;
    const steps = path.steps;
    for (let i = 1; i < steps.length && i < this.dots.length; i++) {
      const s = steps[i], d = this.dots[i], ok = s.cost <= mp + 1e-6;
      d.position.set(s.x + 0.5, this.tileY(s.x, s.y) + 0.07, s.y + 0.5);
      d.material.color.setHex(ok ? 0xffd060 : 0x5a7ab8).multiplyScalar(ok ? 2.6 : 1.2);
      d.visible = true;
    }
    const end = path.target ? path.target : steps[steps.length - 1];
    const big = path.target && KINDS[path.target.kind].big;
    this.ring.position.set(end.x + 0.5, this.tileY(end.x, end.y) + 0.06, end.y + (big ? 0 : 0.5));
    this.ring.scale.setScalar(big ? 2.4 : 1);
    this.ring.visible = true;
  }

  // --- per frame ---------------------------------------------------------------------------------
  update(dt) {
    const t = this.time += dt, run = this.run;
    // hero walking
    const w = this.walk;
    if (w) {
      w.t += dt * 7.5;
      while (w.t >= 1 && this.walk === w) {
        w.t -= 1; w.i++;
        const s = w.steps[w.i];
        if (!s || w.onStep(w.i) === false || w.i >= w.steps.length - 1) { this.walk = null; if (s) this.placeHero(s.x, s.y); w.onDone(); }
      }
      if (this.walk === w) {
        const a = w.steps[w.i], b = w.steps[w.i + 1], k = w.t;
        const x = lerp(a.x, b.x, k) + 0.5, z = lerp(a.y, b.y, k) + 0.5;
        this.hero.position.set(x, this.heightAt(x, z) + Math.abs(Math.sin(k * Math.PI)) * 0.07, z);
        this.hero.rotation.y = Math.atan2(b.x - a.x, b.y - a.y);
      }
      this.follow = true;
    }
    // when following, keep the view on the land: a hero in a corner should not leave half the screen empty
    if (this.follow) this.goal.set(clamp(this.hero.position.x, 6, W - 6), 0, clamp(this.hero.position.z, 5, H - 5));
    this.target.lerp(this.goal, 1 - Math.exp(-dt * 6));
    this.placeCamera();
    this.heroLamp.pos.set(this.hero.position.x, this.hero.position.y + 1.0, this.hero.position.z);

    // fog easing
    let dirty = false;
    for (let i = 0; i < W * H; i++) {
      const d = run.seen[i] - this.fogNow[i];
      if (d > 0.002) { this.fogNow[i] = Math.min(1, this.fogNow[i] + dt * 1.8); this.fogData[i] = this.fogNow[i] * 255; dirty = true; }
    }
    if (dirty) this.fog.needsUpdate = true;

    // idle motion
    for (const e of this.objs.values()) {
      if (!e.g.visible) continue;
      const ph = e.o.id * 1.7;
      if (e.parts.foe) { e.parts.foe.position.y = (e.o.kind === 'lair' ? 0.11 : 0) + (e.float ? 0.12 + Math.sin(t * 2.2 + ph) * 0.06 : Math.abs(Math.sin(t * 2.4 + ph)) * 0.03); e.parts.foe.rotation.y = Math.sin(t * 0.7 + ph) * 0.25; }
      if (e.parts.ring) e.parts.ring.rotation.y = -t * 0.8 + ph;
      if (e.parts.flame) { const f = 0.85 + Math.sin(t * 13 + ph) * 0.1 + Math.sin(t * 7.3 + ph) * 0.08; e.parts.flame.scale.set(1, f, 1); }
    }
    this.ring.rotation.y = t * 1.2;

    // the ten nearest lit lamps get real lights
    const tx = this.target.x, tz = this.target.z;
    const live = this.sources.filter((s) => s.hero || (s.entry.g.visible));
    live.sort((a, b) => (a.hero ? -1 : b.hero ? 1 : Math.hypot(a.pos.x - tx, a.pos.z - tz) - Math.hypot(b.pos.x - tx, b.pos.z - tz)));
    this.lamps.forEach((l, i) => {
      const s = live[i];
      if (!s) { l.intensity = 0; return; }
      l.position.copy(s.pos); l.color.setHex(s.color);
      l.intensity = s.power * (0.86 + Math.sin(t * 9 + s.seed) * 0.07 + Math.sin(t * 23 + s.seed * 3) * 0.05);
      l.distance = 4.5 + s.power * 0.45;
    });
    this.motes.update(dt, t, this.target, this.look(Math.floor(tx), Math.floor(tz)));
    this.moon.target.position.set(tx, 0, tz);
    this.moon.position.set(tx - 14, 30, tz + 9);
  }

  render() {
    shared.uFog.value = this.fog; shared.uFogRect.value.set(0, 0, W, H);
    renderScene(this.scene, this.cam, { focus: this.target, blur: clamp(13 / this.viewH, 0.35, 1.3), range: 0.022 });
  }
}
