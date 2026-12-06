// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// A battle on screen: a small 3D arena, the hand of cards, and the playback of combat events.
// The rules live in combat.js; this file only shows them and turns clicks into playCard/endTurn.

import { THREE, gfx, shared, noFog, renderScene, litMaterial, Motes } from './gfx.js';
import { Vox, vox, model, FLOATS } from './models.js';
import { Combat, rankMoves, botPotion } from './combat.js';
import { CARDS, HEROES, ELEMENTS, LOOKS, POTIONS, SENTRIES, cardView, cardText, STATUS, POWERS } from './data.js';
import { $, el, icon, cardEl, potionEl, floatText, banner, showTip, tipOn, showDeck } from './ui.js';
import { sfx } from './audio.js';
import { Rng, hash2, clamp } from './util.js';

// Where a fight happens. A warden's lair and the throne have arenas of their own; every other fight
// takes the look of the region it is fought in (LOOKS in data.js).
const ARENAS = {
  lair: { ground: [0x45424f, 0x514e5c, 0x3a3844], ring: [0x5f5c6c, 0x504e5c], props: ['pillar', 'dead', 'rock', 'pillar', 'mountain'], fire: 0x8dffb0, mote: [0x8dffb0, 'rise'] },
  throne: { ground: [0x2c2638, 0x352e44, 0x241f2e], ring: [0x41385a, 0x4a4066], props: ['pillar', 'pillar', 'pillar', 'mountain_hollow', 'dead'], fire: 0xb264ff, mote: [0xb264ff, 'rise'] },
};
const arenaOf = (key) => { const L = LOOKS[key] || LOOKS.vale; return ARENAS[key] || { ground: L.ground[0], ring: L.ground[2].slice(0, 2), props: [...L.trees, ...L.trees, L.mountain, 'rock', ...L.small.filter((m) => typeof m === 'string' && m !== 'reed')], fire: L.fire, mote: L.mote }; };
const SPOTS = { 1: [[3.9, 0.5]], 2: [[2.5, 1.2], [5.6, -0.6]], 3: [[1.3, 1.4], [3.9, -0.9], [6.3, 0.9]] };
const SIZE = { 1: 1.7, 2: 1.85, 3: 2.05, 4: 2.4, 5: 2.6 };
const ST_ICON = { windup: ['up', '#ff9a5a'], heavyhand: ['str', '#ff9a5a'], reserves: ['sun', '#ffb347'], capacitor: ['bolt', '#ffe08a'], order: ['hour', '#ffe08a'], chainreact: ['sun', '#ffb040'], spree: ['skull', '#ff5a4a'], chamber: ['drop', '#7fd0ff'], whirl: ['wind', '#ffe08a'], envenom: ['skull', '#9be07a'], frostbite: ['flake', '#9fe8ff'], oiled: ['oil', '#d9a92c'], spray: ['drop', '#4aa8ff'], bladework: ['shield', '#e4ecff'], stun: ['hour', '#ffe08a'], poison: ['skull', '#9be07a'], bramble: ['thorns', '#9be07a'], memory: ['deck', '#ff9a3a'], deft: ['wind', '#e4ecff'], granite: ['stone', '#a8c070'], well: ['drop', '#4aa8ff'], echo: ['drop', '#9ad0ff'], caller: ['bolt', '#c9a0ff'], keep: ['stone', '#a8c070'], tailwind: ['wind', '#e4ecff'], tide: ['drop', '#4aa8ff'], surge: ['bolt', '#ffe08a'], pyre: ['skull', '#ff8a3a'], resonance: ['star', '#c08aff'], wet: ['drop', '#4aa8ff'], oil: ['oil', '#d9a92c'], chill: ['flake', '#9fe8ff'], frozen: ['flake', '#ffffff'], storm: ['bolt', '#c9a0ff'], str: ['str', '#ff9a5a'], weak: ['weak', '#9ad0ff'], vuln: ['vuln', '#ff7ad0'], burn: ['flame', '#ff9a3a'], thorns: ['thorns', '#9be07a'], ember: ['flame', '#ffd060'], vigil: ['shield', '#9ad0ff'], kindle: ['flame', '#ff6a4a'], fury: ['up', '#ff9a5a'], stalwart: ['shield', '#e0e0ff'], clarity: ['eye', '#c08aff'] };
const whiteMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3), toneMapped: false });
const iceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.85, 1.05), transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false });
const iceGeo = new THREE.BoxGeometry(1, 1, 1);
const hex = (c) => parseInt(c.slice(1), 16);
// How each reaction looks and sounds: [label, colour, sparks, sound]
const REACT = {
  explode: ['EXPLOSION', '#ffb040', 70, 'boom'], conduct: ['CONDUCT', '#c9a0ff', 40, 'zap'], freeze: ['FROZEN', '#9fe8ff', 40, 'freeze'], shatter: ['SHATTER', '#e8fbff', 50, 'shatter'],
  steam: ['STEAM', '#e0e4f0', 36, 'steam'], scald: ['SCALD', '#ffd0b0', 30, 'steam'], quench: ['QUENCHED', '#9fe8ff', 16, 'steam'], thaw: ['THAW', '#7fc8ff', 16, 'steam'],
  stagger: ['STAGGERED', '#9fe8ff', 20, 'freeze'], stun: ['STUNNED', '#ffe08a', 36, 'shatter'], immune: ['IMMUNE', '#9a93a8', 0, 'block'],
};

class Sparks {
  constructor(scene, n = 420) {
    this.n = n; this.p = [];
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) { this.p.push({ life: 0 }); this.mesh.setColorAt(i, new THREE.Color(0, 0, 0)); }
    this.next = 0; this.m = new THREE.Matrix4(); this.c = new THREE.Color();
    scene.add(this.mesh);
  }
  burst(pos, count, { color = 0xffa040, glow = 3, speed = 3, up = 2, life = 0.6, size = 0.09, gravity = 9, spread = 0.3 } = {}) {
    for (let i = 0; i < count; i++) {
      const q = this.p[this.next], a = Math.random() * 6.283, s = speed * (0.4 + Math.random() * 0.8);
      q.x = pos.x + (Math.random() - 0.5) * spread; q.y = pos.y + (Math.random() - 0.5) * spread; q.z = pos.z + (Math.random() - 0.5) * spread;
      q.vx = Math.cos(a) * s; q.vz = Math.sin(a) * s * 0.6; q.vy = up * (0.5 + Math.random());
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

export class Battle {
  constructor({ hero, foes, arena = 'vale', week = 0, rank = 0, seed = 1, title = '', onEnd }) {
    this.onEnd = onEnd; this.onAuto = null; // set once the screen is built, so the first setAuto does not echo back
    this.combat = new Combat({ hero, foes, rng: new Rng(seed), week, rank });
    this.time = 0; this.busy = true; this.sel = null; this.hover = null; this.ptr = { x: 0, y: 0 }; this.targetFoe = null; this.shake = 0; this.waits = [];
    this.buildScene(arenaOf(arena), seed, hero);
    this.heroName = HEROES[hero.cls]?.name || 'Warden';
    this.buildDom();
    this.onDown = (e) => this.pointerDown(e); this.onMove = (e) => this.pointerMove(e); this.onUp = (e) => this.pointerUp(e); this.onKey = (e) => this.key(e);
    addEventListener('pointerdown', this.onDown); addEventListener('pointermove', this.onMove); addEventListener('pointerup', this.onUp); addEventListener('keydown', this.onKey);
    if (title) banner(title, '#ff8a70');
    this.play(this.combat.take());
  }

  destroy() {
    removeEventListener('pointerdown', this.onDown); removeEventListener('pointermove', this.onMove); removeEventListener('pointerup', this.onUp); removeEventListener('keydown', this.onKey);
    this.root.remove(); this.dead = true; showTip(null);
    const fx = $('#fx'); fx.getContext('2d').clearRect(0, 0, fx.width, fx.height);
  }

  // --- the arena -------------------------------------------------------------------------------
  buildScene(A, seed, hero) {
    const scene = this.scene = new THREE.Scene(), v = new Vox(), r = new Rng(seed * 31 + 7);
    for (let z = -12; z < -4.5; z += 0.5) for (let x = -13; x < 13; x += 0.5) {
      const n = hash2(Math.round(x * 2), Math.round(z * 2), seed + 11);
      v.b(x + 0.25, -0.4, z + 0.25, 0.5, 0.42 + n * 0.1, 0.5, new THREE.Color(A.ground[Math.floor(n * 3)]).multiplyScalar(0.7 + n * 0.2).getHex());
    }
    for (let z = -4.5; z < 4.5; z += 0.25) for (let x = -13; x < 13; x += 0.25) {
      const cx = x + 0.125, cz = z + 0.125, d = Math.hypot(cx / 7.6, (cz - 0.4) / 2.5);
      const n = hash2(Math.round(x * 4), Math.round(z * 4), seed);
      const inRing = d + (n - 0.5) * 0.22 < 1;
      const pal = inRing ? A.ring : A.ground;
      const c = new THREE.Color(pal[Math.floor(n * pal.length)]).multiplyScalar(0.84 + hash2(Math.round(x), Math.round(z * 2), seed + 3) * 0.3);
      v.b(cx, -0.4, cz, 0.25, 0.4 + (inRing ? n * 0.03 : 0.04 + n * 0.07), 0.25, c.getHex());
    }
    [[0x5a4630, 0.5], [0x6e5a40, 0.5], [0x4a3c30, 0.6], [0x3a3038, 0.9], [0x2a2430, 1.4]].reduce((y, [hex, h], i) => { v.b(0, y - h, -3.75, 26 - i * 0.12, h, 16.5 - i * 0.12, hex); return y - h; }, -0.4);
    const u = 1 / 16;
    for (let i = 0; i < 16; i++) { // a crowd of scenery along the back and the sides
      const back = i < 11, x = back ? -9.4 + i * 1.88 + r.next() * 0.8 : (i % 2 ? -1 : 1) * (9.2 + r.next() * 2), z = back ? -4.2 + r.next() * 1.2 : -1 + r.next() * 4;
      const name = r.pick(A.props);
      v.put(vox(name, r.int(5)), { x, y: 0.05, z, s: u * (name.startsWith('mountain') ? 1.6 : name.startsWith('rock') || name.startsWith('bush') ? 1.6 : 1.5 + r.next() * 0.8), ry: r.int(4) * 1.5708 });
    }
    for (let i = 0; i < 70; i++) { // the far country, soft with distance
      const name = r.pick(A.props), big = name.startsWith('mountain');
      v.put(vox(name, r.int(5)), { x: -13 + r.next() * 26, y: 0.05, z: -11.5 + r.next() * 6, s: u * (big ? 1.8 + r.next() * 1.2 : 1.9 + r.next() * 1.3), ry: r.int(4) * 1.5708 });
    }
    for (let i = 0; i < 26; i++) v.put(vox(r.chance(0.6) ? 'tuft' : 'rock', r.int(2)), { x: -9.5 + r.next() * 19, y: 0.05, z: r.chance(0.5) ? 2.6 + r.next() * 1.7 : -3 + r.next() * 1.2, s: u * 1.2 });
    scene.add(v.build(1));

    scene.add(new THREE.HemisphereLight(0x7088d8, 0x1c1826, 0.55));
    const key = new THREE.DirectionalLight(0xffe0c0, 1.15); key.position.set(-6, 11, 9);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.002; key.shadow.normalBias = 0.04;
    const sc = key.shadow.camera; sc.left = -13; sc.right = 13; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 40;
    const rim = new THREE.DirectionalLight(0x8fa8ff, 1.5); rim.position.set(7, 6, -9);
    scene.add(key, rim);
    this.fires = [];
    for (const x of [-6.6, 7.9]) {
      const b = model('brazier', A.fire); b.scale.setScalar(1.7); b.position.set(x, 0.05, -2.7); scene.add(b);
      const l = new THREE.PointLight(A.fire, 14, 13, 1.5); l.position.set(x, 1.6, -2.4); scene.add(l); this.fires.push(l);
    }
    this.lantern = new THREE.PointLight(0xffb060, 8, 9, 1.5); scene.add(this.lantern);
    this.flashLight = new THREE.PointLight(0xffffff, 0, 10, 1.4); scene.add(this.flashLight);
    this.sparks = new Sparks(scene);
    this.motes = new Motes(scene, 130, 12, 6); this.weather = A; // the region's weather drifts over the fight too
    this.fireColor = A.fire;

    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 80);
    this.focus = new THREE.Vector3(1, 0.9, 0.4);

    const c = this.combat;
    const mk = (who, name, x, z, scale, dir, look) => {
      const g = model(name, look); g.scale.setScalar(scale); g.rotation.y = dir * (Math.PI / 2 - 0.6);
      g.position.set(x, 0.05, z); scene.add(g);
      const box = new THREE.Box3().setFromObject(g), size = box.getSize(new THREE.Vector3());
      const ice = new THREE.Mesh(iceGeo, iceMat); ice.visible = false; scene.add(ice);
      ice.scale.set(Math.max(size.x, size.z) * 0.86 + 0.3, size.y + 0.25, Math.max(size.x, size.z) * 0.7 + 0.3); ice.position.set(x, 0.05 + ice.scale.y / 2, z);
      return { who, g, ice, home: new THREE.Vector3(x, 0.05, z), scale, dir, height: box.max.y - 0.05, lunge: 0, hop: 0, shake: 0, flash: 0, dying: 0, gone: false, float: FLOATS.has(name), ph: x * 1.3 };
    };
    this.units = { player: mk('player', 'hero', -3.9, 0.6, 2.0, 1, hero.cls) };
    const spots = SPOTS[c.foes.length];
    c.foes.forEach((f, i) => { this.units[i] = mk(i, f.model, spots[i][0], spots[i][1], f.def.herald ? 2.0 : f.def.size || SIZE[f.def.tier], -1, f.def.look); });
  }

  placeCamera() {
    const aspect = gfx.dw / gfx.dh, vh = Math.max(8.3, 15 / aspect), c = this.cam;
    c.left = -vh * aspect / 2; c.right = vh * aspect / 2; c.top = vh * 0.47; c.bottom = -vh * 0.53; c.updateProjectionMatrix();
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
    c.position.set(0.9 - 2.4 + sx, 6.3 + sy, 17); c.lookAt(0.9 + sx, 0.75 + sy, 0); c.updateMatrixWorld();
  }

  screen(v3) { const p = v3.clone().project(this.cam); return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight }; }
  unitPos(u, up = 0.5) { return new THREE.Vector3(u.home.x, u.home.y + u.height * up + (u.float ? 0.4 : 0), u.home.z); }

  // --- DOM -------------------------------------------------------------------------------------
  buildDom() {
    const root = this.root = el('div'); root.id = 'battle';
    root.innerHTML = `<div id="hand"></div><div id="belt"></div><div id="energy"><span></span></div>
<div id="drawpile" class="panel pile">${icon('deck', '#9ad0ff', 3)}<span></span><small>draw</small></div>
<div id="discardpile" class="panel pile"><small>discard</small><span></span>${icon('deck', '#c8a0a0', 3)}</div>
<div id="exhaustpile" class="panel pile hidden"><small>exhausted</small><span></span></div>
<button id="endturn" class="btn" title="Space">End Turn</button>
<button id="autoplay" class="btn stone" title="A: let the built-in player take your turns">Auto</button>
<button id="speed" class="btn stone" title="F: how fast the fight plays">Speed 1x</button>`;
    document.body.appendChild(root);
    this.handEl = root.querySelector('#hand');
    root.querySelector('#endturn').onclick = () => this.endTurn();
    root.querySelector('#autoplay').onclick = (e) => { e.stopPropagation(); this.setAuto(!this.auto); };
    root.querySelector('#speed').onclick = (e) => { e.stopPropagation(); this.setSpeed(); }; this.setSpeed(0);
    root.querySelector('#drawpile').onclick = () => showDeck('Draw pile', this.combat.draw);
    root.querySelector('#discardpile').onclick = () => showDeck('Discard pile', this.combat.discard);
    root.querySelector('#exhaustpile').onclick = () => showDeck('Exhausted', this.combat.exhaust);
    tipOn(root.querySelector('#energy'), () => '<h4>Energy</h4>Cards cost Energy. It refills every turn.');
    this.cards = new Map(); // uid -> element
    this.hand = [];         // uids as shown
    this.disp = { player: this.snap(this.combat.player), foes: this.combat.foes.map((f) => this.snap(f)) };
    for (const k of ['player', ...this.combat.foes.map((_, i) => i)]) {
      const u = this.units[k], f = k === 'player' ? null : this.combat.foes[k];
      u.el = el('div', 'unit', `<div class="hpbar"><i></i><span></span><div class="blk hidden"></div></div><div class="nm">${f ? f.name : this.heroName}</div><div class="sts"></div>`);
      root.appendChild(u.el);
      if (f) { u.intent = el('div', 'panel intent'); root.appendChild(u.intent); tipOn(u.intent, () => this.intentTip(k)); }
    }
    this.ring = el('div', 'target-ring hidden'); root.appendChild(this.ring);
    // start empty: the opening events will fill hp, block and hand
    const blank = () => ({ str: 0, weak: 0, vuln: 0, burn: 0, wet: 0, oil: 0, chill: 0, frozen: 0, stun: 0, poison: 0 });
    this.disp.player.block = 0; this.disp.player.st = blank(); this.disp.player.pw = {};
    for (const f of this.disp.foes) f.st = { ...blank(), str: this.combat.foes[f.who].st.str };
    this.energyShown = 0;
    this.refresh();
  }

  snap(u) { return { who: u.who, hp: u.hp, maxHp: u.maxHp, block: u.block, st: { ...u.st }, pw: { ...(u.pw || {}) }, alive: u.alive !== false }; }
  dispOf(who) { return who === 'player' ? this.disp.player : this.disp.foes[who]; }

  intentTip(i) {
    const f = this.combat.foes[i], v = this.combat.intentView(f), parts = [];
    if (this.dispOf(i).st.frozen || this.dispOf(i).st.stun) parts.push('<b>Stunned:</b> it will lose this turn, and this with it.');
    if (v.atk) parts.push(`Attacks for <b>${v.atk}</b>${v.times > 1 ? ` x ${v.times}` : ''}${v.el ? ' with ' + ELEMENTS[v.el].name : ''}.`);
    if (v.block) parts.push(`Gains <b>${v.block}</b> Block.`);
    if (v.buff) parts.push('Strengthens or heals.');
    if (v.debuff) parts.push('Hexes you.');
    return `<h4>${v.name}</h4>${parts.join(' ')}`;
  }

  refresh() {
    const c = this.combat, root = this.root;
    const en = root.querySelector('#energy');
    en.firstChild.textContent = this.energyShown; en.classList.toggle('empty', this.energyShown <= 0);
    root.querySelector('#drawpile span').textContent = c.draw.length;
    root.querySelector('#discardpile span').textContent = c.discard.length;
    const ex = root.querySelector('#exhaustpile'); ex.classList.toggle('hidden', !c.exhaust.length); ex.querySelector('span').textContent = c.exhaust.length;
    root.querySelector('#endturn').disabled = this.busy || !!c.over;
    const belt = root.querySelector('#belt'); // the potions: click one to use it
    if (belt.dataset.now !== c.potions.join()) { belt.dataset.now = c.potions.join(); belt.innerHTML = ''; c.potions.forEach((key, i) => { const e = potionEl(key, POTIONS[key].passive ? '' : '<div class="hint">Click to use it. It costs nothing.</div>'); e.onclick = (ev) => { ev.stopPropagation(); if (!this.busy && !c.over && !POTIONS[key].passive) { showTip(null); this.play(c.usePotion(i)); } }; e.addEventListener('pointerdown', (ev) => ev.stopPropagation()); belt.appendChild(e); }); }
    for (const k in this.units) {
      const u = this.units[k], d = this.dispOf(u.who);
      u.el.classList.toggle('hidden', !d.alive);
      const bar = u.el.querySelector('.hpbar');
      bar.querySelector('i').style.width = Math.max(0, d.hp / d.maxHp * 100) + '%';
      const big = (n) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : n); // a warden's health runs to six figures
      bar.querySelector('span').textContent = `${big(Math.max(0, d.hp))}/${big(d.maxHp)}`;
      bar.classList.toggle('blocked', d.block > 0);
      const blk = bar.querySelector('.blk'); blk.classList.toggle('hidden', d.block <= 0); blk.textContent = d.block;
      const sts = u.el.querySelector('.sts'); sts.innerHTML = '';
      const add = (key, n, info) => {
        if (!n) return;
        const [ic, col] = ST_ICON[key] || ['star', '#ffffff'], s = el('div', 'st', icon(ic, col, 2) + `<span style="color:${col}">${n}</span>`);
        tipOn(s, () => `<h4>${info[0]}</h4>${info[1].replace('{n}', `<b>${n}</b>`)}`); sts.appendChild(s);
      };
      for (const key of ['str', 'weak', 'vuln', 'burn', 'poison', 'wet', 'oil', 'chill', 'frozen', 'stun']) add(key, d.st[key], STATUS[key]);
      const def = u.who === 'player' ? null : c.foes[u.who].def;
      for (const [aff, sign, word] of [['weak', '+', 'takes 50% more'], ['resist', '-', 'takes half and shrugs off the mark of']]) if (def && def[aff]) {
        const E = ELEMENTS[def[aff]], chip = el('div', 'st aff', icon(E.icon, E.color, 2) + `<small style="color:${E.color}">${sign === '+' ? 'x1.5' : 'x0.5'}</small>`);
        tipOn(chip, () => `<h4>${aff === 'weak' ? 'Weak to' : 'Resists'} ${E.name}</h4>It ${word} ${E.name}.`); sts.appendChild(chip);
      }
      u.ice.visible = d.alive && d.st.frozen > 0;
      if (u.who === 'player') { // what stands with the hero: sentries and the Wisp
        c.sentries.forEach((s2) => { const [name, , elx, , words] = SENTRIES[s2.key], col = elx ? ELEMENTS[elx].color : '#e9e2cc', chip = el('div', 'st', icon('hour', col, 2) + `<span style="color:${col}">${s2.shots}</span>`); tipOn(chip, () => `<h4>${name}</h4>At the end of each of your turns it ${words}. ${s2.shots} more time${s2.shots > 1 ? 's' : ''}.`); sts.appendChild(chip); });
        if (c.wisp && c.wisp.hp > 0) { const chip = el('div', 'st', icon('sun', '#ffd060', 2) + `<span style="color:#ffd060">${c.wisp.hp}</span>`); tipOn(chip, () => `<h4>The Wisp</h4>Blows that get past your Block land on the Wisp first. It has <b>${c.wisp.hp}</b> health.`); sts.appendChild(chip); }
        this.syncAllies();
      }
      for (const key in d.pw) add(key, d.pw[key], POWERS[key]);
      if (u.intent) {
        u.intent.classList.toggle('hidden', !d.alive || !!c.over);
        if (d.alive && c.foes[u.who].alive) {
          const v = c.intentView(c.foes[u.who]);
          let h = '';
          if (d.st.frozen) h += icon('flake', '#ffffff', 3); else if (d.st.stun) h += icon('hour', '#ffe08a', 3);
          if (v.atk) h += icon(v.el ? ELEMENTS[v.el].icon : 'sword', v.el ? ELEMENTS[v.el].color : '#ff8a70', 3) + `<span>${v.atk}${v.times > 1 ? 'x' + v.times : ''}</span>`;
          if (v.block) h += icon('shield', '#9ad0ff', 3);
          if (v.buff) h += icon('up', '#9be07a', 3);
          if (v.debuff) h += icon('skull', '#c08aff', 3);
          u.intent.innerHTML = h; u.intent.classList.toggle('atk', !!v.atk);
        }
      }
    }
    this.syncHandText();
  }

  calc() { const c = this.combat, t = this.targetFoe != null ? c.foes[this.targetFoe] : null; return { dmg: (n, card) => c.previewDamage(card, n, t), block: (n, card) => n + (card.plus || 0) + (card.addBlock || 0) + c.mod('block', card), mod: (kind, card) => c.mod(kind, card) }; }

  syncHandText() {
    const calc = this.calc(), c = this.combat;
    for (const uid of this.hand) {
      const e = this.cards.get(uid), inst = e.inst, v = cardView(inst);
      const live = c.hand.includes(inst), cost = live ? c.costOf(inst) : v.cost;
      e.querySelector('.text').innerHTML = `<span>${cardText(v, calc)}</span>`;
      if (v.cost >= 0) e.querySelector('.cost span').textContent = v.x ? 'X' : cost;
      e.classList.toggle('cheap', cost < v.cost);
      e.classList.toggle('off', !!v.unplayable || cost > this.energyShown || !!c.over || (!!v.corpse && !c.fallenFoe()));
    }
  }

  addCard(uid) {
    const inst = [...this.combat.hand, ...this.combat.discard, ...this.combat.exhaust, ...this.combat.draw].find((c) => c.uid === uid) || { uid, id: 'soot', up: false };
    const e = cardEl(inst, this.calc()); e.inst = inst; e.uid = uid;
    e.style.transform = `translate(${-innerWidth * 0.46}px, 60px) scale(0.3)`;
    e.addEventListener('pointerenter', () => { if (this.sel == null) { this.hover = uid; this.layout(); } });
    e.addEventListener('pointerleave', () => { if (this.hover === uid) { this.hover = null; this.layout(); } });
    e.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); this.pickCard(uid, ev); });
    this.handEl.appendChild(e);
    this.cards.set(uid, e); this.hand.push(uid);
    void e.offsetWidth; // let the starting transform apply before the layout one
    this.layout();
  }

  removeCard(uid, how) {
    const e = this.cards.get(uid);
    if (!e) return;
    this.hand = this.hand.filter((u) => u !== uid); this.cards.delete(uid);
    if (this.sel === uid) this.sel = null;
    if (this.hover === uid) this.hover = null;
    e.classList.add('gone');
    e.style.transform = how === 'play' ? `translate(0px, ${-innerHeight * 0.42}px) scale(0.9)` : how === 'exhaust' ? `translate(0px, -120px) scale(0.5) rotate(20deg)` : `translate(${innerWidth * 0.46}px, 60px) scale(0.3)`;
    setTimeout(() => e.remove(), 220);
    this.layout();
  }

  layout() {
    const n = this.hand.length, cs = parseFloat(getComputedStyle(this.root).getPropertyValue('--cs')) || 1, w = 164 * cs;
    const space = Math.min(w * 0.86, (innerWidth - 420 - w) / Math.max(1, n - 1));
    this.hand.forEach((uid, i) => {
      const e = this.cards.get(uid), k = i - (n - 1) / 2;
      let x = k * space, y = -6 + k * k * 4, rot = k * 3.6, s = 1, z = 10 + i;
      if (uid === this.sel) {
        if (this.dragFree) { x = this.ptr.x - innerWidth / 2; y = this.ptr.y - innerHeight + w * 0.7; rot = 0; s = 1.1; z = 200; }
        else { y = -w * 0.3; rot = 0; s = 1.22; z = 200; }
      } else if (uid === this.hover && this.sel == null) { y = -w * 0.06; rot = 0; s = 1.28; z = 100; }
      e.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${s})`; e.style.zIndex = z;
      e.classList.toggle('sel', uid === this.sel);
    });
  }

  // --- input -------------------------------------------------------------------------------------
  handZone() { return innerHeight - 250 * (parseFloat(getComputedStyle(this.root).getPropertyValue('--cs')) || 1); }
  foeAt(x, y) {
    let best = null;
    for (const f of this.combat.living()) {
      const u = this.units[f.who], a = this.screen(this.unitPos(u, 0)), b = this.screen(this.unitPos(u, 1)), half = Math.max(60, (a.y - b.y) * 0.5);
      if (x > a.x - half && x < a.x + half && y > b.y - 70 && y < a.y + 60) best = f.who;
    }
    return best;
  }

  pickCard(uid, ev) {
    if (this.busy || this.combat.over) return;
    const inst = this.cards.get(uid).inst;
    if (!this.combat.canPlay(inst)) { floatText(cardView(inst).unplayable ? 'Unplayable' : cardView(inst).corpse && !this.combat.fallenFoe() ? 'No fallen foe' : 'Not enough energy', ev.clientX, ev.clientY - 40, '#ff8a70', true); return; }
    sfx.click();
    this.sel = uid; this.hover = null; this.dragging = true; this.downAt = { x: ev.clientX, y: ev.clientY };
    this.dragFree = cardView(inst).target !== 'enemy';
    this.ptr = { x: ev.clientX, y: ev.clientY };
    this.layout();
  }

  pointerMove(e) {
    this.ptr = { x: e.clientX, y: e.clientY };
    if (this.sel == null) return;
    const inst = this.cards.get(this.sel)?.inst;
    if (!inst) return;
    const targeted = cardView(inst).target === 'enemy';
    let t = targeted ? this.foeAt(e.clientX, e.clientY) : null;
    if (targeted && t == null && this.combat.living().length === 1 && e.clientY < this.handZone()) t = this.combat.living()[0].who;
    if (t !== this.targetFoe) { this.targetFoe = t; this.syncHandText(); }
    if (this.dragFree) this.layout();
  }

  tryPlayAtPointer() {
    const inst = this.cards.get(this.sel)?.inst;
    if (!inst) return false;
    const targeted = cardView(inst).target === 'enemy';
    if (targeted ? this.targetFoe == null : this.ptr.y >= this.handZone()) return false;
    this.playCard(this.sel, targeted ? this.targetFoe : 0);
    return true;
  }

  pointerUp(e) {
    if (!this.dragging) return;
    this.dragging = false;
    this.pointerMove(e);
    const moved = Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y) > 14;
    if (this.tryPlayAtPointer()) return;
    if (moved) this.deselect(); else { this.dragFree = false; this.layout(); } // a click keeps the card selected
  }

  pointerDown(e) { // a click that is not on a card
    if (this.sel == null || this.dragging || e.target.closest('#modal')) return;
    this.pointerMove(e);
    if (!this.tryPlayAtPointer()) this.deselect();
  }

  deselect() { this.sel = null; this.targetFoe = null; this.dragFree = false; this.dragging = false; this.layout(); this.syncHandText(); }

  // The sentries stand in a row in front of the hero and the Wisp hangs at the hero's shoulder.
  syncAllies() {
    const c = this.combat, key = c.sentries.map((s) => s.key).join() + '|' + (c.wisp && c.wisp.hp > 0 ? 1 : 0);
    if (key === this.alliesKey) return;
    this.alliesKey = key;
    for (const m of this.allies || []) this.scene.remove(m);
    this.allies = c.sentries.map((s, i) => { const elx = SENTRIES[s.key][2], m = model('sentry', elx ? hex(ELEMENTS[elx].color) : 0xe9e2cc); m.scale.setScalar(1.25); m.position.set(-2.5 + i * 0.95, 0.05, 1.9 - (i % 2) * 0.5); this.scene.add(m); return m; });
    if (c.wisp && c.wisp.hp > 0) { const m = model('wisp'); m.scale.setScalar(1.3); m.position.set(-3.1, 2.1, 0.2); m.userData.wisp = true; this.scene.add(m); this.allies.push(m); }
  }

  // Auto: the built-in player (rankMoves in combat.js, the one the simulations use) plays for you, one
  // card at a time so you can watch, until you switch it off or the battle ends.
  setAuto(on) { this.auto = on; this.onAuto?.(on); const b = this.root.querySelector('#autoplay'); b.classList.toggle('on', on); b.textContent = on ? 'Auto: on' : 'Auto'; }
  // Speed: 1x, 2x, 4x, 8x, remembered. It only changes how long the animations take, never what happens.
  setSpeed(step = 1) {
    const all = [1, 2, 4, 8]; let now = 1; try { now = +localStorage.getItem('lanternmarch-speed') || 1; } catch { /* play on */ }
    if (gfx.speed > 8) { this.root.querySelector('#speed').classList.add('hidden'); return; } // a test is driving: leave its speed alone
    now = all[(Math.max(0, all.indexOf(now)) + step) % all.length]; gfx.speed = now;
    try { localStorage.setItem('lanternmarch-speed', now); } catch { /* play on */ }
    this.root.querySelector('#speed').textContent = `Speed ${now}x`;
  }
  autoStep() {
    if (!this.auto || this.busy || this.combat.over || this.root.querySelector('.chooser')) return;
    const k = botPotion(this.combat);
    if (k >= 0) { this.play(this.combat.usePotion(k)); return; }
    const m = rankMoves(this.combat)[0];
    if (m) this.playCard(this.combat.hand[m.i].uid, m.target, m.choice); else this.endTurn();
  }

  key(e) {
    if ((e.key === 'a' || e.key === 'A') && !document.querySelector('#modal')) { this.setAuto(!this.auto); return; }
    if ((e.key === 'f' || e.key === 'F') && !document.querySelector('#modal')) { this.setSpeed(); return; }
    if (this.busy || document.querySelector('#modal')) return;
    if (e.key === 'Escape') this.deselect();
    else if (e.key === ' ' || e.key === 'e' || e.key === 'E') { e.preventDefault(); this.endTurn(); } // Space ends the turn here, as it ends the day on the map
    else if (/^[0-9]$/.test(e.key)) {
      const uid = this.hand[(+e.key + 9) % 10];
      if (uid == null) return;
      const inst = this.cards.get(uid).inst, v = cardView(inst);
      if (!this.combat.canPlay(inst)) return;
      if (this.sel === uid || v.target !== 'enemy' || this.combat.living().length === 1) this.playCard(uid, this.combat.living()[0].who);
      else { this.sel = uid; this.dragFree = false; this.layout(); }
    }
  }

  // Play a card. A "Choose one" card first asks which: its options appear over the field.
  playCard(uid, target, choice) {
    const i = this.combat.hand.findIndex((c) => c.uid === uid);
    if (i < 0 || this.busy) return;
    const v = cardView(this.combat.hand[i]);
    this.sel = null; this.targetFoe = null; this.dragFree = false; this.dragging = false;
    if (v.choose && choice === undefined) {
      this.root.querySelector('.chooser')?.remove();
      const box = el('div', 'chooser panel', `<h4>${v.name}</h4>`), calc = this.calc();
      v.choose.forEach(([label, fx], k) => { const b = el('button', 'opt', `<span class="tx"><b>${label}</b><small>${cardText({ ...v, fx, choose: null, exhaust: false }, calc)}</small></span>`); b.onclick = (ev) => { ev.stopPropagation(); box.remove(); this.playCard(uid, target, k); }; box.appendChild(b); });
      const no = el('button', 'opt stone', '<span class="tx"><b>Not now</b></span>'); no.onclick = (ev) => { ev.stopPropagation(); box.remove(); this.layout(); }; box.appendChild(no);
      box.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      this.root.appendChild(box); this.layout();
      return;
    }
    this.play(this.combat.playCard(i, target, choice || 0));
  }

  endTurn() {
    if (this.busy || this.combat.over) return;
    this.deselect(); sfx.click();
    this.play(this.combat.endTurn());
  }

  // --- event playback ------------------------------------------------------------------------------
  wait(ms) { return new Promise((res) => this.waits.push({ t: ms / 1000 / gfx.speed, res })); }

  async play(events) {
    this.busy = true; this.refresh();
    for (const e of events) { if (this.dead) return; await this.show(e); }
    if (this.dead) return;
    // settle on the truth
    const c = this.combat;
    this.disp.player = this.snap(c.player); this.disp.foes = c.foes.map((f) => this.snap(f));
    this.energyShown = c.energy;
    for (const uid of [...this.hand]) if (!c.hand.some((h) => h.uid === uid)) this.removeCard(uid);
    for (const h of c.hand) if (!this.cards.has(h.uid)) this.addCard(h.uid);
    this.busy = false; this.refresh(); this.layout();
    if (c.over) {
      this.busy = true; this.refresh();
      await this.wait(c.over === 'win' ? 700 : 1300);
      if (!this.dead) this.onEnd(c.over, { hp: c.player.hp, turns: c.turn, gold: c.bounty, combat: c });
    }
  }

  async show(e) {
    const U = (who) => this.units[who], D = (who) => this.dispOf(who);
    const at = (who, up = 0.6) => this.screen(this.unitPos(U(who), up));
    switch (e.t) {
      case 'turn': this.energyShown = e.energy;
        if (e.n > 1) { this.disp.player.block = this.combat.player.pw.stalwart ? this.disp.player.block : 0; banner('Your turn'); sfx.turn(); }
        this.refresh(); await this.wait(e.n > 1 ? 380 : 500); break;
      case 'draw': this.addCard(e.uid); sfx.draw(); this.refresh(); await this.wait(70); break;
      case 'shuffle': await this.wait(120); break;
      case 'play': {
        const v = cardView(this.cards.get(e.uid)?.inst || { id: e.id });
        this.energyShown -= e.cost ?? Math.max(0, v.cost); this.removeCard(e.uid, 'play'); sfx.card();
        if (e.type !== 'attack') { U('player').hop = 1; this.sparks.burst(this.unitPos(U('player'), 0.6), 14, { color: e.type === 'power' ? 0xc08aff : 0x7fc4ff, speed: 1.6, up: 3, gravity: 2, life: 0.7 }); if (e.type === 'power') sfx.buff(); }
        this.refresh(); await this.wait(140); break;
      }
      case 'swing': U(e.src).lunge = 1; await this.wait(130); break;
      case 'dmg': {
        const u = U(e.who), d = D(e.who), p = at(e.who, 0.7), pos = this.unitPos(u, 0.6);
        d.hp = e.hp; d.block = e.block;
        if (e.soaked) { floatText(e.n ? `${e.soaked}` : 'Blocked', p.x - 30, p.y - 10, '#9ad0ff', true); this.sparks.burst(pos, 8, { color: 0x7fc4ff, speed: 3 }); if (!e.n) sfx.block(); }
        if (e.n) {
          const burn = e.kind === 'burn' || e.kind === 'blast' || e.kind === 'fire', tint = ELEMENTS[e.kind]?.color || (e.kind === 'steam' ? '#e0e4f0' : e.kind === 'poison' ? '#9be07a' : null);
          floatText(`${e.n}`, p.x + (Math.random() - 0.5) * 30, p.y, burn ? '#ffb040' : tint || (e.who === 'player' ? '#ff5a4a' : '#fff'));
          u.shake = 1; u.flash = 0.1;
          this.sparks.burst(pos, Math.min(40, 8 + e.n * 2), { color: burn ? 0xff8a2a : tint ? hex(tint) : e.who === 'player' ? 0xff4a3a : 0xffd9a0, speed: 4.5, up: 3 });
          this.flashLight.position.copy(pos).z += 1.5; this.flashLight.color.setHex(burn ? 0xff8a2a : tint ? hex(tint) : 0xfff0d0); this.flashLight.intensity = 30;
          if (e.who === 'player') { gfx.flash = 0.28; this.shake = 0.3; sfx.hurt(); } else { this.shake = Math.min(0.25, 0.05 + e.n * 0.012); if (burn) sfx.burn(); else sfx.hit(); }
        }
        this.refresh(); await this.wait(e.kind === 'burn' ? 260 : 170); break;
      }
      case 'block': { const d = D(e.who), p = at(e.who, 0.5); d.block = e.now; floatText(`+${e.n}`, p.x - 40, p.y, '#9ad0ff', true); this.sparks.burst(this.unitPos(U(e.who), 0.5), 10, { color: 0x7fc4ff, speed: 1.5, up: 2.5, gravity: 3 }); sfx.block(); this.refresh(); await this.wait(110); break; }
      case 'status': {
        const d = D(e.who); d.st[e.key] = e.now;
        if (e.n > 0) { const p = at(e.who, 1.0), [, col] = ST_ICON[e.key]; floatText(e.key === 'frozen' ? 'Frozen' : e.key === 'stun' ? 'Stunned' : `+${e.n} ${STATUS[e.key][0]}`, p.x, p.y - 20, col, true); (e.key === 'str' ? sfx.buff : e.key === 'burn' ? sfx.burn : e.key === 'wet' ? sfx.splash : sfx.debuff)(); if (e.key === 'burn') this.sparks.burst(this.unitPos(U(e.who), 0.3), 10, { color: 0xff8a2a, speed: 1, up: 3.5, gravity: 1, life: 0.8 }); }
        this.refresh(); if (e.n > 0) await this.wait(90); break;
      }
      case 'react': {
        const [label, col, sparks, sound] = REACT[e.kind] || [e.kind, '#fff', 10, 'buff'], u = U(e.who), p = at(e.who, 1.05), pos = this.unitPos(u, 0.5), big = e.kind === 'explode';
        floatText(label, p.x, p.y - 44, col);
        if (sparks) this.sparks.burst(pos, sparks, { color: hex(col), speed: big ? 7 : 4, up: big ? 5 : e.kind === 'steam' || e.kind === 'scald' ? 4 : 3, gravity: e.kind === 'steam' || e.kind === 'scald' ? -1 : 8, life: big ? 0.9 : 0.7, size: big ? 0.16 : 0.1, spread: u.height * 0.5 });
        this.flashLight.position.copy(pos).z += 1.5; this.flashLight.color.setHex(hex(col)); this.flashLight.intensity = big ? 70 : 30;
        if (big) this.shake = 0.5; else if (e.kind === 'shatter' || e.kind === 'conduct') this.shake = 0.25;
        (sfx[sound] || sfx.buff)(); await this.wait(big ? 300 : 220); break;
      }
      case 'heal': { const d = D(e.who), p = at(e.who, 0.7); d.hp = e.hp; floatText(`+${e.n}`, p.x, p.y, '#7de08a'); this.sparks.burst(this.unitPos(U(e.who), 0.4), 12, { color: 0x7de08a, speed: 1, up: 3, gravity: 1, life: 0.9 }); sfx.heal(); this.refresh(); await this.wait(160); break; }
      case 'corpse': { // a card spent the bones a foe left behind
        const u = U(e.who), pos = u.home.clone(); pos.y += 0.3;
        if (u.bones) { this.scene.remove(u.bones); u.bones = null; }
        const p = this.screen(pos); floatText('Spent', p.x, p.y - 30, '#e9e2cc', true);
        this.sparks.burst(pos, 46, { color: 0xe9e2cc, speed: 6, up: 5, life: 0.8, size: 0.12 }); this.flashLight.position.copy(pos).z += 1.5; this.flashLight.color.setHex(0xfff0d0); this.flashLight.intensity = 40;
        this.shake = 0.3; sfx.boom(); await this.wait(240); break;
      }
      case 'echo': { const p = at('player', 1.2); floatText('Again', p.x, p.y - 30, '#4aa8ff', true); U('player').hop = 1; sfx.splash(); await this.wait(160); break; }
      case 'die': { const u = U(e.who); D(e.who).alive = false; u.dying = 0.001;
        if (e.who !== 'player' && !u.bones) { u.bones = model('i:bones'); u.bones.scale.setScalar(Math.min(1.5, u.scale * 0.8)); u.bones.position.copy(u.home); u.bones.rotation.y = -0.5; this.scene.add(u.bones); } u.flash = 0.15; this.sparks.burst(this.unitPos(u, 0.5), 60, { color: 0xd8d0ff, speed: 5, up: 4, life: 0.9, size: 0.13, spread: u.height * 0.6 }); sfx.die(); this.refresh(); await this.wait(380); break; }
      case 'foeMove': { const p = at(e.who, 1.15); floatText(e.name, p.x, p.y - 34, '#ffd9a0', true); if (!e.atk) U(e.who).hop = 1; await this.wait(260); break; }
      case 'enrage': { const p = at(e.who, 1.2); banner('Enraged!', '#c08aff'); floatText('ENRAGED', p.x, p.y, '#c08aff'); this.sparks.burst(this.unitPos(U(e.who), 0.6), 50, { color: 0xb264ff, speed: 4, up: 5 }); await this.wait(600); break; }
      case 'energy': this.energyShown += e.n; this.refresh(); break;
      case 'power': this.disp.player.pw[e.key] = e.now; this.refresh(); break;
      case 'exhaust': if (this.cards.has(e.uid)) this.removeCard(e.uid, 'exhaust'); break;
      case 'junk': { const p = at('player', 1.1); floatText('Soot!', p.x, p.y, '#b4bad2', true); break; }
      case 'discardHand': for (const uid of [...this.hand]) if (!(e.keep || []).includes(uid)) this.removeCard(uid); await this.wait(200); break;
      case 'toss': if (this.cards.has(e.uid)) { this.removeCard(e.uid); sfx.draw(); await this.wait(90); } break;
      case 'empower': { const u = U('player'); u.hop = 1; this.sparks.burst(this.unitPos(u, 0.7), 26, { color: 0xc9a0ff, speed: 2.4, up: 3.4, gravity: 2 }); sfx.zap(); this.refresh(); await this.wait(160); break; }
      case 'delayed': { const p = at('player', 1.2); floatText('It falls next turn', p.x, p.y - 30, '#ffb040', true); sfx.buff(); break; }
      case 'land': if (e.id === 'meteor') { banner('Meteor', '#ffb040'); sfx.boom(); this.shake = 0.5; await this.wait(260); } else { const p = at('player', 1.2); floatText(CARDS[e.id].name, p.x, p.y - 30, '#9ad0ff', true); sfx.buff(); await this.wait(160); } break;
      case 'potion': { const p = at('player', 1.25), P = POTIONS[e.key]; floatText(P.name, p.x, p.y - 36, '#' + P.color.toString(16).padStart(6, '0'), true); U('player').hop = 1; this.sparks.burst(this.unitPos(U('player'), 0.7), 26, { color: P.color, speed: 2.6, up: 3.6, gravity: 2 }); sfx.heal(); this.refresh(); await this.wait(240); break; }
      case 'brew': { const p = at('player', 1.25); floatText(`Brewed: ${POTIONS[e.key].name}`, p.x, p.y - 36, '#7de08a', true); sfx.buff(); this.refresh(); await this.wait(160); break; }
      case 'sentry': { const p = at('player', 1.25); floatText(e.gone ? `${SENTRIES[e.key][0]} falls apart` : SENTRIES[e.key][0], p.x + 60, p.y + 40, e.gone ? '#9a93a8' : '#ffe08a', true); if (!e.gone) sfx.buff(); this.refresh(); await this.wait(140); break; }
      case 'fire': { sfx.zap(); await this.wait(90); break; }
      case 'wisp': { const p = at('player', 1.3); floatText(`Wisp ${e.n > 0 ? '+' : ''}${e.n}`, p.x - 50, p.y - 30, '#ffd060', true); if (e.n < 0) sfx.block(); else sfx.buff(); this.refresh(); await this.wait(120); break; }
      case 'forge': { const p = at('player', 1.25); floatText(`Forged: ${e.now}`, p.x, p.y - 36, '#d0d8e8', true); sfx.block(); this.syncHandText(); await this.wait(140); break; }
      case 'copy': { const p = at('player', 1.2); floatText('Copied', p.x, p.y - 30, '#dff4ff', true); sfx.draw(); break; }
      case 'bounty': { const p = at(e.who, 0.9); floatText(`+${e.n} gold`, p.x, p.y - 20, '#f2c14a'); sfx.coin(); break; }
      case 'win': sfx.win(); banner('Victory', '#7de08a'); break;
      case 'lose': sfx.lose(); this.units.player.dying = 0.001; banner('You fall', '#ff5a4a'); break;
      default: break;
    }
  }

  // --- per frame -----------------------------------------------------------------------------------
  update(dt) {
    const t = this.time += dt;
    for (const w of this.waits) w.t -= dt;
    const done = this.waits.filter((w) => w.t <= 0); this.waits = this.waits.filter((w) => w.t > 0);
    for (const w of done) w.res();
    this.shake = Math.max(0, this.shake - dt * 1.4);
    gfx.flash = Math.max(0, gfx.flash - dt * 1.2);
    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 160);
    this.placeCamera();
    this.autoStep();
    this.motes.update(dt, t, this.focus, this.weather);
    for (const m of this.allies || []) if (m.userData.wisp) { m.position.y = 2.1 + Math.sin(t * 2.4) * 0.14; m.rotation.y = t * 1.3; }

    for (const k in this.units) {
      const u = this.units[k];
      if (u.gone) continue;
      u.lunge = Math.max(0, u.lunge - dt * 3.6); u.hop = Math.max(0, u.hop - dt * 3); u.shake = Math.max(0, u.shake - dt * 4.5);
      const l = Math.sin(Math.min(1, u.lunge * 1.4) * Math.PI), idle = Math.sin(t * 2.6 + u.ph);
      const fl = u.float ? 0.45 + Math.sin(t * 2.2 + u.ph) * 0.14 : 0;
      u.g.position.set(u.home.x + u.dir * l * 1.5 + (Math.random() - 0.5) * u.shake * 0.24 - u.dir * u.shake * 0.2, u.home.y + fl + Math.sin(u.hop * Math.PI) * 0.4 + l * 0.15, u.home.z);
      let sy = 1 + idle * 0.022, sx = 1 - idle * 0.012;
      if (u.dying) { u.dying += dt * 2.6; sy *= Math.max(0.01, 1 - u.dying); sx *= 1 + u.dying * 0.3; if (u.dying >= 1) { u.g.visible = false; u.gone = true; } }
      u.g.scale.set(u.scale * sx, u.scale * sy, u.scale * sx);
      u.g.rotation.z = -u.dir * l * 0.12;
      if (u.g.userData.lit) {
        u.g.userData.lit.material = u.flash > 0 ? whiteMat : u.lit || (u.lit = u.g.userData.lit.material);
        u.flash -= dt;
      }
      // overlays follow the unit's home, not its wobble
      const feet = this.screen(u.home), head = this.screen(this.unitPos(u, 1));
      u.el.style.left = feet.x + 'px'; u.el.style.top = feet.y + 16 + 'px';
      if (u.intent) { u.intent.style.left = head.x + 'px'; u.intent.style.top = head.y - 22 + 'px'; }
    }
    const hp = this.units.player.g.position;
    this.lantern.position.set(hp.x + 0.7, hp.y + 2.0, hp.z + 0.6);
    this.lantern.intensity = 8 + Math.sin(t * 11) * 0.7 + Math.sin(t * 27) * 0.4;
    this.fires.forEach((l, i) => { l.intensity = 14 * (0.85 + Math.sin(t * 9 + i * 4) * 0.08 + Math.sin(t * 21 + i) * 0.06); if (Math.random() < dt * 5) this.sparks.burst(l.position, 1, { color: this.fireColor, speed: 0.4, up: 1.6, gravity: -0.6, life: 1.6, size: 0.07, glow: 4 }); });
    this.sparks.update(dt);

    // target ring and aiming arrow
    const fx = $('#fx'), ctx = fx.getContext('2d');
    if (fx.width !== innerWidth || fx.height !== innerHeight) { fx.width = innerWidth; fx.height = innerHeight; }
    ctx.clearRect(0, 0, fx.width, fx.height);
    const selEl = this.sel != null ? this.cards.get(this.sel) : null;
    const tf = this.targetFoe != null && selEl ? this.units[this.targetFoe] : null;
    this.ring.classList.toggle('hidden', !tf);
    if (tf) {
      const a = this.screen(this.unitPos(tf, 0)), b = this.screen(this.unitPos(tf, 1)), half = Math.max(54, (a.y - b.y) * 0.45);
      Object.assign(this.ring.style, { left: a.x - half + 'px', top: b.y - 16 + 'px', width: half * 2 + 'px', height: a.y - b.y + 30 + 'px' });
    }
    if (selEl && !this.dragFree && cardView(selEl.inst).target === 'enemy') {
      const r = selEl.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + 10;
      let x1 = this.ptr.x, y1 = this.ptr.y;
      if (tf) { const p = this.screen(this.unitPos(tf, 0.55)); x1 = p.x; y1 = p.y; }
      const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 150, n = 16;
      for (let i = 1; i <= n; i++) {
        const k = i / n, x = (1 - k) * (1 - k) * x0 + 2 * (1 - k) * k * cx + k * k * x1, y = (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * cy + k * k * y1;
        if (i === n) { // stepped arrowhead pointing where the curve is heading
          const ang = Math.atan2(y1 - cy, x1 - cx), step = 6;
          ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(Math.round(ang / (Math.PI / 4)) * (Math.PI / 4));
          for (const [col, pad] of [['#0b0a12', 3], [tf ? '#ff5a3a' : '#f2c14a', 0]]) { ctx.fillStyle = col; for (let j = 0; j < 5; j++) ctx.fillRect(-j * step - pad + 12, -(j + 1) * step - pad, step + pad * 2, (j + 1) * step * 2 + pad * 2); }
          ctx.restore(); break;
        }
        const s = Math.round((8 + k * 10) / 2) * 2, wob = Math.sin(t * 9 - i * 0.7) * 2;
        ctx.fillStyle = '#0b0a12'; ctx.fillRect(Math.round(x - s / 2) - 3, Math.round(y - s / 2 + wob) - 3, s + 6, s + 6);
        ctx.fillStyle = tf ? (i % 2 ? '#ff5a3a' : '#ffb040') : (i % 2 ? '#f2c14a' : '#fff3cf'); ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2 + wob), s, s);
      }
    }
  }

  render() {
    shared.uFog.value = noFog; shared.uFogRect.value.set(0, 0, 1, 1);
    renderScene(this.scene, this.cam, { focus: this.focus, blur: 1.25, range: 0.03, exposure: 1.05 });
  }
}
