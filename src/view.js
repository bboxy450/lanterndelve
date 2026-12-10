// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.
// Adapted from Lanternmarch's worldview.js and battle.js (https://github.com/bboxy450/lanternmarch): the terrain, the fog and the sparks.

// Draws the land the hero is in (sim.js: g.zone, g.mobs, g.shots...) as a lantern-lit diorama, shows what the
// rules report (g.ev), and answers "what is under the mouse".

import { THREE, gfx, shared, renderScene, litMaterial, Motes } from './gfx.js';
import { Vox, vox, model } from './models.js';
import { T, KINDS, footprint } from './zone.js';
import { LOOKS, ELEMENTS, RARITY, SHRINES, FLOATING, POTIONS } from './data.js';
import { floatText, banner, el } from './ui.js';
import { sfx } from './audio.js';
import { hash2, fbm, clamp, lerp } from './util.js';

const S = 4; // terrain cells per tile edge
const SIGHT = 9.5;
const hex = (c) => parseInt(c.slice(1), 16);
const EL_HEX = Object.fromEntries(Object.entries(ELEMENTS).map(([k, e]) => [k, hex(e.color)]));
const REACT = { explode: ['EXPLOSION', '#ffb040', 60, 'boom'], conduct: ['CONDUCT', '#c9a0ff', 30, 'zap'], freeze: ['FROZEN', '#9fe8ff', 30, 'freeze'], shatter: ['SHATTER', '#e8fbff', 40, 'shatter'], steam: ['STEAM', '#e0e4f0', 30, 'steam'], scald: ['SCALD', '#ffd0b0', 24, 'steam'], quench: ['QUENCHED', '#9fe8ff', 12, 'steam'], thaw: ['THAW', '#7fc8ff', 12, 'steam'], immune: ['IMMUNE', '#9a93a8', 0, 'block'] };
const whiteMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3), toneMapped: false });
const iceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.85, 1.05), transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false });
const iceGeo = new THREE.BoxGeometry(1, 1, 1), ringGeo = new THREE.RingGeometry(0.9, 1, 48), discGeo = new THREE.CircleGeometry(1, 40);

class Sparks {
  constructor(scene, n = 500) {
    this.n = n; this.p = [];
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) { this.p.push({ life: 0 }); this.mesh.setColorAt(i, new THREE.Color(0, 0, 0)); }
    this.next = 0; this.m = new THREE.Matrix4(); this.c = new THREE.Color();
    scene.add(this.mesh);
  }
  burst(pos, count, { color = 0xffa040, glow = 3, speed = 3, up = 2, life = 0.6, size = 0.07, gravity = 9, spread = 0.3 } = {}) {
    for (let i = 0; i < count; i++) {
      const q = this.p[this.next], a = Math.random() * 6.283, s = speed * (0.4 + Math.random() * 0.8);
      q.x = pos.x + (Math.random() - 0.5) * spread; q.y = pos.y + (Math.random() - 0.5) * spread; q.z = pos.z + (Math.random() - 0.5) * spread;
      q.vx = Math.cos(a) * s; q.vz = Math.sin(a) * s; q.vy = up * (0.5 + Math.random());
      q.life = q.max = life * (0.6 + Math.random() * 0.7); q.size = size * (0.6 + Math.random() * 0.8); q.g = gravity;
      this.mesh.setColorAt(this.next, this.c.set(color).multiplyScalar(glow));
      this.next = (this.next + 1) % this.n;
    }
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i];
      if (q.life > 0) { q.life -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
      const s = q.life > 0 ? q.size * Math.min(1, q.life / q.max * 2) : 0;
      this.m.makeScale(s, s, s).setPosition(q.x || 0, q.y || 0, q.z || 0);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class View {
  constructor(g, { onPick = null } = {}) {
    this.g = g; this.onPick = onPick;
    const z = this.z = g.zone, scene = this.scene = new THREE.Scene();
    this.W = z.W; this.H = z.H; this.L = LOOKS[z.look];
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
    this.target = new THREE.Vector3(g.hero.x, 0, g.hero.y); this.goal = this.target.clone();
    this.viewH = 9.5; this.follow = true; this.time = 0; this.shake = 0;

    scene.add(new THREE.HemisphereLight(0x7890d8, 0x1c1826, 0.8));
    const moon = this.moon = new THREE.DirectionalLight(0xa9bcff, 1.5);
    moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0015; moon.shadow.normalBias = 0.03;
    const sc = moon.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 90;
    scene.add(moon, moon.target);
    this.lamps = [];
    for (let i = 0; i < 9; i++) { const l = new THREE.PointLight(0xffffff, 0, 7, 1.6); scene.add(l); this.lamps.push(l); }
    this.flashLight = new THREE.PointLight(0xffffff, 0, 9, 1.4); scene.add(this.flashLight);
    this.sources = [];
    this.motes = new Motes(scene);
    this.sparks = new Sparks(scene);
    this.buildTerrain(); this.buildProps();
    this.objs = new Map();
    for (const o of z.objects) this.addObject(o);

    this.hero = model('hero', g.hero.cls); this.hero.scale.setScalar(0.72); scene.add(this.hero);
    this.heroLamp = { pos: new THREE.Vector3(), color: 0xffb060, power: 10, hero: true, seed: 1 }; this.sources.push(this.heroLamp);
    this.lunge = 0;
    this.mobs = new Map(); this.drops = new Map(); this.posts = new Map(); this.fx = [];
    this.shots = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 160);
    this.shots.frustumCulled = false; this.shots.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.shots);
    this.pools = [];
    this.mark = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd060, toneMapped: false, side: THREE.DoubleSide })); this.mark.rotation.x = -Math.PI / 2; this.mark.visible = false; scene.add(this.mark);
    this.labels = el('div'); this.labels.id = 'labels'; document.body.appendChild(this.labels);

    // fog of war: one texel per tile, eased toward what the hero has seen
    z.seen ||= new Uint8Array(z.W * z.H);
    if (z.safe) z.seen.fill(1);
    this.fogData = new Uint8Array(z.W * z.H); this.fogNow = new Float32Array(z.W * z.H);
    this.fog = new THREE.DataTexture(this.fogData, z.W, z.H, THREE.RedFormat, THREE.UnsignedByteType);
    this.fog.magFilter = this.fog.minFilter = THREE.LinearFilter;
    for (let i = 0; i < z.W * z.H; i++) { this.fogNow[i] = z.seen[i]; this.fogData[i] = z.seen[i] * 255; }
    this.fog.needsUpdate = true;
    this.ray = new THREE.Raycaster();
    this.reveal();
  }

  dispose() {
    this.labels.remove();
    this.scene.traverse((o) => { if (o.geometry && o.geometry !== iceGeo && o.geometry !== ringGeo && o.geometry !== discGeo && !o.userData.shared) o.geometry.dispose(); });
    this.fog.dispose();
  }

  // --- terrain ---------------------------------------------------------------------------------
  ground(x, y) {
    const { type, height } = this.z, W = this.W, H = this.H;
    x = clamp(x, 0, W - 1); y = clamp(y, 0, H - 1);
    const t = type[y * W + x], e = height[y * W + x];
    if (t === T.WATER) return -0.46;
    if (t === T.ROCK) return 0.16 + (e - 0.6) * 1.2;
    if (t === T.ROAD) return clamp((e - 0.5) * 0.5, -0.02, 0.1);
    return clamp((e - 0.48) * 1.1, -0.06, 0.34);
  }

  buildTerrain() {
    const { type } = this.z, W = this.W, H = this.H, seed = this.g.seed, L = this.L;
    const hc = this.hc = new Float32Array((W + 1) * (H + 1));
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) hc[y * (W + 1) + x] = (this.ground(x - 1, y - 1) + this.ground(x, y - 1) + this.ground(x - 1, y) + this.ground(x, y)) / 4;
    const pos = [], colr = [], c = new THREE.Color();
    const hAt = (wx, wz) => this.heightAt(wx, wz), typeAt = (x, y) => type[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)];
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const t = type[ty * W + tx];
      for (let cy = 0; cy < S; cy++) for (let cx = 0; cx < S; cx++) {
        const gx = tx * S + cx, gy = ty * S + cy;
        let nx = tx, ny = ty; // ragged borders: edge cells sometimes take the neighbouring tile's ground
        const r = hash2(gx, gy, seed);
        if (cx === 0 && r < 0.4) nx--; else if (cx === S - 1 && r > 0.6) nx++; else if (cy === 0 && r < 0.4) ny--; else if (cy === S - 1 && r > 0.6) ny++;
        let ct = typeAt(nx, ny);
        if (ct === T.WATER || t === T.WATER) ct = t;
        c.set(L.ground[ct][Math.floor(hash2(gx, gy, seed + 5) * 3)]);
        c.multiplyScalar((0.82 + fbm(gx / 9, gy / 9, seed + 9, 2) * 0.36) * (ct === T.ROAD && hash2(gx >> 1, gy, seed + 3) < 0.16 ? 0.72 : 1));
        const x0 = gx / S, x1 = (gx + 1) / S, z0 = gy / S, z1 = (gy + 1) / S;
        pos.push(x0, hAt(x0, z0), z0, x0, hAt(x0, z1), z1, x1, hAt(x1, z0), z0, x1, hAt(x1, z0), z0, x0, hAt(x0, z1), z1, x1, hAt(x1, z1), z1);
        for (let k = 0; k < 6; k++) colr.push(c.r, c.g, c.b);
      }
    }
    // skirt: the cut edge of the slab, in strata
    const strata = [[0x7a5e40, 0.35], [0x94785a, 0.9], [0x66523f, 1.3], [0xa08a6a, 1.9], [0x574a54, 2.6], [0x3c3444, 3.6]];
    const wall = (ax, az, bx, bz) => {
      let prev = 0; const top0 = hAt(ax, az), top1 = hAt(bx, bz);
      for (const [hx, depth] of strata) {
        c.set(hx).multiplyScalar(0.8 + hash2(Math.round(ax * 4 + bz * 4), Math.round(az * 4 + bx * 4), seed) * 0.4);
        const a0 = prev ? -prev : top0, a1 = prev ? -prev : top1, b0 = -depth;
        pos.push(ax, a0, az, ax, b0, az, bx, a1, bz, bx, a1, bz, ax, b0, az, bx, b0, bz);
        for (let k = 0; k < 6; k++) colr.push(c.r, c.g, c.b);
        prev = depth;
      }
    };
    const st = 1 / S;
    for (let x = 0; x < W; x += st) { wall(x, H, x + st, H); wall(x + st, 0, x, 0); }
    for (let zz = 0; zz < H; zz += st) { wall(W, zz + st, W, zz); wall(0, zz, 0, zz + st); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colr), 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, litMaterial({ grain: 16, amount: 0.2 }));
    mesh.receiveShadow = true; mesh.castShadow = true; this.scene.add(mesh);
    // water (in the Cinder Marches, lava): a flat sheet just under the banks
    const wv = new Vox();
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      let near = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (typeAt(tx + dx, ty + dy) === T.WATER) near = true;
      if (!near) continue;
      for (let k = 0; k < 4; k++) { const n = hash2(tx * 2 + (k & 1), ty * 2 + (k >> 1), seed + 77); wv.b(tx + (k & 1) * 0.5 + 0.25, -0.3, ty + (k >> 1) * 0.5 + 0.25, 0.5, 0.08, 0.5, L.water[n > 0.93 ? 2 : n > 0.5 ? 1 : 0], L.glow * (n > 0.93 ? 1.4 : n > 0.5 ? 1 : 0.7)); }
    }
    const water = wv.build(1);
    if (water.userData.lit) water.userData.lit.castShadow = false;
    this.scene.add(water);
  }

  heightAt(wx, wz) {
    const x = clamp(wx, 0, this.W - 0.0001), z = clamp(wz, 0, this.H - 0.0001), xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, hc = this.hc, r = this.W + 1;
    return lerp(lerp(hc[zi * r + xi], hc[zi * r + xi + 1], fx), lerp(hc[(zi + 1) * r + xi], hc[(zi + 1) * r + xi + 1], fx), fz);
  }

  buildProps() {
    const { type, block } = this.z, W = this.W, H = this.H, seed = this.g.seed, v = new Vox(), u = 1 / 16, L = this.L;
    const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H, rockish = (x, y) => !inside(x, y) || type[y * W + x] === T.ROCK;
    const one = (m, k) => (Array.isArray(m) ? vox(m[0], m[1]) : vox(m, k));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = type[y * W + x], r = hash2(x, y, seed + 21), r2 = hash2(x, y, seed + 22), r3 = hash2(x, y, seed + 23);
      const at = (dx, dz) => ({ x: x + 0.5 + dx, z: y + 0.5 + dz, y: this.heightAt(x + 0.5 + dx, y + 0.5 + dz) - 0.03 });
      if (t === T.TREES) {
        const n = 1 + (r > 0.35 ? 1 : 0) + (r > 0.8 ? 1 : 0);
        for (let i = 0; i < n; i++) { const a = hash2(x * 3 + i, y * 3, seed + 31), b = hash2(x * 3, y * 3 + i, seed + 32), k = hash2(x + i * 7, y, seed + 33); v.put(one(L.trees[Math.floor(k * L.trees.length)], Math.floor(a * 3)), { ...at((a - 0.5) * 0.7, (b - 0.5) * 0.7), s: u * (0.75 + k * 0.6), ry: Math.floor(b * 4) * 1.5708 }); }
      } else if (t === T.ROCK) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (rockish(x + dx, y + dy)) n++;
        const tall = n >= 9 ? 3 + Math.floor(r * 2) : n >= 7 ? 1 + Math.floor(r * 2) : 0;
        v.put(vox(L.mountain, tall + Math.floor(r2 * 3) * 5), { ...at((r2 - 0.5) * 0.2, (r3 - 0.5) * 0.2), s: u * (1.02 + r * 0.16), ry: Math.floor(r3 * 4) * 1.5708 });
      } else if (t === T.WATER) {
        let shore = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inside(x + dx, y + dy) && type[(y + dy) * W + x + dx] !== T.WATER) shore = true;
        if (shore && r < 0.3 && !L.glow) v.put(vox('reed'), { ...at((r2 - 0.5) * 0.6, (r3 - 0.5) * 0.6), y: -0.3, s: u });
      } else if (!block[y * W + x] && t !== T.ROAD && r < 0.2) v.put(one(L.small[Math.floor(r / 0.2 * L.small.length)], Math.floor(r2 * 2)), { ...at((r2 - 0.5) * 0.7, (r3 - 0.5) * 0.7), s: u * 0.7 });
    }
    this.scene.add(v.build(1));
  }

  // --- things on the ground -----------------------------------------------------------------------
  addObject(o) {
    const g = new THREE.Group(), kind = o.kind, big = KINDS[kind].big, px = o.x + 0.5, pz = big ? o.y : o.y + 0.5;
    g.position.set(px, this.heightAt(px, pz) - 0.02, pz);
    const entry = { o, g, parts: {}, tiles: footprint(o) };
    const lamp = (dx, dy, dz, color, power) => this.sources.push({ pos: new THREE.Vector3(px + dx, g.position.y + dy, pz + dz), color, power, seed: o.id * 13.7 + dx, entry });
    if (kind === 'exit') { g.add(model('circle')); lamp(0, 0.7, 0, 0xc08aff, 7); const r = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: 0xc08aff, transparent: true, opacity: 0.5, toneMapped: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.08; r.scale.setScalar(0.34); g.add(r); entry.parts.seal = r; }
    else if (kind === 'chest' && o.used) { /* an opened chest is gone */ }
    else {
      g.add(model(kind, kind === 'stone' ? SHRINES[o.stat][1] : undefined));
      if (kind === 'stone' && !o.used) lamp(0, 0.6, 0.3, SHRINES[o.stat][1], 5);
      if (kind === 'gate') lamp(0, 0.7, 0.2, 0x7fe8ff, 6);
      if (kind === 'spring' && !o.used) lamp(0, 0.5, 0, 0x9fd8ff, 5);
      if (kind === 'camp') { const f = model('flame'); g.add(f); entry.parts.flame = f; lamp(0, 0.5, 0, 0xff8a30, 8); }
      if (kind === 'keep') { lamp(0, 0.6, 1.2, 0xffb060, 10); lamp(-1.3, 1.2, 0.5, 0xffa040, 4); lamp(1.3, 1.2, 0.5, 0xffa040, 4); }
      if (kind === 'merchant') lamp(0.5, 0.8, 0.4, 0xffb45a, 6);
      if (kind === 'chest') lamp(0, 0.5, 0.2, 0xffd060, 2.5);
    }
    this.scene.add(g); this.objs.set(o.id, entry);
  }
  refreshObject(o) {
    const e = this.objs.get(o.id);
    if (e) { this.scene.remove(e.g); this.sources = this.sources.filter((s) => s.entry !== e); this.objs.delete(o.id); }
    this.addObject(o);
  }

  // --- camera and picking -------------------------------------------------------------------------
  placeCamera() {
    const aspect = gfx.dw / gfx.dh, h = this.viewH / 2, c = this.cam, sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
    c.left = -h * aspect; c.right = h * aspect; c.top = h; c.bottom = -h; c.updateProjectionMatrix();
    c.position.set(this.target.x + 40 + sx, this.target.y + 44 + sy, this.target.z + 40 - sx);
    c.lookAt(this.target.x + sx, this.target.y + sy, this.target.z - sx); c.updateMatrixWorld();
  }
  zoom(f) { this.viewH = clamp(this.viewH * f, 7, 20); }
  // The point of the ground under the mouse, as { x, y } in tiles (not rounded).
  pick(mx, my) {
    this.ray.setFromCamera(new THREE.Vector2((mx / innerWidth) * 2 - 1, -(my / innerHeight) * 2 + 1), this.cam);
    const o = this.ray.ray.origin, d = this.ray.ray.direction;
    for (let t = (o.y - 2.5) / -d.y; t < (o.y + 1) / -d.y; t += 0.03) {
      const x = o.x + d.x * t, y = o.y + d.y * t, zz = o.z + d.z * t;
      if (y <= this.heightAt(x, zz) || y <= -0.3) return { x: clamp(x, 0.01, this.W - 0.01), y: clamp(zz, 0.01, this.H - 0.01) };
    }
    return null;
  }
  toScreen(wx, wy, wz) { const v = new THREE.Vector3(wx, wy, wz).project(this.cam); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }; }
  screenOf(x, y, up = 0) { return this.toScreen(x, this.heightAt(x, y) + up, y); }
  // The foe under the mouse: the nearest to the eye whose figure the pointer is on.
  mobAt(mx, my) {
    let best = null, bd = Infinity;
    for (const [id, e] of this.mobs) {
      if (e.dying || !e.g.visible) continue;
      const a = this.toScreen(e.g.position.x, e.g.position.y, e.g.position.z), b = this.toScreen(e.g.position.x, e.g.position.y + e.tall, e.g.position.z), half = Math.max(16, (a.y - b.y) * 0.45);
      if (mx > a.x - half && mx < a.x + half && my > b.y - 8 && my < a.y + 10 && a.y < bd) { bd = a.y; best = id; }
    }
    return best == null ? null : this.g.mobs.find((m) => m.id === best) || null;
  }
  objectAt(mx, my) {
    this.ray.setFromCamera(new THREE.Vector2((mx / innerWidth) * 2 - 1, -(my / innerHeight) * 2 + 1), this.cam);
    let best = null, bd = Infinity;
    for (const e of this.objs.values()) { const hit = this.ray.intersectObject(e.g, true)[0]; if (hit && hit.distance < bd && this.z.seen[e.o.y * this.W + e.o.x]) { bd = hit.distance; best = e.o; } }
    return best;
  }
  reveal() {
    const h = this.g.hero, z = this.z, r = SIGHT;
    for (let y = Math.max(0, Math.floor(h.y - r)); y <= Math.min(z.H - 1, Math.ceil(h.y + r)); y++) for (let x = Math.max(0, Math.floor(h.x - r)); x <= Math.min(z.W - 1, Math.ceil(h.x + r)); x++) if (Math.hypot(x + 0.5 - h.x, y + 0.5 - h.y) <= r) z.seen[y * z.W + x] = 1;
  }

  // --- what the rules reported ---------------------------------------------------------------------
  at(x, y, up = 0.5) { return new THREE.Vector3(x, this.heightAt(x, y) + up, y); }
  ring(x, y, r, color, life, { from = 0.2, disc = false, opacity = 0.9 } = {}) {
    const m = new THREE.Mesh(disc ? discGeo : ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(disc ? 1 : 2.4), transparent: true, opacity, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, this.heightAt(x, y) + 0.12, y); this.scene.add(m);
    this.fx.push({ m, r, from, life, max: life, opacity });
    return m;
  }
  bolt(x0, y0, x1, y1, color = 0xc9a0ff) {
    const n = Math.max(3, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3));
    for (let i = 0; i <= n; i++) { const k = i / n, x = lerp(x0, x1, k) + (Math.random() - 0.5) * 0.3, y = lerp(y0, y1, k) + (Math.random() - 0.5) * 0.3; this.sparks.burst(this.at(x, y, 0.7), 2, { color, speed: 0.4, up: 0.3, gravity: 0, life: 0.22, size: 0.11, glow: 5, spread: 0.1 }); }
    this.flashLight.position.copy(this.at(x1, y1, 1)); this.flashLight.color.setHex(color); this.flashLight.intensity = 26;
  }
  near(x, y) { return Math.hypot(x - this.g.hero.x, y - this.g.hero.y) < SIGHT + 4; }
  apply(events) {
    let floats = 0;
    for (const e of events) {
      if (e.x !== undefined && !this.near(e.x, e.y) && e.t !== 'react') continue;
      switch (e.t) {
        case 'hit': {
          const m = this.mobs.get(e.id); if (m) m.flash = 0.09;
          const burn = e.kind === 'burn' || e.kind === 'blast' || e.kind === 'fire', tint = ELEMENTS[e.kind]?.color || (e.kind === 'poison' ? '#9be07a' : e.kind === 'steam' ? '#e0e4f0' : null);
          if (floats++ < 10 && (e.n > 1 || e.kind !== 'burn')) { const p = this.screenOf(e.x, e.y, 1.1); floatText(e.crit ? `${e.n}!` : `${e.n}`, p.x + (Math.random() - 0.5) * 26, p.y, burn ? '#ffb040' : tint || '#fff', !e.crit); }
          this.sparks.burst(this.at(e.x, e.y, 0.5), Math.min(14, 4 + e.n / 3), { color: burn ? 0xff8a2a : tint ? hex(tint) : 0xffd9a0, speed: 2.6, up: 2.4 });
          if (e.kind !== 'burn' && e.kind !== 'poison') (burn ? sfx.burn : sfx.hit)();
          break;
        }
        case 'hurt': { const p = this.screenOf(e.x, e.y, 1.2); floatText(`${e.n}`, p.x, p.y, '#ff5a4a'); gfx.flash = Math.min(0.4, 0.12 + e.n / this.g.hero.d.life); this.shake = 0.18; this.sparks.burst(this.at(e.x, e.y, 0.6), 10, { color: 0xff4a3a, speed: 3, up: 2.5 }); sfx.hurt(); break; }
        case 'die': { const m = this.mobs.get(e.id); if (m) m.dying = 0.001; this.sparks.burst(this.at(e.x, e.y, 0.5), e.boss ? 90 : 26, { color: 0xd8d0ff, speed: e.boss ? 6 : 3.4, up: 3.6, life: 0.8, size: 0.09 }); if (e.boss) this.shake = 0.6; sfx.die(); break; }
        case 'react': { const [label, col, n, sound] = REACT[e.kind] || [e.kind, '#fff', 8, 'buff']; if (!this.near(e.x, e.y)) break; const p = this.screenOf(e.x, e.y, 1.6); floatText(label, p.x, p.y, col, true); if (n) this.sparks.burst(this.at(e.x, e.y, 0.6), n, { color: hex(col), speed: e.kind === 'explode' ? 6 : 3.4, up: 4, life: 0.8, size: 0.1 }); if (e.kind === 'explode') { this.ring(e.x, e.y, 2.5, 0xffb040, 0.3); this.shake = 0.4; this.flashLight.position.copy(this.at(e.x, e.y, 1)); this.flashLight.color.setHex(0xffb040); this.flashLight.intensity = 60; } (sfx[sound] || sfx.buff)(); break; }
        case 'arc': this.bolt(e.x0, e.y0, e.x1, e.y1, e.wisp ? 0xffd060 : 0xc9a0ff); if (!e.wisp) sfx.zap(); break;
        case 'cast': {
          const c = EL_HEX[e.el] || 0xffffff, h = this.g.hero; this.lunge = 1;
          if (e.kind === 'nova') { this.ring(h.x, h.y, e.r, c, 0.32); this.shake = 0.2; } else if (e.kind === 'burst') this.ring(e.x, e.y, e.r, c, 0.3);
          else if (e.kind === 'cone') for (let i = 0; i < 26; i++) { const a = e.ang + (Math.random() - 0.5) * 1.6, d = 0.6 + Math.random() * (e.r - 0.6); this.sparks.burst(this.at(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, 0.5), 2, { color: c, speed: 1.4, up: 2.2, gravity: 2, life: 0.5, size: 0.1, glow: 4 }); }
          else if (e.kind === 'dash' || e.kind === 'buff') this.sparks.burst(this.at(h.x, h.y, 0.6), 22, { color: c, speed: 2.4, up: 3, gravity: 2 });
          (e.el === 'fire' || e.el === 'oil' ? sfx.burn : e.el === 'storm' ? sfx.zap : e.el === 'frost' ? sfx.freeze : e.el === 'water' ? sfx.splash : sfx.card)();
          break;
        }
        case 'splash': this.ring(e.x, e.y, e.r, EL_HEX[e.el] || 0xffffff, 0.28); sfx.splash(); break;
        case 'nova': this.ring(e.x, e.y, e.r, 0xff5a4a, 0.3); this.shake = 0.35; sfx.boom(); break;
        case 'wind': { const m = this.mobs.get(e.id); if (m) m.lunge = 1; if (e.r) this.ring(e.x, e.y, e.r, 0xff3a2a, e.wind, { from: 1, disc: true, opacity: 0.2 }); break; }
        case 'swing': this.lunge = 1; if (e.r) { const h = this.g.hero; this.ring(h.x, h.y, e.r, EL_HEX[e.el] || 0xffffff, 0.16, { from: 0.5, disc: true, opacity: 0.22 }); } break;
        case 'hex': { const p = this.screenOf(e.x, e.y, 1.5); floatText('Weakened', p.x, p.y, '#9ad0ff', true); sfx.debuff(); break; }
        case 'pick': if (e.gold) { const p = this.screenOf(e.x, e.y, 0.6); floatText(`+${e.gold}`, p.x, p.y, '#f2c14a', true); sfx.coin(); } else sfx.click(); break;
        case 'drop': sfx.draw(); break;
        case 'drink': sfx.heal(); this.sparks.burst(this.at(this.g.hero.x, this.g.hero.y, 0.6), 16, { color: e.kind === 'life' ? 0xff5a4a : 0x4aa8ff, speed: 1.4, up: 3, gravity: 1, life: 0.8 }); break;
        case 'level': banner(`Level ${e.level}`, '#c08aff'); sfx.win(); this.sparks.burst(this.at(this.g.hero.x, this.g.hero.y, 0.6), 60, { color: 0xc08aff, speed: 3, up: 5, gravity: 3, life: 1 }); break;
        case 'open': case 'shrine': case 'well': this.refreshObject(this.z.objects[e.id]); sfx.buff(); break;
        default: break;
      }
    }
  }

  // --- per frame ------------------------------------------------------------------------------------
  update(dt, hover = null) {
    const t = this.time += dt, g = this.g, h = g.hero, zs = this.z.seen, W = this.W;
    this.reveal();
    // the hero
    this.lunge = Math.max(0, this.lunge - dt * 5);
    const hy = this.heightAt(h.x, h.y), step = h.moving ? Math.abs(Math.sin(t * 13)) * 0.07 : 0, l = Math.sin(this.lunge * Math.PI);
    this.hero.position.set(h.x + Math.cos(h.face) * l * 0.25, hy + step, h.y + Math.sin(h.face) * l * 0.25);
    this.hero.rotation.y = Math.PI / 2 - h.face; this.hero.rotation.x = h.dead ? -1.4 : 0;
    this.heroLamp.pos.set(h.x, hy + 1.0, h.y);
    if (this.follow) this.goal.set(clamp(h.x, 4, this.W - 4), 0, clamp(h.y, 3, this.H - 3));
    this.target.lerp(this.goal, 1 - Math.exp(-dt * 7));
    this.shake = Math.max(0, this.shake - dt * 1.6); gfx.flash = Math.max(0, gfx.flash - dt * 1.4);
    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 160);
    this.placeCamera();

    // foes: make what is new, move what lives, let the dead sink
    const alive = new Set();
    for (const m of g.mobs) {
      alive.add(m.id);
      let e = this.mobs.get(m.id);
      const seen = zs[Math.floor(m.y) * W + Math.floor(m.x)] && Math.hypot(m.x - h.x, m.y - h.y) < SIGHT + 2;
      if (!e) {
        if (!seen) continue;
        const grp = model(m.def.model), s = 0.62 * (m.def.size || (m.def.tier >= 3 ? 1.12 : 1)) * (m.champ ? 1.25 : 1);
        grp.scale.setScalar(s); this.scene.add(grp);
        const box = new THREE.Box3().setFromObject(grp), ice = new THREE.Mesh(iceGeo, iceMat); ice.visible = false; this.scene.add(ice);
        e = { g: grp, ice, s, tall: box.max.y - box.min.y, wide: Math.max(box.max.x - box.min.x, box.max.z - box.min.z), float: FLOATING.includes(m.def.model) || FLOATING.includes(m.key), ph: m.id * 1.7, flash: 0, lunge: 0, ring: null };
        if (m.champ || m.boss) { e.ring = model('ring', m.boss ? 0xff3a4a : 0xffd24a); e.ring.scale.setScalar(m.boss ? 1.6 : 1); this.scene.add(e.ring); }
        this.mobs.set(m.id, e);
      }
      e.g.visible = !!seen; if (e.ring) e.ring.visible = !!seen;
      e.lunge = Math.max(0, e.lunge - dt * 4);
      const y = this.heightAt(m.x, m.y), ll = Math.sin(e.lunge * Math.PI) * 0.3, fa = m.face || 0;
      e.g.position.set(m.x + Math.cos(fa) * ll, y + (e.float ? 0.3 + Math.sin(t * 2.2 + e.ph) * 0.08 : m.awake && m.st.frozen <= 0 ? Math.abs(Math.sin(t * 9 + e.ph)) * 0.04 : 0), m.y + Math.sin(fa) * ll);
      e.g.rotation.y = Math.PI / 2 - fa;
      if (e.ring) { e.ring.position.set(m.x, y + 0.05, m.y); e.ring.rotation.y = t; }
      e.ice.visible = !!seen && m.st.frozen > 0;
      if (e.ice.visible) { e.ice.scale.set(e.wide * 0.9 + 0.2, e.tall + 0.2, e.wide * 0.9 + 0.2); e.ice.position.set(m.x, y + e.ice.scale.y / 2, m.y); }
      if (e.g.userData.lit) { e.g.userData.lit.material = e.flash > 0 ? whiteMat : e.lit || (e.lit = e.g.userData.lit.material); e.flash -= dt; }
      if (seen && Math.random() < dt * 3) { const k = m.st.burn > 0 ? 0xff8a2a : m.st.poison > 0 ? 0x9be07a : m.st.chill > 0 ? 0x9fe8ff : m.st.wet > 0 ? 0x4aa8ff : m.st.oil > 0 ? 0xd9a92c : 0; if (k) this.sparks.burst(this.at(m.x, m.y, 0.5), 2, { color: k, speed: 0.5, up: 1.6, gravity: 0.5, life: 0.7, size: 0.06 }); }
    }
    for (const [id, e] of this.mobs) if (!alive.has(id)) {
      e.dying = (e.dying || 0.001) + dt * 3; e.ice.visible = false;
      e.g.scale.set(e.s * (1 + e.dying * 0.3), e.s * Math.max(0.01, 1 - e.dying), e.s * (1 + e.dying * 0.3));
      if (e.dying >= 1) { this.scene.remove(e.g, e.ice); if (e.ring) this.scene.remove(e.ring); this.mobs.delete(id); }
    }
    // things in flight
    const mat = new THREE.Matrix4(), col = new THREE.Color(); let n = 0;
    for (const s of g.shots) { if (n >= 160) break; const sz = s.by === 'hero' ? 0.16 : 0.2; mat.makeScale(sz, sz, sz).setPosition(s.x, this.heightAt(s.x, s.y) + 0.6, s.y); this.shots.setMatrixAt(n, mat); this.shots.setColorAt(n, col.set(s.by === 'mob' && !s.el ? 0xb264ff : EL_HEX[s.el] || 0xfff0d0).multiplyScalar(s.by === 'hero' ? 3.5 : 4.5)); n++; if (Math.random() < dt * 20) this.sparks.burst(this.at(s.x, s.y, 0.6), 1, { color: EL_HEX[s.el] || 0xb264ff, speed: 0.3, up: 0.2, gravity: 0, life: 0.25, size: 0.07 }); }
    this.shots.count = n; this.shots.instanceMatrix.needsUpdate = true; if (this.shots.instanceColor) this.shots.instanceColor.needsUpdate = true;
    // what lies on the ground: pools, sentries, drops
    while (this.pools.length < g.pools.length) { const m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, toneMapped: false, depthWrite: false })); m.rotation.x = -Math.PI / 2; this.scene.add(m); this.pools.push(m); }
    this.pools.forEach((m, i) => { const p = g.pools[i]; m.visible = !!p; if (p) { m.position.set(p.x, this.heightAt(p.x, p.y) + 0.1, p.y); m.scale.setScalar(p.r); m.material.color.setHex(EL_HEX[p.el] || 0xffffff); m.material.opacity = 0.16 + Math.sin(t * 6) * 0.05; if (Math.random() < dt * 30) { const a = Math.random() * 6.283, d = Math.random() * p.r; this.sparks.burst(new THREE.Vector3(p.x + Math.cos(a) * d, m.position.y + 2.4, p.y + Math.sin(a) * d), 1, { color: EL_HEX[p.el], speed: 0.1, up: -3, gravity: 6, life: 0.5, size: 0.06 }); } } });
    this.sync(this.posts, g.sentries, (s) => { const m = model('sentry', EL_HEX[s.el]); m.scale.setScalar(0.8); m.position.set(s.x, this.heightAt(s.x, s.y), s.y); return m; });
    this.sync(this.drops, g.drops, (d) => {
      const m = d.gold ? model('gold') : d.potion ? model('i:potion', POTIONS[d.potion][1]) : new Vox().b(0, 0, 0, 3.4, 3.4, 3.4, hex(RARITY[d.item.rarity][1]), d.item.rarity === 'plain' ? 0.9 : 2.4).build();
      m.scale.setScalar(d.gold ? 0.45 : d.potion ? 0.5 : 1); m.position.set(d.x, this.heightAt(d.x, d.y) + 0.02, d.y);
      if (d.item) { const lab = el('div', 'droplabel', d.item.name); lab.style.color = RARITY[d.item.rarity][1]; lab.onpointerdown = (ev) => { ev.stopPropagation(); this.onPick?.(d.id); }; this.labels.appendChild(lab); m.userData.label = lab; m.userData.d = d; this.sparks.burst(this.at(d.x, d.y, 0.3), 10, { color: hex(RARITY[d.item.rarity][1]), speed: 1.4, up: 3 }); }
      return m;
    }, (m) => m.userData.label?.remove());
    for (const m of this.drops.values()) { const lab = m.userData.label; if (!lab) continue; const d = m.userData.d, show = zs[Math.floor(d.y) * W + Math.floor(d.x)] && Math.hypot(d.x - h.x, d.y - h.y) < SIGHT + 3; lab.classList.toggle('hidden', !show); if (show) { const p = this.screenOf(d.x, d.y, 0.55); lab.style.left = p.x + 'px'; lab.style.top = p.y + 'px'; } m.rotation.y = t * 1.5; }

    // rings and discs that live a moment
    for (const f of [...this.fx]) { f.life -= dt; const k = 1 - Math.max(0, f.life) / f.max; f.m.scale.setScalar(f.r * (f.from + (1 - f.from) * k)); f.m.material.opacity = f.opacity * (f.from === 1 ? 0.5 + k * 0.5 : 1 - k * 0.7); if (f.life <= 0) { this.scene.remove(f.m); f.m.material.dispose(); this.fx.splice(this.fx.indexOf(f), 1); } }
    // under the pointer
    this.mark.visible = !!hover;
    if (hover) { this.mark.position.set(hover.x, this.heightAt(hover.x, hover.y) + 0.09, hover.y); this.mark.scale.setScalar(hover.r); this.mark.material.color.setHex(hover.color).multiplyScalar(2.2); }

    // fog easing
    let dirty = false;
    for (let i = 0; i < zs.length; i++) if (zs[i] - this.fogNow[i] > 0.002) { this.fogNow[i] = Math.min(1, this.fogNow[i] + dt * 2.5); this.fogData[i] = this.fogNow[i] * 255; dirty = true; }
    if (dirty) this.fog.needsUpdate = true;
    for (const e of this.objs.values()) { if (e.parts.flame) { const f = 0.85 + Math.sin(t * 13) * 0.1 + Math.sin(t * 7.3) * 0.08; e.parts.flame.scale.set(1, f, 1); } if (e.parts.seal) { e.parts.seal.material.opacity = 0.35 + Math.sin(t * 3) * 0.15; e.parts.seal.material.color.setHex(this.sealed ? 0xff3a4a : 0xc08aff); } }

    // the nine nearest lamps get real lights
    const tx = this.target.x, tz = this.target.z;
    const live = this.sources.slice().sort((a, b) => (a.hero ? -1 : b.hero ? 1 : Math.hypot(a.pos.x - tx, a.pos.z - tz) - Math.hypot(b.pos.x - tx, b.pos.z - tz)));
    this.lamps.forEach((lmp, i) => {
      const s = live[i];
      if (!s || (!s.hero && Math.hypot(s.pos.x - tx, s.pos.z - tz) > 22)) { lmp.intensity = 0; return; }
      lmp.position.copy(s.pos); lmp.color.setHex(s.color);
      lmp.intensity = s.power * (0.86 + Math.sin(t * 9 + s.seed) * 0.07 + Math.sin(t * 23 + s.seed * 3) * 0.05); lmp.distance = 4.5 + s.power * 0.45;
    });
    this.motes.update(dt, t, this.target, this.L);
    this.sparks.update(dt);
    this.moon.target.position.set(tx, 0, tz); this.moon.position.set(tx - 14, 30, tz + 9);
  }
  // Keep a set of models in step with a list of things that have ids.
  sync(map, list, make, drop = null) {
    const ids = new Set(list.map((x) => x.id));
    for (const x of list) if (!map.has(x.id)) { const m = make(x); this.scene.add(m); map.set(x.id, m); }
    for (const [id, m] of map) if (!ids.has(id)) { this.scene.remove(m); drop?.(m); map.delete(id); }
  }

  render() {
    shared.uFog.value = this.fog; shared.uFogRect.value.set(0, 0, this.W, this.H);
    renderScene(this.scene, this.cam, { focus: this.target, blur: clamp(13 / this.viewH, 0.35, 1.2), range: 0.024 });
  }
}
