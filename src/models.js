// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Copied from Lanternmarch (https://github.com/bboxy450/lanternmarch), the game this one shares an engine with.
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.

// Every model in the game is a handful of coloured boxes written out below. No asset files.
// Units are voxels: 16 to a map tile. Models face +z. `glow` boxes are unlit and feed the bloom.

import { THREE, litMaterial, glowMaterial } from './gfx.js';

let LIT = null, GLOW = null;
export const mats = () => { LIT ||= litMaterial({ grain: 16, amount: 0.16 }); GLOW ||= glowMaterial(); return { LIT, GLOW }; };

const FACES = [ // normal, then four corners (unit cube, counter-clockwise)
  [[1, 0, 0], [1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
  [[-1, 0, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
  [[0, -1, 0], [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  [[0, 0, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
  [[0, 0, -1], [1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
];
const SHADE = [0.92, 0.86, 1.1, 0.6, 1.0, 0.8];
const col = new THREE.Color();

export class Vox {
  constructor() { this.p = []; this.n = []; this.c = []; this.gp = []; this.gc = []; this.k = 0; }

  // A box centred on x,z with its bottom at y.
  b(x, y, z, w, h, d, hex, glow = 0) {
    col.set(hex);
    const jit = 1 + ((Math.sin(++this.k * 127.1) * 43758.5453) % 1) * 0.07;
    const x0 = x - w / 2, z0 = z - d / 2;
    for (let f = 0; f < 6; f++) {
      const [nrm, a, b, c, e] = FACES[f];
      for (const v of [a, b, c, a, c, e]) {
        const px = x0 + v[0] * w, py = y + v[1] * h, pz = z0 + v[2] * d;
        if (glow) { this.gp.push(px, py, pz); this.gc.push(col.r * glow, col.g * glow, col.b * glow); }
        else { this.p.push(px, py, pz); this.n.push(nrm[0], nrm[1], nrm[2]); const s = SHADE[f] * jit; this.c.push(col.r * s, col.g * s, col.b * s); }
      }
    }
    return this;
  }

  // The same box mirrored across x.
  sym(x, y, z, w, h, d, hex, glow = 0) { return this.b(x, y, z, w, h, d, hex, glow).b(-x, y, z, w, h, d, hex, glow); }

  // Merge another model in, moved, scaled and turned about y.
  put(o, { x = 0, y = 0, z = 0, s = 1, ry = 0 } = {}) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const mv = (src, dst) => { for (let i = 0; i < src.length; i += 3) dst.push(x + (src[i] * cs + src[i + 2] * sn) * s, y + src[i + 1] * s, z + (-src[i] * sn + src[i + 2] * cs) * s); };
    mv(o.p, this.p); mv(o.gp, this.gp);
    for (let i = 0; i < o.n.length; i += 3) this.n.push(o.n[i] * cs + o.n[i + 2] * sn, o.n[i + 1], -o.n[i] * sn + o.n[i + 2] * cs);
    for (const v of o.c) this.c.push(v);
    for (const v of o.gc) this.gc.push(v);
    return this;
  }

  build(scale = 1 / 16) {
    const { LIT, GLOW } = mats(), g = new THREE.Group();
    const geo = (p, c, n) => {
      const q = new THREE.BufferGeometry(), pos = new Float32Array(p.length);
      for (let i = 0; i < p.length; i++) pos[i] = p[i] * scale;
      q.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c), 3));
      if (n) q.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3));
      return q;
    };
    if (this.p.length) { const m = new THREE.Mesh(geo(this.p, this.c, this.n), LIT); m.castShadow = m.receiveShadow = true; g.add(m); g.userData.lit = m; }
    if (this.gp.length) { const m = new THREE.Mesh(geo(this.gp, this.gc), GLOW); g.add(m); g.userData.glow = m; }
    return g;
  }
}

// --- palette -----------------------------------------------------------------------------------
const P = {
  skin: 0xe2b48c, boot: 0x3b2a22, tunic: 0x2f6aa8, tunicD: 0x234f80, cloak: 0x1d3f6b, hood: 0x285a92, belt: 0x6b4428,
  wood: 0x7a5232, woodD: 0x4f3421, woodL: 0x9c7046, iron: 0x4a4e5c, steel: 0x9aa3b5, steelD: 0x6c7488, gold: 0xf2c14a, goldD: 0xb8862b,
  stone: 0x8b8a96, stoneD: 0x5f5e6c, stoneL: 0xa9a8b2, roof: 0x2f5fa3, roofD: 0x234576, roofR: 0x9c3b32,
  bone: 0xe9e2cc, boneD: 0xb9b097, dark: 0x16141c, flame: 0xff8a2a, flameY: 0xffd060, warm: 0xffb45a,
  obs: 0x2c2638, obsL: 0x41385a, purple: 0xb264ff, cyan: 0x5fe6ff, green: 0x7dff9a, red: 0xff4a3a,
  leaf1: 0x2f6b3a, leaf2: 0x3d8046, leaf3: 0x4b8f3f, leaf4: 0x66a34a, leafA: 0xc7702c, bark: 0x4a3324,
  rock: 0x6d6a78, rockD: 0x545260, snow: 0xe8eef8, canvas: 0xd8c7a0, cream: 0xe8dcc0, blue: 0x3a7be0,
};

const M = {};
const def = (name, fn) => { M[name] = fn; };
const cache = new Map();
// The raw boxes of a model (cached), for merging; or a fresh THREE.Group via model().
export function vox(name, arg) {
  const key = name + ':' + (arg ?? '');
  if (!cache.has(key)) { const v = new Vox(); if (!M[name]) throw new Error('no model ' + name); M[name](v, arg); cache.set(key, v); }
  return cache.get(key);
}
export const model = (name, arg, scale = 1 / 16) => vox(name, arg).build(scale);
export const hasModel = (name) => !!M[name];

// --- the hero ----------------------------------------------------------------------------------
// Three heroes share one body; colours, headgear and what they carry differ.
const HERO_LOOK = {
  ember: { tunic: P.tunic, dark: P.tunicD, cloak: P.cloak, hood: P.hood, light: P.flameY, flag: P.blue },
  tide: { tunic: 0x1f8f8a, dark: 0x176b68, cloak: 0x145a66, hood: 0x23a09a, light: 0x7fe8ff, flag: 0x23a09a },
  dusk: { tunic: 0x3a3048, dark: 0x26203a, cloak: 0x1a1626, hood: 0x2f2840, light: 0xc9ffb0, flag: 0x6a5a9a },
  rime: { tunic: 0xb8c8dc, dark: 0x8498b4, cloak: 0x35558a, hood: 0xdde8f4, light: 0xbff2ff, flag: 0xdde8f4 },
  // the heralds of the Gloom wear the same gear, turned dark
  ash: { gear: 'ember', tunic: 0x5a1f1a, dark: 0x3a1512, cloak: 0x1c1418, hood: 0x2a1c20, light: 0xff5a2a, flag: 0x8a2a20, skin: 0x9aa0a8, horse: 0x2a2630 },
  gale: { gear: 'tide', tunic: 0x3a2a5a, dark: 0x281c40, cloak: 0x161224, hood: 0x44306a, light: 0xc9a0ff, flag: 0x6a4a9a, skin: 0x9aa0a8, horse: 0x2a2630 },
  hoar: { gear: 'rime', tunic: 0x4a5a6a, dark: 0x34404e, cloak: 0x141c28, hood: 0x6a7c90, light: 0x9fe8ff, flag: 0x5a7088, skin: 0x9aa0a8, horse: 0x2a2630 },
};
def('hero', (v, kind = 'ember') => {
  const c = HERO_LOOK[kind] || HERO_LOOK.ember, skin = c.skin || P.skin;
  kind = c.gear || kind;
  v.sym(1.6, 0, 0, 2.2, 3, 3, P.boot).b(0, 3, 0, 6, 5, 4, c.tunic).b(0, 3, 0, 6.4, 1.2, 4.4, P.belt).b(0, 4, 2.1, 1.4, 1.4, 0.4, P.gold);
  v.b(0, 1.5, -2.5, 7, 8, 1, c.cloak).sym(4, 4, 0, 2, 4, 2.4, c.dark).sym(4, 3, 0, 2, 1, 2, skin);
  v.b(0, 8, 0, 6, 5, 5, skin);
  if (c.skin) v.sym(1.4, 10, 2.5, 1, 1.2, 0.3, c.light, 5); else v.sym(1.4, 10, 2.5, 1, 1.2, 0.3, P.dark).b(0, 9.4, 2.5, 6, 0.8, 0.3, 0xc8946c);
  if (kind === 'tide') { // wide hat, orb staff, a book
    v.b(0, 12.6, 0, 10, 1, 10, c.dark).b(0, 13.6, 0, 6, 2.4, 6, c.hood).b(0, 16, -0.4, 3.6, 2.2, 3.6, c.hood).b(0, 18.2, -1, 1.8, 1.8, 1.8, c.dark);
    v.b(-5.4, 0, 0.6, 1, 17, 1, P.woodD).b(-5.4, 17, 0.6, 3, 3, 3, c.light, 5).b(-5.4, 16.2, 0.6, 3.6, 0.8, 3.6, P.iron).b(5.2, 3.6, 1.8, 1.4, 3.4, 2.6, 0x7a4a9a).b(5.9, 4.4, 1.8, 0.3, 1.8, 1.6, P.gold);
  } else if (kind === 'dusk') { // deep hood, a scarf over the mouth, a blade in each hand and knives on the belt
    v.b(0, 12, -0.3, 7.4, 2.6, 6.8, c.hood).b(0, 8, -2.7, 7.4, 5.4, 1.2, c.hood).sym(3.3, 8.6, -0.6, 1, 4.8, 5.2, c.hood).b(0, 14.4, -1.4, 3, 1.6, 3, c.hood).b(0, 8, 2.55, 6.2, 1.8, 0.5, c.dark);
    v.sym(5.2, 2.2, 2.6, 0.9, 1, 5.6, P.steel).sym(5.2, 2, 0.4, 1.6, 1.6, 0.8, P.gold).sym(5.2, 2.4, 5.6, 0.7, 0.7, 1, c.light, 3);
    for (const x of [-2, 0, 2]) v.b(x, 3.2, 2.3, 0.8, 2.4, 0.4, P.steel);
  } else if (kind === 'rime') { // crested helm, tower shield, ice spear
    v.b(0, 12, 0, 7, 2.6, 6.6, c.hood).b(0, 8, -2.7, 7, 5, 1.2, c.hood).sym(3.2, 8.6, -0.6, 1, 4.6, 5, c.hood).b(0, 14.6, -0.6, 1.4, 2.6, 5, c.cloak).sym(4.2, 8, 0, 3, 2, 3.4, c.hood);
    v.b(-5.4, 0, 0.6, 1, 19, 1, P.woodD).b(-5.4, 19, 0.6, 1.6, 4, 1.6, c.light, 4).b(5.8, 1, 0.8, 1.2, 10, 7, 0x8fb0d4).b(6.5, 5, 0.8, 0.4, 3, 2, c.light, 3).b(5.8, 0.4, 0.8, 1.4, 0.8, 7.4, P.steel).b(5.8, 11, 0.8, 1.4, 0.8, 7.4, P.steel);
  } else { // hood, lantern on a staff, small shield
    v.b(0, 12, -0.3, 7, 2.4, 6.4, c.hood).b(0, 8, -2.7, 7, 5, 1.2, c.hood).sym(3.2, 8.6, -0.6, 1, 4.6, 5, c.hood).b(0, 13.6, 0.6, 2, 1.4, 2, c.hood);
    v.b(-5.4, 0, 0.6, 1, 20, 1, P.wood).b(-5.4, 20, 0.6, 3.2, 0.7, 3.2, P.iron).b(-5.4, 16.3, 0.6, 3.2, 0.7, 3.2, P.iron).b(-5.4, 17, 0.6, 2, 3, 2, c.light, 5);
    v.b(5.3, 3, 0.6, 1, 6, 5, P.steelD).b(5.9, 5, 0.6, 0.5, 2, 2, P.gold);
  }
});

def('rider', (v, kind = 'ember') => {
  const c = HERO_LOOK[kind] || HERO_LOOK.ember, h = c.horse || 0xddd8cc, hd = c.horse ? 0x18161c : 0xa8a294;
  kind = c.gear || kind;
  v.b(0, 5, 0, 5, 5, 11, h).b(0, 8.5, 5, 3, 5.5, 3, h).b(0, 12, 7, 3, 3, 5, h).b(0, 12, 9.6, 2.4, 1.6, 0.6, hd).sym(1, 15, 5.4, 0.8, 1.6, 0.8, hd);
  for (const x of [-1.7, 1.7]) for (const z of [-4, 4]) v.b(x, 0, z, 1.6, 5, 1.6, hd);
  v.b(0, 9.5, 3.4, 1.2, 5, 1.2, P.dark).b(0, 4, -6.2, 1.4, 6, 1.4, P.dark).b(0, 10, 0, 5.6, 1, 5, P.roofR);
  v.b(0, 11, 0, 5, 5, 4, c.tunic).sym(3.2, 12, 0.5, 1.6, 3.6, 2, c.dark).sym(2.8, 7, 0.5, 1.4, 4, 2, P.boot);
  v.b(0, 16, 0, 5, 4, 5, c.skin || P.skin).b(0, 19.2, -0.3, kind === 'tide' ? 8 : 6, kind === 'tide' ? 1.2 : 2.2, kind === 'tide' ? 8 : 6, c.hood).b(0, 16, -2.6, 6, 4, 1, c.hood).b(0, 9, -2.6, 6, 7, 1, c.cloak).sym(1.2, 17.6, 2.5, 0.9, 1, 0.3, P.dark);
  if (kind === 'tide') v.b(0, 20.4, -0.3, 4, 2.6, 4, c.hood);
  v.b(3.8, 11, 1.4, 1, 13, 1, P.wood).b(3.8, 24, 1.4, 3, 0.6, 3, P.iron).b(3.8, 20.6, 1.4, 3, 0.6, 3, P.iron).b(3.8, 21.2, 1.4, 1.8, 2.8, 1.8, c.light, 6);
  v.b(-3.6, 11, -1, 0.9, 16, 0.9, P.wood).b(-3.6, 21, -3.8, 0.6, 5, 5, c.flag).b(-3.6, 23, -6.6, 0.6, 3, 1.4, c.flag);
});

// --- foes --------------------------------------------------------------------------------------
def('slime', (v) => {
  const g = 0x58c46a, gl = 0x8fe08a, gd = 0x3a9a55;
  v.b(0, 0, 0, 12, 4, 11, gd).b(0, 4, 0, 10.5, 3, 9.5, g).b(0, 7, 0, 7.5, 2, 7, gl).b(-2.4, 8.4, 1.5, 2, 1, 2, 0xd8ffd0);
  v.sym(2.2, 3.8, 4.9, 1.6, 2.2, 0.4, P.dark).b(0, 2.2, 5.6, 3, 0.8, 0.3, P.dark).b(0, 2.5, 0, 3, 2.5, 3, 0x9dffb0, 1.4);
});
const skeleton = (v, big) => {
  v.sym(1.5, 0, 0, 1.4, 5, 1.6, P.bone).sym(1.5, 0, 0.4, 2, 1, 2.6, P.boneD).b(0, 5, 0, 5, 1.4, 2.4, P.boneD);
  v.b(0, 6.4, 0, 1.2, 5, 1.2, P.boneD);
  for (let i = 0; i < 3; i++) v.b(0, 7 + i * 1.6, 0.2, 5.4, 0.9, 3, P.bone);
  v.sym(3.6, 6, 0, 1.2, 5, 1.2, P.bone).sym(3.6, 11, 0, 2, 1.4, 2.2, P.boneD);
  v.b(0, 12.4, 0, 5.4, 5, 5, P.bone).b(0, 12, 1.2, 3.6, 1, 3, P.boneD).sym(1.3, 14.4, 2.5, 1.5, 1.6, 0.4, P.dark).sym(1.3, 14.8, 2.6, 0.7, 0.7, 0.4, big ? P.green : P.red, 4);
  v.b(0, 13.3, 2.6, 0.8, 0.8, 0.3, P.dark);
  if (!big) v.b(4.2, 4, 3.4, 0.9, 1, 9, 0x9a8f86).b(4.2, 3.4, 1.6, 2.6, 2.2, 0.8, P.woodD).b(-4.6, 6, 1.4, 1, 5, 5, P.woodD).b(-5.2, 8, 1.4, 0.5, 1.4, 1.4, P.iron);
};
def('skeleton', (v) => skeleton(v, false));
def('bat', (v) => {
  const b = 0x4a3560, w = 0x6a4a86;
  v.b(0, 9, 0, 4.4, 4.4, 4, b).sym(1.4, 13.2, 0.4, 1.4, 2.4, 1, b).sym(1.1, 11, 2.1, 1, 1, 0.3, P.red, 5).b(0, 9.6, 2.1, 2, 0.8, 0.3, P.bone);
  v.sym(4.2, 11, 0, 4, 1, 4.4, w).sym(7.6, 12, 0, 3.2, 1, 3.8, w).sym(10, 11, 0, 2, 1, 2.6, b).sym(1.2, 7.6, 0, 1, 1.6, 1, b);
});
def('wolf', (v) => {
  const g = 0x6b7386, d = 0x474d5e, l = 0x9aa2b4;
  v.b(0, 4, -0.5, 5.4, 5, 10, g).b(0, 5.4, 4.6, 5.8, 4.6, 3, l).b(0, 8, -1, 3.6, 1.2, 8, d);
  for (const x of [-1.9, 1.9]) for (const z of [-4, 4]) v.b(x, 0, z, 1.6, 4.4, 1.8, d);
  v.b(0, 7, 7.4, 4.4, 4.2, 4.6, g).b(0, 7, 10.4, 2.4, 2, 2.4, l).b(0, 8, 11.6, 1.2, 1, 0.5, P.dark).sym(1.5, 11, 6.6, 1.2, 2.2, 1.2, d);
  v.sym(1.3, 9.2, 9.75, 0.9, 0.9, 0.3, 0xffd24a, 5).b(0, 6.6, 11, 2, 0.6, 1.4, P.bone).b(0, 6, -6.4, 1.6, 1.6, 4, d).b(0, 7, -8.6, 1.4, 1.4, 2, l);
});
def('shroom', (v) => {
  const c = 0xb84a6a, cd = 0x8c3554;
  v.sym(1.6, 0, 0.5, 2, 1.4, 3, P.cream).b(0, 1.4, 0, 5.4, 6, 5, P.cream).sym(1.3, 4.4, 2.5, 1, 1.4, 0.4, P.dark).b(0, 3.2, 2.5, 1.6, 0.6, 0.4, P.dark);
  v.b(0, 7, 0, 12, 2, 12, cd).b(0, 9, 0, 10, 2.4, 10, c).b(0, 11.4, 0, 6, 1.6, 6, c);
  v.b(-3, 11.4, 2.4, 2, 0.5, 2, P.snow).b(3.4, 11.4, -1.6, 1.6, 0.5, 1.6, P.snow).b(0, 13, 0, 1.6, 0.5, 1.6, P.snow).b(4.6, 9, 3, 0.6, 1.6, 1.6, P.snow);
  v.sym(3.4, 3, 0, 1.4, 3, 1.6, P.cream).b(-4.4, 14, -3, 0.8, 0.8, 0.8, 0xc8ff9a, 3).b(5, 15.4, 1, 0.8, 0.8, 0.8, 0xc8ff9a, 3);
});
const knight = (v, { armor = 0x7f8696, armorD = 0x565c6c, trim = 0xa9632e, eye = P.flame, cape = 0, crown = 0 } = {}) => {
  v.sym(1.9, 0, 0, 2.8, 4.4, 3.4, armorD).b(0, 4.4, 0, 8, 2, 4.6, armorD).b(0, 6.4, 0, 8.6, 5.4, 5, armor).b(0, 8.4, 2.5, 3, 2.4, 0.5, trim);
  v.sym(5.6, 9.4, 0, 3.4, 3, 4.4, trim).sym(5.6, 4.4, 0, 2.4, 5, 2.8, armor).sym(5.6, 3.2, 0, 2.6, 1.4, 3, armorD);
  v.b(0, 11.8, 0, 6, 5.6, 6, armor).b(0, 14, 3, 4.6, 1, 0.4, P.dark).b(0, 14, 3.1, 3.6, 0.6, 0.4, eye, 5).b(0, 17.4, 0, 1.4, 2, 5, trim);
  v.b(6.2, 2.6, 5.4, 1.2, 1.4, 13, 0xb9bfcc).b(6.2, 2, 0.8, 4, 2.6, 1, armorD).b(-6.9, 4, 1.6, 1.2, 8, 7, armorD).b(-7.6, 6.6, 1.6, 0.5, 2.6, 2.6, trim);
  if (cape) v.b(0, 1, -3, 9, 11, 1, cape).b(0, 0, -3.6, 10, 4, 1, cape);
  if (crown) { v.b(0, 17.4, 0, 6.4, 1.2, 6.4, P.goldD); for (const [x, z] of [[-2.6, 2.6], [2.6, 2.6], [-2.6, -2.6], [2.6, -2.6], [0, 2.8]]) v.b(x, 18.6, z, 1.2, 2.4, 1.2, crown, 4); }
};
def('knight', (v) => knight(v));
const spider = (v, big) => {
  const b = 0x3a2c4e, l = 0x56406e;
  v.b(0, 3, -3.4, 8.4, 6.4, 8.4, b).b(0, 9.4, -3.4, 5.4, 1.2, 5.4, l).b(0, 3.6, 2.6, 5.4, 4.6, 4.6, l);
  v.sym(1.2, 6.2, 5, 1.1, 1.1, 0.4, P.red, 5).sym(2.2, 5, 5, 0.8, 0.8, 0.4, P.red, 4).sym(1, 3.4, 5.4, 0.9, 1.8, 0.9, P.bone);
  for (let i = 0; i < 4; i++) { const z = 3.4 - i * 2.2; v.sym(4.4, 5, z, 4, 1.2, 1.2, b).sym(7, 2.4, z + (i - 1.5) * 0.9, 1.3, 3.8, 1.3, b).sym(7.6, 0, z + (i - 1.5) * 1.5, 1.1, 2.6, 1.1, l); }
  if (big) v.b(0, 5, -8.6, 7, 6, 4, 0x4f6e3a).b(0, 6.4, -10.8, 4, 3.4, 0.6, P.green, 3).b(-2.4, 9.6, -4.4, 1.6, 1.4, 1.6, P.green, 3).b(2.6, 9.6, -2.2, 1.4, 1.4, 1.4, P.green, 3);
  else v.b(0, 9.8, -3.4, 2, 0.6, 3, 0xc04848);
};
def('spider', (v) => spider(v, false));
def('cultist', (v) => {
  const r = 0x7a2430, rd = 0x561823;
  v.b(0, 0, 0, 8, 3, 6.4, rd).b(0, 3, 0, 7, 4, 5.6, r).b(0, 7, 0, 6, 3, 5, r).b(0, 6, 0, 6.4, 0.9, 5.4, P.goldD);
  v.sym(4, 4.6, 0.6, 2, 5, 2.6, rd).sym(4, 3.8, 1, 1.6, 1, 1.6, P.skin);
  v.b(0, 10, 0, 5.4, 5, 5.4, r).b(0, 10.4, 2.5, 3.6, 3.6, 0.5, P.dark).sym(0.9, 12, 2.7, 0.8, 0.8, 0.3, P.purple, 5).b(0, 15, -0.6, 3.6, 1.6, 3.6, r).b(0, 16.6, -1.2, 1.8, 1.4, 1.8, rd);
  v.b(4.2, 5, 3, 0.7, 0.9, 4.4, P.steel).b(-4.2, 4.8, 2, 1.2, 3.4, 1.2, P.cream).b(-4.2, 8.2, 2, 0.8, 1.4, 0.8, P.purple, 5);
});
def('wraith', (v) => {
  const c = 0x39506e, cl = 0x5d7da0, cd = 0x24344a;
  v.b(0, 3, 0, 2.4, 2, 2, cd).b(0.6, 5, 0, 4, 2.4, 3, cd).b(0, 7.4, 0, 6.4, 3, 4.4, c).b(0, 10.4, 0, 7.4, 4, 5, c).b(-2.4, 4.6, 1, 1.2, 2.8, 1.2, c).b(2.8, 3.6, -0.6, 1.2, 3.8, 1.2, c);
  v.sym(5, 9, 1.4, 2, 2, 5, cl).sym(5.2, 8.4, 4.4, 1.6, 1, 2, P.bone).sym(4.8, 12, 0, 2.6, 2.4, 3.6, cl);
  v.b(0, 14.4, 0, 6, 5.4, 6, cl).b(0, 14.8, 2.8, 4.2, 4, 0.5, P.dark).sym(1, 16.6, 3, 1, 1.2, 0.3, P.cyan, 6).b(0, 19.8, -0.8, 3.6, 1.4, 3.6, c);
});
def('golem', (v) => {
  const s = 0x777684, sd = 0x595866, moss = 0x56803f;
  v.sym(3, 0, 0, 4.4, 4.4, 5, sd).b(0, 4.4, 0, 12, 4, 7.4, sd).b(0, 8.4, 0, 14, 6.6, 8.4, s).b(-4, 15, -1, 5, 1.2, 5, moss).b(4.4, 13, 3.9, 3.6, 2, 0.6, moss);
  v.sym(9.4, 4, 0.6, 4.6, 10, 5.4, s).sym(9.4, 1, 0.6, 5.4, 3.4, 6.2, sd).sym(8.6, 14, 0, 4.4, 2.4, 6, sd);
  v.b(0, 15, 0.6, 6, 4.4, 6, s).b(0, 16.6, 3.7, 3.4, 1.4, 0.4, P.flame, 5).b(0, 10.4, 4.3, 2.4, 2.4, 0.4, P.flame, 3).b(0, 9, 4.3, 0.8, 1.2, 0.4, P.flame, 3).b(0, 13, 4.3, 0.8, 1.2, 0.4, P.flame, 3);
});
def('troll', (v) => {
  const g = 0x6a8a4c, gd = 0x4c6a3a, b = 0x8a6a48;
  v.sym(2.8, 0, 0, 4, 4.6, 5, gd).b(0, 4.6, 0, 11, 3, 7, b).b(0, 7.6, 0, 12.4, 7.4, 8, g).b(0, 8, 4.1, 7, 4, 0.6, 0x9ab07a);
  v.sym(8.2, 3.4, 1, 3.6, 9.4, 4.4, g).sym(8.2, 1.4, 1.6, 4.4, 3, 5, gd).sym(7.4, 12.4, 0, 4, 2.6, 5.4, gd);
  v.b(0, 14.6, 1.4, 7.4, 6, 6.4, g).sym(1.7, 18, 4.7, 1.2, 1.2, 0.3, 0xffe45a, 4).b(0, 16.4, 4.8, 2, 2, 1.4, gd).sym(2.2, 15.4, 4.8, 1, 2.2, 1, P.bone).sym(4.2, 18, 1.4, 1.4, 1.6, 2.4, gd);
  v.b(8.8, 3, 7, 2.4, 2.4, 6, P.wood).b(8.8, 2.2, 12, 4.4, 4.4, 5.4, P.woodD).b(8.8, 6.6, 12.6, 1, 1.4, 1, P.bone).b(11, 4, 13.6, 1.4, 1, 1, P.bone);
});
const drake = (v, { body = 0xb4472e, bodyD = 0x7c2c20, belly = 0xe0a060, glow = P.flame, crack = 0 } = {}) => {
  v.b(0, 4, -1, 7, 6, 11, body).b(0, 4, -1, 4.4, 1, 11.4, belly).b(0, 10, -1, 2, 1.6, 9, bodyD);
  for (const x of [-3.2, 3.2]) for (const z of [-4.6, 3]) v.b(x, 0, z, 2.6, 5, 3, bodyD);
  v.b(0, 7.4, 5.4, 4.4, 6.4, 4, body).b(0, 12, 8, 5, 4.4, 7, body).b(0, 12, 11.8, 3.6, 2.4, 2.4, bodyD).sym(1.7, 16.4, 6, 1.2, 3, 1.2, P.bone).sym(1.7, 15, 9.4, 1.1, 1.1, 0.5, glow, 6);
  v.b(0, 11.6, 13.1, 2.4, 1, 0.4, glow, 4);
  v.b(0, 5, -8.4, 4.4, 3.6, 4.6, body).b(0, 5, -12.4, 3, 2.6, 4.4, bodyD).b(0, 5.4, -15.6, 1.8, 1.8, 3, bodyD).b(0, 7, -16.6, 1, 2.6, 1.6, P.bone);
  v.sym(5.4, 10.4, -1, 5, 1, 7, bodyD).sym(10, 12, -1.6, 5, 1, 6, body).sym(14, 10.6, -2, 3.6, 1, 4.4, bodyD).sym(4, 8.6, -1, 1.4, 2.4, 2, bodyD);
  if (crack) { v.b(3.6, 6.4, -1, 0.3, 1.2, 6, crack, 3).b(-3.6, 5.4, 0, 0.3, 1, 5, crack, 3).b(0, 10.2, -1, 2.3, 0.3, 7, crack, 2.5); }
};
def('drake', (v) => drake(v));
def('mage', (v) => {
  const r = 0x3d2a5a, rd = 0x2a1c40;
  v.b(0, 0, 0, 8.4, 4, 7, rd).b(0, 4, 0, 7, 4, 5.6, r).b(0, 8, 0, 6, 3, 5, r).b(0, 3.4, 2.9, 1.6, 7, 0.4, 0x8fe060);
  v.sym(4, 5.6, 0.4, 2, 5, 2.6, rd).b(0, 11, 0, 5.4, 4.6, 5.4, 0x9aa890).sym(1.2, 13, 2.75, 1, 1, 0.3, 0x9dff6a, 5).b(0, 11.4, 2.8, 2, 0.6, 0.3, P.dark);
  v.b(0, 15.4, 0, 9.4, 1, 9.4, rd).b(0, 16.4, 0, 6, 2.4, 6, r).b(0, 18.8, -0.4, 4.4, 2.4, 4.4, r).b(0, 21.2, -1, 2.8, 2.4, 2.8, r).b(0, 23.6, -1.8, 1.4, 2, 1.4, rd);
  v.b(5.2, 0, 2, 1, 17, 1, P.woodD).b(5.2, 17, 2, 2.6, 2.6, 2.6, 0x9dff6a, 5).b(5.2, 16, 2, 3.4, 1, 3.4, P.iron);
});
def('colossus', (v) => {
  skeleton(v, true);
  v.b(0, 17.4, 0, 6, 1, 5.6, P.boneD);
  for (const x of [-2.4, 0, 2.4]) v.b(x, 18.4, 0.6, 1, 2.4, 1, P.bone);
  v.b(0, 8.4, 0.4, 2.4, 2.4, 2.4, P.green, 4).b(4.6, 2, 2, 2.4, 2.4, 2.4, P.boneD).b(4.6, 4.4, 2, 1.4, 9, 1.4, P.boneD).b(4.6, 13, 2, 4.4, 3.4, 3.4, P.bone).sym(5, 12.4, 0, 3, 1.6, 3, P.bone);
});
def('broodmother', (v) => spider(v, true));
def('ashdrake', (v) => drake(v, { body: 0x3d3944, bodyD: 0x26232c, belly: 0x5a4a48, glow: 0xff6a2a, crack: 0xff5a1a }));
def('king', (v) => {
  knight(v, { armor: 0x39344a, armorD: 0x231f30, trim: 0x6a4a9a, eye: P.purple, cape: 0x4a1f5e, crown: P.purple });
  v.b(6.2, 16, 5.4, 1.6, 1.8, 3, P.purple, 3);
});

// --- trees, rocks, scenery ----------------------------------------------------------------------
def('pine', (v, t = 0) => {
  const a = [P.leaf1, P.leaf2, 0x2a5f4a][t % 3], b = [P.leaf2, P.leaf3, 0x357a5c][t % 3];
  v.b(0, 0, 0, 2, 3.4, 2, P.bark).b(0, 3, 0, 9, 3, 9, a).b(0, 6, 0, 7, 3, 7, b).b(0, 9, 0, 5, 3, 5, a).b(0, 12, 0, 3, 3, 3, b).b(0, 15, 0, 1.2, 2, 1.2, a);
});
def('oak', (v, t = 0) => {
  const a = [P.leaf3, P.leafA, 0x5d9a48][t % 3], b = [P.leaf4, 0xdc8a38, 0x78b052][t % 3];
  v.b(0, 0, 0, 2.6, 5.4, 2.6, P.bark).b(0, 5, 0, 9.4, 5, 9.4, a).b(1.4, 9.4, -1, 6, 3, 6, b).b(-2.6, 7.4, 2.4, 5, 3, 5, b).b(2, 3.4, 0, 3, 1, 1, P.bark);
});
def('dead', (v) => {
  v.b(0, 0, 0, 1.8, 9, 1.8, P.bark).b(2, 6, 0, 3, 1, 1, P.bark).b(-2, 7.6, 0, 3, 1, 1, P.bark).b(-3.2, 8.4, 0, 1, 3, 1, P.bark).b(3.2, 6.6, 0, 1, 3.4, 1, P.bark).b(0, 9, 0.6, 1, 2.6, 1, P.bark);
});
def('rock', (v, t = 0) => {
  if (t % 2) v.b(0, 0, 0, 5, 3, 4, P.rock).b(1.6, 0, 2, 3, 2, 3, P.rockD).b(-0.6, 3, -0.4, 2.6, 1.2, 2.4, P.stoneL);
  else v.b(0, 0, 0, 3.4, 2, 3, P.rockD).b(-2, 0, 1, 2, 1.2, 2, P.rock);
});
def('bush', (v, t = 0) => { v.b(0, 0, 0, 4.4, 2.6, 4, P.leaf2).b(1, 2.2, 0.4, 2.6, 1.4, 2.4, P.leaf4); if (t % 2) v.b(-1.4, 2.6, 1, 0.8, 0.8, 0.8, 0xff7a9a).b(1.6, 3.6, -0.4, 0.8, 0.8, 0.8, 0xffe08a); });
def('tuft', (v) => { v.b(0, 0, 0, 0.8, 2.2, 0.8, P.leaf4).b(1.2, 0, 0.6, 0.8, 1.4, 0.8, P.leaf3).b(-1, 0, -0.6, 0.8, 1.7, 0.8, P.leaf4); });
def('glowcap', (v) => { v.b(0, 0, 0, 0.8, 1.6, 0.8, P.cream).b(0, 1.6, 0, 2.4, 1, 2.4, P.cyan, 1.8).b(1.8, 0, 1, 0.6, 1, 0.6, P.cream).b(1.8, 1, 1, 1.6, 0.8, 1.6, P.cyan, 1.8); });
def('reed', (v) => { v.b(0, 0, 0, 0.7, 4.4, 0.7, 0x6f8a4a).b(0, 4.4, 0, 1, 1.6, 1, 0x6a4a30).b(1.2, 0, 0.8, 0.7, 3.2, 0.7, 0x6f8a4a).b(-1, 0, -0.5, 0.7, 3.8, 0.7, 0x7f9a56); });
def('mountain', (v, t = 0) => {
  const h = 9 + (t % 5) * 3.2, ox = ((t * 7) % 5) - 2, oz = ((t * 3) % 5) - 2;
  v.b(0, 0, 0, 17, h * 0.42, 17, P.rockD).b(ox * 0.5, h * 0.42, oz * 0.5, 12.5, h * 0.3, 12.5, P.rock).b(ox, h * 0.72, oz, 8, h * 0.22, 8, P.rock).b(ox * 1.2, h * 0.94, oz * 1.2, 4.4, h * 0.16, 4.4, h > 16 ? P.snow : P.stoneL);
  if (t % 3 === 0) v.b(-5.6, h * 0.42, 5, 4, 2.4, 4, P.rockD);
});
def('pillar', (v, t = 0) => { v.b(0, 0, 0, 5, 1.4, 5, P.stoneD).b(0, 1.4, 0, 3.4, 8 + (t % 3) * 4, 3.4, P.stone); if (t % 2 === 0) v.b(0, 9.4 + (t % 3) * 4, 0, 4.6, 1.4, 4.6, P.stoneL); });
def('brazier', (v, c = P.flame) => { v.b(0, 0, 0, 1.4, 6, 1.4, P.iron).b(0, 6, 0, 4.4, 1.2, 4.4, P.iron).b(0, 7.2, 0, 3, 2.4, 3, c, 5).b(0, 9.6, 0, 1.6, 2, 1.6, P.flameY, 6).b(0, 0, 0, 3.4, 0.8, 3.4, P.iron); });
def('bridge', (v) => { v.b(0, -1, 0, 16, 1.6, 12, P.wood); for (const x of [-6, -2, 2, 6]) v.b(x, 0.6, 0, 3.4, 0.5, 12.4, P.woodL); v.b(-7.4, 0.6, 6.4, 1.2, 4, 1.2, P.woodD).b(7.4, 0.6, 6.4, 1.2, 4, 1.2, P.woodD).b(-7.4, 0.6, -6.4, 1.2, 4, 1.2, P.woodD).b(7.4, 0.6, -6.4, 1.2, 4, 1.2, P.woodD); });

// --- places on the map ---------------------------------------------------------------------------
def('keep', (v) => {
  v.b(0, 0, 0, 40, 9, 24, P.stone).b(0, 9, -3, 22, 12, 15, P.stoneL).b(0, 21, -3, 24, 2, 17, P.roofD).b(0, 23, -3, 18, 3, 11, P.roof).b(0, 26, -3, 10, 2.4, 5, P.roof).b(0, 28.4, -3, 1, 6, 1, P.wood).b(0, 31, -5.4, 0.6, 3.4, 4, P.blue);
  for (let i = -3; i <= 3; i++) if (i) v.b(i * 5, 9, 11, 3, 2.4, 2, P.stoneL);
  for (const x of [-19, 19]) for (const z of [-11, 11]) {
    v.b(x, 0, z, 9, 17, 9, P.stoneL).b(x, 17, z, 11, 2, 11, P.roofD).b(x, 19, z, 8.4, 3, 8.4, P.roof).b(x, 22, z, 5.4, 3, 5.4, P.roof).b(x, 25, z, 2.4, 3, 2.4, P.roofD);
    if (z > 0) v.b(x, 10, z + 4.6, 2, 3.4, 0.4, P.warm, 3.4);
  }
  v.b(0, 0, 12.1, 8, 7.4, 0.6, P.woodD).b(0, 7.4, 12.1, 10, 1.4, 1, P.stoneD).sym(5.4, 12.4, 4.6, 2, 3.4, 0.4, P.warm, 3.6).b(0, 14, 4.6, 2.4, 4.4, 0.4, P.warm, 3.2);
  v.sym(9, 3.4, 12.2, 3, 5.4, 0.4, P.blue).sym(6, 0, 13.4, 1, 5.4, 1, P.wood).sym(6, 5.4, 13.4, 1.6, 2, 1.6, P.flame, 5);
});
def('citadel', (v) => {
  v.b(0, 0, 0, 38, 7, 24, P.obs).b(0, 7, -2, 13, 26, 13, P.obsL).b(0, 33, -2, 9, 8, 9, P.obs).b(0, 41, -2, 5, 8, 5, P.obsL).b(0, 49, -2, 2.4, 4, 2.4, P.purple, 6);
  for (const x of [-14, 14]) v.b(x, 7, -2, 7.4, 16, 7.4, P.obsL).b(x, 23, -2, 4.4, 7, 4.4, P.obs).b(x, 30, -2, 2, 5, 2, P.obsL).b(x, 14, 1.9, 1.4, 4, 0.4, P.purple, 4);
  for (const x of [-15.4, 15.4]) v.b(x, 7, 9, 5, 9, 5, P.obs).b(x, 16, 9, 3, 5, 3, P.obsL).b(x, 21, 9, 1.2, 3.4, 1.2, P.purple, 4);
  v.b(0, 0, 12.1, 7.4, 8.4, 0.6, P.purple, 2.2).sym(2.6, 24, 4.6, 1.6, 2.4, 0.4, P.purple, 5).b(0, 15, 4.6, 1.4, 5.4, 0.4, P.purple, 3).sym(8, 7, 11.4, 2, 3, 2, P.obsL);
});
def('dais', (v, c = P.purple) => { v.b(0, 0, 0, 15, 1, 15, P.stoneD).b(0, 1, 0, 12, 0.8, 12, P.stone); for (const [x, z] of [[-6.4, -6.4], [6.4, -6.4]]) v.b(x, 1, z, 2, 8, 2, P.stoneD).b(x, 10.4, z, 1.6, 3.4, 1.6, c, 5); });
def('gold', (v) => { v.b(0, 0, 0, 5.4, 1.8, 5, P.goldD).b(0.6, 1.8, -0.4, 3.4, 1.6, 3.2, P.gold).b(-2.6, 0, 2.6, 2.6, 1.2, 2.4, P.gold).b(2.8, 0, 2.2, 2, 1, 2, P.goldD).b(0.6, 3.4, -0.4, 1.4, 1.2, 1.4, 0xffe9a0, 2.2); });
def('chest', (v) => { v.b(0, 0, 0, 9, 4.6, 6, P.wood).b(0, 4.6, 0, 9.4, 2.6, 6.4, P.woodL).sym(3, 0, 0, 1.2, 7.4, 6.6, P.goldD).b(0, 3.6, 3.2, 1.8, 2.2, 0.5, P.gold, 1.8); });
def('camp', (v) => {
  v.b(0, 0, 0, 7.4, 1.4, 1.6, P.woodD).b(0, 0.4, 0, 1.6, 1.4, 7.4, P.wood);
  for (let i = 0; i < 6; i++) v.b(Math.cos(i * 1.047) * 4.6, 0, Math.sin(i * 1.047) * 4.6, 1.8, 1.2, 1.8, P.rock);
  v.b(-7, 0, -6, 7, 2, 7, P.canvas).b(-7, 2, -6, 5.4, 2, 6.6, P.canvas).b(-7, 4, -6, 3.4, 2, 6.2, P.cream).b(-7, 6, -6, 1.2, 1.4, 6, P.woodD).b(-7, 0, -2.4, 3, 3.4, 0.4, P.dark);
});
def('flame', (v, c = P.flame) => { v.b(0, 0, 0, 3.4, 3, 3.4, c, 5).b(0.3, 3, -0.2, 2.2, 2.6, 2.2, P.flameY, 6).b(-0.2, 5.6, 0.2, 1.1, 1.8, 1.1, 0xfff0b0, 6); });
def('forge', (v) => {
  v.b(0, 0, 0, 13, 1.6, 13, P.stoneD).b(-3, 1.6, 2.6, 4, 2.4, 3, P.iron).b(-3, 4, 2.6, 7, 2, 3.4, P.iron).b(3, 1.6, -2.6, 7, 8.4, 7, P.stone).b(3, 2.6, 1, 3.4, 3.4, 0.4, P.flame, 5);
  v.b(3, 10, -2.6, 3.4, 6, 3.4, P.stoneD).b(3, 16, -2.6, 1.6, 1.6, 1.6, P.flame, 4).b(-5, 1.6, -4, 2.4, 3, 2.4, P.wood).b(-3, 6, 2.6, 1, 1, 1, P.flameY, 4);
});
def('purge', (v) => {
  v.b(0, 0, 0, 13, 2, 13, P.stone).b(0, 2, 0, 9, 0.4, 9, P.cyan, 1.5);
  for (const [x, z] of [[-5.4, -5.4], [5.4, -5.4], [-5.4, 5.4], [5.4, 5.4]]) v.b(x, 2, z, 2.2, z < 0 ? 7 : 3, 2.2, P.stoneL);
  v.b(0, 4.6, 0, 1.6, 4.4, 1.6, P.cyan, 4).b(0, 9, 0, 0.8, 1.4, 0.8, 0xe0ffff, 5);
});
def('mine', (v, owned) => {
  v.b(0, 0, -2, 15, 8, 11, P.rock).b(0.6, 8, -2.6, 10.4, 3.4, 7.4, P.rockD).b(-1, 11.4, -3, 5, 2, 4, P.rock).b(0, 0, 3.6, 6, 6, 0.5, P.dark);
  v.sym(3.6, 0, 4, 1.2, 7.2, 1.2, P.wood).b(0, 7, 4, 9.4, 1.4, 1.4, P.woodL).b(4.6, 0, 7, 4.4, 2.6, 3.2, P.woodD).b(4.6, 2.6, 7, 3.4, 1.2, 2.4, P.gold, 1.5);
  v.b(-3.6, 5, 5, 1.2, 1.6, 1.2, P.warm, 5).b(-6.6, 0, 4, 0.8, 14, 0.8, P.wood).b(-6.6, 10, 1.2, 0.5, 4, 5, owned ? P.blue : 0x6a6a72).b(-6.6, 11.4, -1.9, 0.5, 2.6, 1.2, owned ? P.blue : 0x6a6a72);
});
def('altar', (v) => {
  v.b(0, 0, 0, 13, 1.6, 13, P.stoneL).b(0, 1.6, 0, 10, 1.6, 10, P.stone).b(0, 3.2, 0, 4.4, 4.4, 4.4, P.stoneL);
  for (const x of [-5, 5]) v.b(x, 1.6, -5, 2.2, 11, 2.2, P.stoneL).b(x, 12.6, -5, 3.2, 1.2, 3.2, P.stone);
  v.b(0, 13.8, -5, 13, 1.6, 3, P.stone).b(0, 9.4, 0, 2.6, 2.6, 2.6, P.gold, 4.5).b(0, 12.6, 0, 1, 1, 1, 0xfff4c0, 5);
});
def('merchant', (v) => {
  v.b(0, 2.4, 0, 12.4, 4, 7.4, P.wood).sym(5.4, 0, 3.9, 4.4, 4.4, 1, P.woodD).sym(5.4, 0, -3.9, 4.4, 4.4, 1, P.woodD).b(-8, 3.4, 0, 4, 1, 1.4, P.woodD);
  for (let i = -5; i <= 5; i += 2) v.b(i, 6.4, 0, 2, 5, 8.4, (i + 5) % 4 ? P.cream : P.roofR);
  v.b(0, 11.4, 0, 10.4, 1.2, 6.2, P.roofR).b(7.6, 0, 4.6, 1, 9.4, 1, P.woodD).b(7.6, 9.4, 4.6, 1.8, 2.2, 1.8, P.warm, 5).b(-4, 0, 6, 3.4, 3, 3, P.woodL).b(-0.4, 0, 6.4, 2.4, 2, 2.4, P.wood).b(-4, 3, 6, 1.6, 1.2, 1.6, P.gold);
});
def('tower', (v) => {
  for (const x of [-3.4, 3.4]) for (const z of [-3.4, 3.4]) v.b(x, 0, z, 1.3, 15, 1.3, P.woodD).b(x, 16, z, 1, 4.4, 1, P.wood);
  v.b(0, 6, 3.4, 7, 1, 0.8, P.wood).b(0, 6, -3.4, 7, 1, 0.8, P.wood).b(3.4, 10, 0, 0.8, 1, 7, P.wood).b(-3.4, 10, 0, 0.8, 1, 7, P.wood);
  v.b(0, 15, 0, 10.4, 1.2, 10.4, P.woodL).b(0, 16.2, 5, 10.4, 1.6, 0.6, P.wood).b(0, 16.2, -5, 10.4, 1.6, 0.6, P.wood).sym(5, 16.2, 0, 0.6, 1.6, 10.4, P.wood);
  v.b(0, 20.4, 0, 12, 1.4, 12, P.roofR).b(0, 21.8, 0, 8, 1.6, 8, P.roofR).b(0, 23.4, 0, 4, 1.6, 4, 0x7a2c26).b(0, 16.2, 0, 2, 2.2, 2, P.flame, 4.5);
});
def('house', (v) => {
  v.b(0, 0, -1, 11, 7, 9, P.woodL).b(0, 7, -1, 12.4, 1.6, 10.4, P.roofR).b(0, 8.6, -1, 9.4, 1.8, 10.4, P.roofR).b(0, 10.4, -1, 6, 1.6, 10.4, 0x7a2c26).b(0, 12, -1, 2.4, 1.2, 10.4, 0x7a2c26);
  v.b(-2.4, 0, 3.6, 2.6, 4.6, 0.4, P.woodD).b(2.6, 2.6, 3.6, 2.4, 2.4, 0.4, P.warm, 3.4).b(3.4, 10, -3, 2, 5, 2, P.stoneD).b(3.4, 15, -3, 1, 1, 1, 0xb0b0c0, 1.2);
  // a signpost with a glowing question mark
  v.b(-6.6, 0, 5, 0.9, 9, 0.9, P.woodD).b(-6.6, 5, 5.4, 4.4, 5.4, 0.6, P.woodD);
  for (const [x, y] of [[-1, 4], [0, 4.8], [1, 4], [1, 3], [0, 2.2], [0, 0.4]]) v.b(-6.6 + x * 0.9, 5.4 + y * 0.9, 5.8, 0.9, 0.9, 0.3, 0xc9a0ff, 4);
});
def('ring', (v, c = 0xffe08a) => { for (let i = 0; i < 12; i++) v.b(Math.cos(i * 0.5236) * 6.4, 0, Math.sin(i * 0.5236) * 6.4, 1.6, 0.5, 1.6, c, 2.4); });

// --- recoloured kin -------------------------------------------------------------------------------
// A model in other colours: every box is pulled toward `to` (light stays light, dark stays dark) and
// its glowing parts become `glow`. The far regions' foes and flora are the vale's, changed by the land.
const mix = (hex, to, k, gain) => {
  const r = hex >> 16 & 255, g = hex >> 8 & 255, b = hex & 255, l = (r * 0.3 + g * 0.59 + b * 0.11) / 255 * 1.7 * gain;
  const ch = (c, t) => Math.max(0, Math.min(255, Math.round(c * (1 - k) + t * l * k)));
  return ch(r, to >> 16 & 255) << 16 | ch(g, to >> 8 & 255) << 8 | ch(b, to & 255);
};
const tinted = (name, base, to, k, glow = null, gain = 1, extra = null) => def(name, (v, arg) => {
  const pv = Object.create(v);
  pv.b = (x, y, z, w, h, d, hex, g = 0) => { v.b(x, y, z, w, h, d, g ? glow ?? hex : mix(hex, to, k, gain), g); return pv; };
  M[base](pv, arg);
  if (extra) extra(v); // what the land added: spikes, cracks, horns, in their own colours
});
const ICE = 0x9fe8ff, LAVA = 0xff8a2a, SPARK = 0xffe08a, VIOLET = 0xc9a0ff, GLOOM = 0xb264ff;
tinted('tarslime', 'slime', 0x3a3040, 0.9, 0xd9a92c, 1, (v) => v.b(0, 0, 0, 15, 0.6, 14, 0x1a1620).b(-3, 8.6, 1, 2.4, 1.6, 2.4, 0xd9a92c, 1.3).b(3.4, 6.6, -2, 1.6, 1.2, 1.6, 0xd9a92c, 1.3).b(5.4, 0.6, 5, 2, 0.8, 2, 0x2a2430));
tinted('boghag', 'mage', 0x5a8a3a, 0.65, 0x9dff7a, 1, (v) => v.b(-6, 0, 3, 4.4, 3.4, 4.4, 0x24222c).b(-6, 3.4, 3, 5, 0.8, 5, 0x35323e).b(-6, 3.6, 3, 3.4, 0.6, 3.4, 0x9dff7a, 2.2).b(-6.6, 5, 2.4, 0.8, 0.8, 0.8, 0x9dff7a, 2).b(-5.2, 6.4, 3.6, 0.6, 0.6, 0.6, 0x9dff7a, 2));
tinted('graveknight', 'knight', 0xc9c0a0, 0.65, 0x8dffb0, 1, (v) => v.b(0, 8.4, -3.6, 5.4, 8, 1, 0x8b8a96).b(0, 16.4, -3.6, 3.6, 1.4, 1, 0xa9a8b2).b(0, 11.4, -4.15, 0.8, 4, 0.2, 0x8dffb0, 2).b(0, 13, -4.15, 2.6, 0.8, 0.2, 0x8dffb0, 2));
tinted('cinderimp', 'bat', 0xd8481e, 0.75, 0xffd060, 1, (v) => v.sym(1.6, 15.2, 0.4, 0.8, 2.2, 0.8, 0xffd060, 2).b(0, 7.4, -3, 1, 1, 3.4, LAVA, 2).b(0, 8, -5, 1.6, 1.6, 1.6, 0xffc040, 3));
tinted('magmagolem', 'golem', 0x4a2a22, 0.8, LAVA, 1, (v) => v.b(0, 9.4, 4.25, 1.4, 4.6, 0.3, LAVA, 3).b(-3, 11, 4.25, 3.4, 0.9, 0.3, LAVA, 3).b(3, 12.4, 4.25, 2.4, 0.8, 0.3, LAVA, 3).sym(9.4, 13.9, 0.6, 2.4, 0.5, 3, 0xffc040, 2.4).b(0, 15, 0, 6, 1.2, 5, 0xff6a1a, 2));
tinted('frosthound', 'wolf', 0xe4eefa, 0.8, ICE, 1.4, (v) => v.b(0, 9.2, -2, 1.2, 3, 1.2, ICE, 1.6).b(0, 9.2, 1, 1, 2.2, 1, ICE, 1.6).b(0, 9.2, -4.4, 1, 1.8, 1, ICE, 1.6).b(0, 4.6, -6.4, 1.6, 1.6, 2.4, 0xf4fbff));
tinted('rimeknight', 'knight', 0xa8d4ee, 0.7, ICE, 1, (v) => v.sym(5.6, 12.4, 0, 1.6, 3.6, 1.6, ICE, 1.5).sym(5.6, 12.4, -1.8, 1.2, 2.4, 1.2, ICE, 1.3).b(0, 19.4, 0, 1.4, 3, 1.4, ICE, 1.6).b(6.2, 2.6, 12.4, 1.4, 1.6, 2, ICE, 2));
tinted('stormcrow', 'bat', 0x4a6ab0, 0.75, SPARK, 1, (v) => v.b(0, 13.4, -0.8, 1, 2.8, 2.8, SPARK, 2).sym(10.6, 12, 0, 1, 0.8, 1.8, SPARK, 2.6).b(0, 7.6, -3.2, 2.4, 0.8, 3, 0x2a3a6a));
tinted('thundergolem', 'golem', 0x6a58a0, 0.75, VIOLET, 1, (v) => v.sym(8.6, 16.4, 0, 2, 4.4, 2, VIOLET, 2).sym(10.4, 16.4, 1.6, 1.2, 2.6, 1.2, VIOLET, 1.6).b(0, 15, -2, 2.4, 5, 2.4, VIOLET, 2).b(0, 10.4, 4.25, 3, 3, 0.3, SPARK, 3));
tinted('gloomknight', 'knight', 0x4a3670, 0.8, GLOOM, 1, (v) => v.sym(3, 17.4, 0, 1.2, 2.2, 1.2, 0x1c1826).sym(4, 19.2, 0, 1.2, 2.4, 1.2, 0x1c1826).sym(4.6, 21.4, 0, 0.8, 1.4, 0.8, GLOOM, 3).b(0, 1, -3, 9, 12, 1, 0x2a1840).b(0, 0, -3.6, 10, 4, 1, 0x2a1840));
tinted('shade', 'wraith', 0x30224a, 0.85, 0xff4a6a, 1, (v) => { for (let i = 0; i < 5; i++) v.b(Math.cos(i * 1.257) * 3.4, 20.8 + (i % 2) * 0.8, -0.8 + Math.sin(i * 1.257) * 3.4, 0.9, 2.2, 0.9, 0xff4a6a, 2.4); v.sym(7.6, 6, 3, 1.2, 1.2, 1.2, 0xff4a6a, 2).b(0, 0.6, 0, 6, 0.4, 5, 0x120c1e); });
// The Rime Wyrm: no wings and no legs, a coil of ice with its neck reared and the sigil frozen in its brow.
def('rimewyrm', (v) => {
  const ice = 0xbfe4f4, iceD = 0x7fb0d0, deep = 0x4a7aa8, white = 0xf4fbff;
  v.b(0, 0, -2, 16, 4, 6, deep).b(-6.5, 0, 1.5, 5, 4, 9, iceD).b(6.5, 0, 0.5, 5, 4.4, 8, iceD).b(0, 0, 5, 12, 3.6, 5, ice).b(8.5, 0, -6, 3, 2.6, 5, deep).b(10, 0, -9.5, 2, 1.8, 3.4, iceD);
  v.b(0, 3.6, 1, 6.4, 6, 5.6, iceD).b(0, 9, 2.4, 5.6, 5.4, 5, ice).b(0, 14, 4, 5, 4.6, 4.6, iceD).b(0, 4.4, 3.95, 4.4, 9.4, 0.6, white).b(0, 13.6, 6.35, 3.6, 4, 0.5, white);
  v.b(0, 17.6, 5.6, 6.4, 4, 7.4, ice).b(0, 17.2, 10.2, 4.6, 2.4, 2.4, white).b(0, 15.6, 8.4, 4.2, 1.4, 5, deep).sym(2.6, 19.4, 8.4, 1.3, 1.2, 1.6, ICE, 5).b(0, 21.6, 7.4, 1.6, 1.6, 1.4, ICE, 4);
  v.sym(2.6, 21.6, 3.4, 1.2, 4.4, 1.2, white).sym(2.6, 25.6, 2.4, 0.8, 2.2, 0.8, ICE, 2).sym(1.4, 13.4, 9.6, 0.8, 2.2, 0.8, ICE, 1.4).sym(1.6, 15.6, 11, 0.7, 1.2, 0.7, white);
  v.b(0, 9.6, -1.4, 1.4, 3.4, 1.4, ICE, 1.6).b(0, 14.4, 0.2, 1.4, 3.2, 1.4, ICE, 1.6).b(0, 19, 2.4, 1.2, 4, 1.2, ICE, 1.6).b(0, 4, -4.4, 1.6, 3.4, 1.6, ICE, 1.6).sym(6.5, 4.2, 1, 1.4, 2.6, 1.4, ICE, 1.6).b(8.5, 2.6, -6, 1.2, 2, 1.2, ICE, 1.6);
});
// The Tempest Seer: she hangs in the air with her arms wide, a halo of sparks behind her and stones lifted by the charge.
def('tempest', (v) => {
  const r = 0x3a3470, rd = 0x26204e, skin = 0xb8b4d0;
  v.b(0, 3, 0, 3, 2.4, 3, rd).b(0, 5.4, 0, 5.4, 3, 4.6, rd).b(0, 8.4, 0, 7.4, 4, 5.6, r).b(0, 12.4, 0, 6.4, 4, 5, r).sym(2.4, 1.4, 0.6, 1, 2, 1, rd).b(0, 0.6, -0.8, 1, 2.6, 1, rd).b(0, 9, 2.9, 1.4, 7, 0.4, SPARK);
  v.sym(5.6, 13.4, 0, 5, 2, 2.6, r).sym(8.4, 10.4, 0, 2.2, 3.4, 2.8, rd).sym(8.6, 15.4, 0.4, 1.4, 1.4, 1.4, skin).sym(8.6, 17.6, 0.4, 2.2, 2.2, 2.2, VIOLET, 3);
  v.b(0, 16.4, 0, 5, 4.6, 5, skin).b(0, 16.4, -1, 6, 5.4, 4.4, rd).b(0, 21, -0.4, 6, 1.2, 5.4, rd).sym(1.2, 18.4, 2.55, 1, 1, 0.3, SPARK, 5).b(0, 17, 2.55, 1.6, 0.5, 0.3, 0x16141c);
  v.sym(2.2, 22.2, 0, 0.8, 3.4, 0.8, SPARK, 1.4).b(0, 22.2, 0, 0.8, 4.8, 0.8, SPARK, 1.4);
  for (let i = 0; i < 10; i++) { const a = i * 0.628; v.b(Math.cos(a) * 7.6, 18 + Math.sin(a) * 7.6, -3.4, 1.1, 1.1, 0.7, i % 2 ? SPARK : VIOLET, 2.2); }
  v.b(-6, 2, 5, 2.6, 2.2, 2.6, P.rockD).b(6.4, 4.4, -4.6, 2.2, 2, 2.2, P.rock).b(4, 1, 5.6, 1.6, 1.4, 1.6, P.rockD).b(-5, 5.6, -5, 1.8, 1.6, 1.8, P.rock);
});
// Foes that hang in the air: the battle and the map bob them instead of standing them on the ground.
export const FLOATS = new Set(['bat', 'wraith', 'cinderimp', 'stormcrow', 'shade', 'tempest']);
tinted('pine_snow', 'pine', 0xf0f6ff, 0.85, null, 1.7); tinted('oak_mire', 'oak', 0x2f6650, 0.6); tinted('pine_mire', 'pine', 0x2a5a4a, 0.5); tinted('dead_ash', 'dead', 0x241a1a, 0.8);
tinted('mountain_snow', 'mountain', 0xdfe8f4, 0.7, null, 1.4); tinted('mountain_ash', 'mountain', 0x3a2424, 0.8); tinted('mountain_storm', 'mountain', 0x5a5088, 0.6); tinted('mountain_hollow', 'mountain', 0x342a50, 0.8); tinted('mountain_mire', 'mountain', 0x4a5a48, 0.5);
tinted('rock_snow', 'rock', 0xdfe8f4, 0.6); tinted('rock_ash', 'rock', 0x2c2020, 0.8); tinted('bush_mire', 'bush', 0x2f6650, 0.6); tinted('tuft_dry', 'tuft', 0x9a8450, 0.7); tinted('tuft_snow', 'tuft', 0xcfe0ee, 0.7);
def('crystal', (v, c = 0xc9a0ff) => { v.b(0, 0, 0, 2.4, 7, 2.4, c, 1.5).b(1.9, 0, 0.9, 1.6, 4.2, 1.6, c, 1.1).b(-1.5, 0, -1, 1.4, 3, 1.4, c, 1.1).b(0, 0, 0, 5, 0.8, 4.4, P.rockD); });
def('grave', (v, t = 0) => { v.b(0, 0, 0, 3.4, 4.4 + t, 1, P.stone).b(0, 4.4 + t, 0, 2.4, 1, 1, P.stoneL).b(0, 0, 1.8, 3, 0.5, 2.6, 0x4a3a2c); if (t) v.b(0, 2.4, 0.55, 1.6, 0.5, 0.2, P.stoneD); });
def('emberrock', (v) => { v.b(0, 0, 0, 5, 2.6, 4.4, 0x2a2020).b(0.4, 2.6, 0, 3, 1.4, 2.8, 0x3a2a26).b(0, 1, 2.25, 2.4, 0.5, 0.2, 0xff7a20, 2.6).b(1.2, 2.7, 0.6, 1, 0.3, 1.2, 0xff7a20, 2.2); });
// --- more places on the map -------------------------------------------------------------------------
def('circle', (v) => { v.b(0, 0, 0, 13, 0.6, 13, 0x3a3348); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, h = 5 + (i % 3) * 2.4; v.b(Math.cos(a) * 5.6, 0.6, Math.sin(a) * 5.6, 2.2, h, 2.2, i % 2 ? P.stone : P.stoneL).b(Math.cos(a) * 4.5, 2, Math.sin(a) * 4.5, 0.4, 1.6, 0.4, 0xc08aff, 3); } v.b(0, 0.6, 0, 5, 0.4, 5, 0xc08aff, 2.2).b(0, 1, 0, 2, 0.4, 2, 0xffe08a, 3).b(0, 3.4, 0, 1.2, 1.2, 1.2, 0xffffff, 3); });
def('sentry', (v, c = 0xffe08a) => { v.b(0, 0, 0, 5, 1, 5, P.stoneD).sym(1.6, 1, 1.6, 0.8, 5, 0.8, P.iron).sym(1.6, 1, -1.6, 0.8, 5, 0.8, P.iron).b(0, 6, 0, 4.4, 1, 4.4, P.steelD).b(0, 7, 0, 2.6, 2.6, 2.6, c, 3).b(0, 9.6, 0, 3.4, 0.8, 3.4, P.steel); });
def('wisp', (v) => { v.b(0, 0, 0, 3, 3, 3, 0xffd060, 3).b(0, 0.6, 0, 1.8, 1.8, 3.6, 0xfff3cf, 4).sym(2.2, 1, 0, 1, 1, 1, 0xffb040, 2.4).b(0, 3.4, 0, 1, 1, 1, 0xffb040, 2.4).b(0, -1.6, 0, 1.2, 1.2, 1.2, 0xff8a2a, 2); });
def('stone', (v, c = 0xffd060) => { v.b(0, 0, 0, 8, 1.4, 7, P.stoneD).b(0, 1.4, 0, 4.6, 9, 3.4, P.stone).b(0.4, 10.4, 0, 3.4, 2.6, 3, P.stoneL).b(0, 4.4, 1.75, 1.2, 4.4, 0.3, c, 3).b(0, 6.6, 1.75, 2.8, 1, 0.3, c, 3).sym(4.6, 0, 3, 2, 1.8, 2, P.stoneD); });
def('gate', (v) => { v.b(0, 0, 0, 14, 1, 6, P.stoneD).sym(5, 1, 0, 2.8, 12, 2.8, P.stone).sym(5, 13, 0, 3.4, 1.2, 3.4, P.stoneL).b(0, 14.2, 0, 13.6, 2.2, 3, P.stoneL).b(0, 16.4, 0, 4, 1.4, 2.4, P.stone).b(0, 1, 0, 7.2, 12, 0.5, 0x7fe8ff, 2).b(0, 4, 0.3, 3, 6, 0.3, 0xdffaff, 2.6); });
def('archive', (v) => { v.b(0, 0, -1, 14, 1.4, 11, P.stoneD).b(0, 1.4, -1, 12, 0.8, 9, P.stone).sym(5, 2.2, -4.4, 2, 9, 2, P.stoneL).sym(5, 2.2, 1.6, 2, 4.6, 2, P.stone).b(0, 11.2, -4.4, 12.4, 1.6, 2.6, P.stoneL).b(-3, 2.2, 2.6, 2.6, 1.4, 2, P.stoneD).b(0, 2.2, -0.4, 3, 3.6, 2.4, P.wood).b(0, 5.8, -0.4, 3.8, 0.8, 3, 0xc9a0ff, 2.4).b(0, 6.6, -0.4, 0.5, 0.4, 3, P.dark); });
def('spring', (v) => { v.b(0, 0, 0, 10, 2.4, 10, P.stoneD).b(0, 2.4, 0, 7.4, 0.4, 7.4, 0x9fd8ff, 2).sym(4.2, 2.4, 0, 1.6, 1.2, 10, P.stone).b(0, 2.4, 4.2, 10, 1.2, 1.6, P.stone).b(0, 2.4, -4.2, 10, 1.2, 1.6, P.stone).b(0, 3.6, -4.2, 1.6, 8, 1.6, P.stoneL).b(0, 11.6, -4.2, 4.4, 1.2, 1, 0xdff4ff, 2.2).sym(2.2, 12.8, -4.2, 1.2, 1.6, 1, 0xdff4ff, 2.2); });

// --- little things for card art and relic icons ------------------------------------------------
def('i:sword', (v) => { v.b(0, 0, 0, 1.6, 3, 1.6, P.wood).b(0, 3, 0, 6, 1.2, 2, P.gold).b(0, 4.2, 0, 2, 10, 1, P.steel).b(0, 14.2, 0, 1, 1.4, 1, P.snow).b(0.4, 5, 0.3, 0.6, 8, 0.6, P.snow); });
def('i:shield', (v) => { v.b(0, 2, 0, 10, 9, 1.6, P.tunic).b(0, 0, 0, 6, 2, 1.6, P.tunicD).b(0, 4, 0.6, 3, 5, 1.2, P.gold).b(0, 2, 0.2, 10.6, 0.8, 1.8, P.steel).b(0, 10.6, 0.2, 10.6, 0.8, 1.8, P.steel); });
def('i:lantern', (v) => { v.b(0, 0, 0, 6, 1.2, 6, P.iron).b(0, 1.2, 0, 4, 6, 4, P.flameY, 5).b(0, 7.2, 0, 6, 1.2, 6, P.iron).b(0, 8.4, 0, 3, 1.4, 3, P.iron).b(0, 9.8, 0, 1, 2.4, 1, P.iron).sym(2.5, 1.2, 2.5, 0.8, 6, 0.8, P.iron).sym(2.5, 1.2, -2.5, 0.8, 6, 0.8, P.iron); });
def('i:axe', (v) => { v.b(0, 0, 0, 1.4, 14, 1.4, P.wood).b(2.6, 9, 0, 4.4, 5, 1, P.steel).b(5.2, 8, 0, 1.4, 7, 1, P.snow).b(-2, 10, 0, 2.6, 2.6, 1, P.steelD); });
def('i:daggers', (v) => { for (const x of [-3, 3]) v.b(x, 0, 0, 1.4, 3, 1.4, P.woodD).b(x, 3, 0, 3.6, 1, 1.6, P.gold).b(x, 4, 0, 1.6, 8, 0.8, P.steel).b(x, 12, 0, 0.8, 1.4, 0.8, P.snow); });
def('i:whip', (v) => { v.b(-5, 0, 0, 1.6, 4, 1.6, P.wood); for (let i = 0; i < 8; i++) v.b(-5 + i * 1.5, 4 + Math.sin(i * 0.9) * 3 + i * 0.6, 0, 1.6, 1.2, 1.2, i > 4 ? P.flame : P.woodD, i > 4 ? 4 : 0); v.b(7.4, 9.4, 0, 2, 2, 2, P.flameY, 6); });
def('i:hammer', (v) => { v.b(0, 0, 0, 1.6, 11, 1.6, P.wood).b(0, 9, 0, 9, 5, 5, P.steelD).b(0, 10, 0, 9.6, 3, 5.4, P.steel).b(0, 14, 0, 2.4, 1, 2.4, P.gold); });
def('i:mace', (v) => { v.b(0, 0, 0, 1.4, 9, 1.4, P.wood).b(0, 9, 0, 5, 5, 5, P.steelD).sym(3, 10.6, 0, 1.4, 1.6, 1.6, P.snow).b(0, 14, 0, 1.6, 1.4, 1.6, P.snow).b(0, 10.6, 3, 1.6, 1.6, 1.4, P.snow); });
def('i:ray', (v) => { v.b(0, 5, 0, 4, 4, 4, P.flameY, 6); for (let i = 0; i < 8; i++) { const a = i * 0.785; v.b(Math.cos(a) * 5.4, 6.4 + Math.sin(a) * 5.4, 0, 1.6, 1.6, 1, 0xfff0b0, 3.4); } });
def('i:horn', (v) => { v.b(-4, 3, 0, 2, 2, 2, P.bone).b(-2, 3.4, 0, 3, 3, 3, P.bone).b(1, 4, 0, 3.4, 4.4, 4, P.boneD).b(4.4, 4.6, 0, 3.4, 6, 5.4, P.bone).b(6.2, 5.4, 0, 0.6, 4.4, 4, P.dark).b(1, 4, 0.2, 1, 4.6, 4.2, P.gold); });
def('i:shieldspike', (v) => { v.b(0, 2, 0, 10, 9, 1.6, P.steelD).b(0, 0, 0, 6, 2, 1.6, P.iron).b(0, 5, 1.4, 3, 3, 1.4, P.steel).b(0, 5.8, 2.8, 1.4, 1.4, 2.4, P.snow).sym(3.6, 9, 1, 1.2, 1.2, 1.6, P.gold).sym(3.6, 3, 1, 1.2, 1.2, 1.6, P.gold); });
def('i:fire', (v) => { v.b(0, 0, 0, 8, 4, 4, P.flame, 3.4).b(0.4, 4, 0, 5.4, 4, 3.4, P.flame, 4.4).b(-0.6, 8, 0, 3.4, 3.4, 2.6, P.flameY, 5).b(0.6, 11.4, 0, 1.6, 2.6, 1.6, 0xfff0b0, 6).b(-3.4, 4, 0, 1.6, 3, 1.6, P.flame, 3).b(3.6, 4, 0, 1.4, 2, 1.4, P.red, 3); });
def('i:burst', (v) => { v.b(0, 4, 0, 5, 5, 5, P.flameY, 6); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; v.b(Math.cos(a) * 5.6, 6.4 + Math.sin(a) * 5.6, 0, 2.4, 2.4, 2, P.flame, 4).b(Math.cos(a + 0.5) * 8, 6.4 + Math.sin(a + 0.5) * 8, 0, 1.2, 1.2, 1, P.red, 3); } });
def('i:scythe', (v) => { v.b(-2, 0, 0, 1.4, 15, 1.4, P.woodD).b(1, 13, 0, 6, 2, 1, P.steel).b(4.6, 11.4, 0, 3.4, 2, 1, P.steel).b(6.6, 9, 0, 1.6, 3, 1, P.snow).b(-2, 12.4, 0, 2.4, 2.4, 2, P.purple, 3); });
def('i:star', (v) => { v.b(0, 4, 0, 4.4, 4.4, 2, 0xfff4c0, 6).b(0, 8.4, 0, 2, 4, 1.4, P.flameY, 5).b(0, 0, 0, 2, 4, 1.4, P.flameY, 5).sym(4.2, 5.2, 0, 4, 2, 1.4, P.flameY, 5).b(0, 12.4, 0, 1, 2, 1, P.flame, 4).b(0, -2, 0, 1, 2, 1, P.flame, 4).sym(7, 5.7, 0, 1.6, 1, 1, P.flame, 4); });
def('i:tower', (v) => { v.b(0, 0, 0, 9, 2, 9, P.stoneD).b(0, 2, 0, 7, 8, 7, P.stone).b(0, 10, 0, 9, 1.6, 9, P.stoneL); for (const [x, z] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]]) v.b(x, 11.6, z, 2, 2, 2, P.stoneL); v.b(0, 4, 3.6, 2, 3.4, 0.4, P.warm, 4); });
def('i:feather', (v) => { v.b(0, 0, 0, 0.8, 4, 0.8, P.cream); for (let i = 0; i < 6; i++) v.b(0.4 + i * 0.3, 3 + i * 1.8, 0, 5 - Math.abs(i - 2.5) * 1.2, 1.8, 1, i % 2 ? P.snow : 0xbfe0ff); v.b(2.6, 14, 0, 1.4, 1.4, 1, P.cyan, 3); });
def('i:parry', (v) => { v.b(-3, 0, 0, 1.6, 3, 1.6, P.wood).b(-3, 3, 0, 5, 1, 2, P.gold).b(-3, 4, 0, 1.8, 9, 1, P.steel).b(2.6, 3, 0.6, 6, 7, 1.4, P.tunic).b(2.6, 5.4, 1.4, 2, 2.4, 1, P.gold).b(-0.4, 9.4, 0.8, 1.4, 1.4, 1.4, 0xfff0b0, 6); });
def('i:eye', (v) => { v.b(0, 3, 0, 11, 6, 1.6, P.snow).b(0, 1.6, 0, 7, 1.4, 1.6, P.cream).b(0, 9, 0, 7, 1.4, 1.6, P.cream).b(0, 3.6, 0.6, 4.4, 4.8, 1.2, P.cyan, 2.4).b(0, 5, 1.1, 1.8, 2.2, 1.2, P.dark); });
def('i:flask', (v) => { v.b(0, 0, 0, 7, 2, 5, 0x4a8a6a).b(0, 2, 0, 8, 4.4, 6, P.flame, 2.4).b(0, 6.4, 0, 6, 1.6, 4.4, 0x4a8a6a).b(0, 8, 0, 2.6, 3, 2.6, 0x6ab08a).b(0, 11, 0, 3.2, 1, 3.2, P.wood).b(0, 12, 0, 1, 1.6, 1, P.flameY, 5); });
def('i:paint', (v) => { v.b(0, 0, 0, 8, 5, 6, P.woodD).b(0, 5, 0, 7, 0.8, 5, P.red, 2.2).b(4, 4, 2, 1.2, 9, 1.2, P.woodL).b(4, 13, 2, 1.8, 2.4, 1.8, P.red, 2.6).b(-2, 5.8, 1, 1.4, 0.6, 1.4, P.flameY, 3); });
def('i:skull', (v) => { v.b(0, 3, 0, 8, 7, 7, P.bone).b(0, 0.6, 0.6, 5, 2.6, 5, P.boneD).sym(2, 5.4, 3.5, 2, 2.4, 0.5, P.dark).sym(2, 6, 3.6, 0.9, 0.9, 0.5, P.red, 5).b(0, 3.6, 3.6, 1.2, 1.4, 0.4, P.dark); for (const x of [-1.6, 0, 1.6]) v.b(x, 0.6, 3.2, 1, 1.4, 0.4, P.bone); });
def('i:bellows', (v) => { v.b(0, 2, 0, 9, 2, 6, P.wood).b(0, 4, 0, 8, 3, 5, 0x8a4a3a).b(0, 7, 0, 9, 2, 6, P.woodL).b(6, 4.4, 0, 3.4, 1.6, 1.6, P.iron).b(8.6, 4.4, 0, 2, 2.4, 2.4, P.flame, 5).b(10.6, 5.4, 0, 1.4, 1.6, 1.4, P.flameY, 5).b(-5, 7.6, 0, 2.6, 1, 1.6, P.woodD); });
def('i:candle', (v) => { v.b(0, 0, 0, 6, 1.2, 6, P.goldD).b(0, 1.2, 0, 3.4, 8, 3.4, P.cream).b(1.2, 6.4, 1.4, 1, 3, 1, P.snow).b(0, 9.2, 0, 0.6, 1.2, 0.6, P.dark).b(0, 10.4, 0, 1.8, 2.4, 1.8, P.flameY, 6).b(0, 12.8, 0, 1, 1.6, 1, P.flame, 5); });
def('i:heart', (v) => { v.sym(2.6, 7, 0, 5, 4.4, 3, P.red, 2.4).b(0, 4, 0, 9, 3.4, 3, P.red, 2.2).b(0, 2, 0, 6, 2, 3, 0xd0302a, 2).b(0, 0, 0, 2.6, 2, 3, 0xb02020, 2).b(-3, 9.4, 1.6, 1.6, 1.4, 0.4, 0xffc0b0, 4); });
def('i:thorn', (v) => { v.b(0, 0, 0, 2, 12, 2, 0x4a7a3a).b(2.6, 3, 0, 3.4, 1.4, 1.4, P.bone).b(-2.6, 6, 0, 3.4, 1.4, 1.4, P.bone).b(2.6, 9, 0, 3.4, 1.4, 1.4, P.bone).b(0, 12, 0, 1.2, 2.4, 1.2, P.bone).b(-2.2, 1.6, 0.6, 2.4, 1.2, 1.2, 0x5f9a48).b(0, 5, 1.4, 1.2, 1.2, 2, P.bone); });
def('i:fog', (v) => { v.b(0, 2, 0, 11, 3, 4, 0x7a7f9a).b(-2, 5, 0.4, 7, 3, 4, 0x9aa0bc).b(3, 7.4, 0, 6, 2.6, 3.4, 0x7a7f9a).b(-1, 9.4, 0.4, 3, 2, 3, 0xb4bad2).sym(2.4, 3.4, 2.2, 1.2, 1.2, 0.4, P.cyan, 3); });
def('i:coin', (v) => { v.b(0, 1, 0, 8, 10, 1.6, P.gold).b(0, 0, 0, 5, 12, 1.6, P.goldD).b(0, 3.4, 0.4, 2, 5.4, 1.4, 0xfff0b0, 2.6).b(0, 3.4, 0.4, 4.4, 1.4, 1.4, 0xfff0b0, 2.2); });
def('i:crown', (v) => { v.b(0, 2, 0, 10, 3, 7, P.gold); for (const x of [-4, 0, 4]) v.b(x, 5, 0, 2, 3.4, 7, P.gold).b(x, 8.4, 0, 1.4, 1.4, 1.4, P.purple, 5); v.b(0, 3, 3.6, 2, 1.4, 0.4, P.red, 4); });
def('i:drop', (v) => { v.b(0, 0, 0, 6, 3, 3, 0x3a8ae0, 1.8).b(0, 3, 0, 8, 4, 3, 0x4aa8ff, 2).b(0, 7, 0, 5, 2.6, 3, 0x4aa8ff, 2).b(0, 9.6, 0, 3, 2.4, 2.4, 0x7fc8ff, 2.4).b(0, 12, 0, 1.4, 2, 1.4, 0xbfe4ff, 3).b(-2, 5.4, 1.6, 1.4, 2, 0.4, 0xe8f6ff, 4); });
def('i:bolt', (v) => { const c = 0xc9a0ff; v.b(2, 10, 0, 5, 3.4, 1.6, c, 4).b(0.4, 7, 0, 4.4, 3.2, 1.6, 0xe6d4ff, 5).b(1.6, 4.4, 0, 6, 2.8, 1.6, c, 4).b(-1, 2, 0, 3.4, 2.6, 1.6, 0xe6d4ff, 5).b(-2.4, -0.4, 0, 1.8, 2.6, 1.4, c, 4).b(4.4, 13.2, 0, 2.4, 1.6, 1.4, c, 3); });
def('i:flake', (v) => { const c = 0x9fe8ff, w = 0xe8fbff; v.b(0, 5, 0, 3, 3, 1.6, w, 5).b(0, 0, 0, 1.4, 13, 1.2, c, 3.4).b(0, 5.8, 0, 13, 1.4, 1.2, c, 3.4); for (const [x, y] of [[-3.4, 2.4], [3.4, 2.4], [-3.4, 9.2], [3.4, 9.2]]) v.b(x, y, 0, 1.8, 1.8, 1.2, c, 3); for (const [x, y] of [[0, 12.4], [0, -0.8], [-6.4, 5.6], [6.4, 5.6]]) v.b(x, y, 0, 2.6, 1.4, 1.2, w, 4); });
def('i:wave', (v) => { v.b(0, 0, 0, 13, 3, 4, 0x2a6ac0, 1.4).b(-1, 3, 0, 10, 3, 4, 0x3a8ae0, 1.8).b(-3, 6, 0, 6, 2.6, 4, 0x4aa8ff, 2.2).b(-5.4, 8.4, 0, 3, 2.4, 4, 0x7fc8ff, 2.6).b(-3.2, 10.4, 0, 3.4, 1.4, 4, 0xe8f6ff, 4).b(-0.6, 9, 0, 2, 1.4, 4, 0xe8f6ff, 4).b(4.6, 3, 1, 2, 1.2, 2, 0xe8f6ff, 3); });
def('i:cloud', (v) => { v.b(0, 6, 0, 12, 4, 5, 0x6a7088).b(-2.4, 9.4, 0, 6, 3, 4.4, 0x8a90aa).b(3, 9, 0, 5, 2.4, 4, 0x7a809a).b(0, 5.4, 0.4, 9, 1, 4.6, 0x4a5068); for (const [x, y] of [[-3.4, 2.6], [0, 1], [3.4, 2.8], [-1.6, -1], [2, -1.2]]) v.b(x, y, 1, 1, 2.2, 1, 0x7fc8ff, 3.4); });
def('i:barrel', (v) => { v.b(0, 0, 0, 7, 10, 7, P.woodD).b(0, 1.6, 0, 7.6, 1.2, 7.6, P.iron).b(0, 7.2, 0, 7.6, 1.2, 7.6, P.iron).b(0, 10, 0, 5, 0.8, 5, 0x2a2018).b(0, 10.4, 0, 3.4, 0.6, 3.4, 0xd9a92c, 2).b(3.9, 3.4, 1, 0.6, 3.4, 2, 0xd9a92c, 1.6).b(3.9, 1.6, 2, 0.6, 2, 1.2, 0xd9a92c, 1.6).b(5.4, 0, 2.4, 3.4, 0.5, 3, 0xd9a92c, 1.4); });
def('i:knife', (v) => { v.b(0, 0, 0, 1.8, 3.6, 1.8, P.woodD).b(0, 3.6, 0, 5, 1.1, 2, P.gold).b(0, 4.7, 0, 2.2, 6.4, 0.9, P.steel).b(0, 11.1, 0, 1.2, 1.8, 0.8, P.snow).b(0.6, 4.7, 0.5, 0.5, 6, 0.2, P.snow); });
def('i:bones', (v) => { v.b(0, 0, 1.6, 11, 1.6, 1.6, P.bone).sym(5.2, 0, 1.6, 1.4, 2.4, 2.4, P.boneD).b(1, 0.2, -2, 1.6, 1.4, 9, P.boneD).b(-0.6, 1.6, 0, 6.4, 5.2, 5.6, P.bone).b(-0.6, 0.9, 2.2, 3.6, 1.4, 1.2, P.boneD).sym(2, 3.4, 2.8, 1.6, 1.8, 0.4, P.dark).b(-0.6, 2.4, 2.9, 1, 1, 0.3, P.dark); });
def('i:hood', (v) => { v.b(0, 0, 0, 9, 7, 8, 0x2a2438).b(0, 7, 0, 7, 3, 7, 0x3a3350).b(0, 10, -0.6, 4, 2, 5, 0x2a2438).b(0, 2, 3.8, 5, 4.4, 0.6, P.dark).sym(1.2, 4, 4.2, 1, 1, 0.3, 0xc9a0ff, 4); });
def('i:helm', (v) => { v.b(0, 0, 0, 9, 7, 8, P.steelD).b(0, 7, 0, 7, 2.4, 6.4, P.steel).b(0, 9.4, 0, 1.4, 2.4, 5, P.red).b(0, 2.6, 4, 6, 1.4, 0.5, P.dark).b(0, 0, 4, 1.4, 5, 0.6, P.steel); });
def('i:boot', (v) => { v.b(0, 0, 1.6, 5, 3, 9, P.boot).b(0, 3, -1.4, 4.6, 7, 4.4, 0x5a4030).b(0, 9.4, -1.4, 5.4, 1.4, 5, P.gold).b(0, -0.6, 1.6, 5.4, 0.8, 9.4, P.dark); });
def('i:hourglass', (v) => { v.b(0, 0, 0, 7, 1.4, 7, P.gold).b(0, 10.6, 0, 7, 1.4, 7, P.gold).b(0, 1.4, 0, 5, 3, 5, 0xbfe8ff).b(0, 4.4, 0, 2, 3.2, 2, 0xbfe8ff).b(0, 7.6, 0, 5, 3, 5, 0xbfe8ff).b(0, 1.4, 0, 4, 2, 4, P.flameY, 1.5).sym(3, 1.4, 3, 0.8, 9.2, 0.8, P.woodD).sym(3, 1.4, -3, 0.8, 9.2, 0.8, P.woodD); });
def('i:bell', (v) => { v.b(0, 0, 0, 1.6, 1.6, 1.6, P.goldD).b(0, 1.6, 0, 8, 2, 8, P.goldD).b(0, 3.6, 0, 6.4, 5, 6.4, P.gold).b(0, 8.6, 0, 4, 2, 4, P.gold).b(0, 10.6, 0, 1.4, 2, 1.4, P.woodD).b(1.2, 4.6, 3.3, 1.2, 3, 0.3, P.flameY, 1.4); });
// more card art, so that fewer cards share a picture
def('i:wall', (v) => { v.b(0, 0, 0, 13, 7, 4, P.stone).b(0, 7, 0, 13, 1, 4.6, P.stoneL).b(0, 0, 2.1, 3, 4.4, 0.3, P.woodD); for (const x of [-5.2, -1.7, 1.7, 5.2]) v.b(x, 8, 0, 2.2, 2.4, 4.6, P.stoneL); });
def('i:tomb', (v) => { v.b(0, 0, 0, 12, 2, 7, P.stoneD).b(0, 2, 0, 10, 4, 5.6, P.stone).b(0, 6, 0, 10.6, 1.2, 6.2, P.stoneL).b(0, 3, 2.85, 0.6, 2.6, 0.2, 0xa8c070, 3).b(-2, 7.2, 0, 2.4, 0.3, 1.2, 0xa8c070, 2.4); });
def('i:fist', (v) => { v.b(0, 0, 0, 5, 5, 5, P.stoneD).b(0, 5, 0, 8, 6, 7, P.stone).b(0, 11, 1, 8, 2, 5, P.stoneL).b(4.6, 6, 1, 1.6, 3.4, 3, P.stoneD).b(0, 7, 3.55, 0.5, 3, 0.2, 0xc8dc9a, 2.4); for (const x of [-3, -1, 1, 3]) v.b(x, 9, 3.6, 1.6, 3, 1.2, P.stoneL); });
def('i:crack', (v) => { v.b(-4, 0, 0, 6, 3, 10, 0x6a705a).b(4.4, 0, 0, 6, 3.6, 10, 0x8a9070).b(0.2, 0, 0, 1.6, 1, 10, 0xffc040, 3).b(-5, 3, 2, 2, 2.4, 2, 0x8a9070).b(5, 3.6, -2, 2.4, 3, 2.4, 0xa8c070); });
def('i:vortex', (v) => { for (let i = 0; i < 14; i++) { const a = i * 0.9, r = 6 - i * 0.36; v.b(Math.cos(a) * r, i * 0.8, Math.sin(a) * r, 2.2, 0.8, 2.2, i % 2 ? 0x7a6ab0 : 0xc9a0ff, i > 8 ? 2 : 0); } });
def('i:totem', (v) => { v.b(0, 0, 0, 5, 1.4, 5, P.stoneD).b(0, 1.4, 0, 2.4, 9, 2.4, P.wood).b(0, 4, 1.25, 1.6, 1.6, 0.3, 0xffe08a, 3).b(0, 7, 1.25, 1.6, 1, 0.3, 0xc9a0ff, 3).b(0, 10.4, 0, 4.4, 1, 4.4, P.iron).b(0, 11.4, 0, 2.6, 2.6, 2.6, 0xc9a0ff, 4); });
def('i:chain', (v) => { v.b(-5, 1, 0, 2.6, 2.6, 2.6, 0xc9a0ff, 3).b(0, 7, 0, 2.6, 2.6, 2.6, 0xffe08a, 4).b(5, 2, 0, 2.6, 2.6, 2.6, 0xc9a0ff, 3).b(-3.4, 3.6, 0, 1, 1, 1, 0xffe08a, 3).b(-2, 5.2, 0, 1, 1, 1, 0xffe08a, 3).b(2, 6, 0, 1, 1, 1, 0xffe08a, 3).b(3.4, 4.4, 0, 1, 1, 1, 0xffe08a, 3); });
def('i:orb', (v) => { v.b(0, 2, 0, 6, 6, 6, 0xc9a0ff, 2.4).b(0, 3, 0, 4, 4, 4.4, 0xffffff, 3).sym(4.6, 4.4, 0, 1.6, 1, 1, 0xffe08a, 3).b(0, 9, 0, 1, 1.6, 1, 0xffe08a, 3).b(0, 0, 0, 1, 1.4, 1, 0xffe08a, 3).b(0, 4.4, 4, 1, 1, 1.4, 0xffe08a, 3); });
def('i:fan', (v) => { for (const i of [-1, 0, 1]) { const y = i ? 0 : 1.6; v.b(i * 3.4, y, 0, 1.2, 2, 1.2, P.woodD).b(i * 3.4, y + 2, 0, 3, 1, 1.6, P.gold).b(i * 3.4, y + 3, 0, 1.6, 8, 0.8, P.steel).b(i * 3.4, y + 11, 0, 0.8, 1.4, 0.8, P.snow); } });
def('i:dice', (v) => { v.b(-2.6, 0, 0, 5, 5, 5, P.bone).b(3, 0, -1, 4, 4, 4, 0xd8d0b8).b(-2.6, 2, 2.55, 1, 1, 0.2, P.dark).b(-4, 3.4, 2.55, 0.8, 0.8, 0.2, P.dark).b(-1.2, 0.8, 2.55, 0.8, 0.8, 0.2, P.dark).b(3, 1.6, 1.05, 0.9, 0.9, 0.2, P.red).b(-2.6, 5, 0, 1, 0.2, 1, P.dark); });
def('i:meteor', (v) => { v.b(2, 0, 0, 6, 6, 6, 0x3a2a26).b(2, 1, 0, 4, 4, 6.2, 0x5a3a30).b(2.4, 0.4, 3.05, 2, 1, 0.2, 0xff7a20, 3).b(-2, 5, 0, 4, 3, 4, 0xff8a2a, 2).b(-5, 8, 0, 3, 2.4, 3, 0xffc040, 2.4).b(-7, 10.4, 0, 1.6, 1.6, 1.6, 0xffe08a, 3); });
def('i:rings', (v) => { [[2, 0xdff4ff, 2.4], [4.4, 0x7fd0ff, 2], [6.8, 0x3a7ab8, 1.2]].forEach(([r, c, g]) => v.b(0, 0, r, 2 * r + 1, 0.8, 1, c, g).b(0, 0, -r, 2 * r + 1, 0.8, 1, c, g).sym(r, 0, 0, 1, 0.8, 2 * r - 1, c, g)); v.b(0, 3, 0, 1.6, 2.4, 1.6, 0x7fd0ff, 2).b(0, 5.4, 0, 0.8, 1.2, 0.8, 0xdff4ff, 2); });
def('i:vine', (v) => { v.b(0, 0, 0, 1.6, 4, 1.6, 0x4a7a3a).b(1.2, 4, 0, 1.6, 3.4, 1.6, 0x4a7a3a).b(0, 7.4, 0, 1.6, 3, 1.6, 0x5a8a3a).b(-1.4, 10.4, 0, 1.6, 2.4, 1.6, 0x5a8a3a).b(1.8, 2, 0, 1.4, 0.8, 0.8, P.bone).b(-0.6, 5.6, 0, 1.4, 0.8, 0.8, P.bone).b(1.6, 8.4, 0, 1.4, 0.8, 0.8, P.bone).b(-1.4, 12.8, 0, 1.4, 1.4, 1.4, 0x9be07a, 3); });
def('i:blood', (v) => { v.b(0, 0, 0, 5, 4, 5, 0xb01c24).b(0, 4, 0, 3.6, 2.6, 3.6, 0xd02a30).b(0, 6.6, 0, 2, 2, 2, 0xd02a30).b(0, 8.6, 0, 1, 1.4, 1, 0xff5a4a).b(-1.2, 2.4, 2.55, 1, 1.4, 0.2, 0xff9a8a); });
def('i:sign', (v) => { v.b(0, 0, 0, 1.6, 12, 1.6, P.woodD).b(2.6, 8.4, 0, 6, 2.4, 1, P.woodL).b(-2.6, 5, 0, 6, 2.4, 1, P.wood).b(5.8, 8.9, 0, 1, 1.4, 1, P.woodL).b(-5.8, 5.5, 0, 1, 1.4, 1, P.wood).b(0, 0, 0, 5, 0.8, 4, 0x4a7d44); });
def('i:prism', (v) => { v.b(0, 0, 0, 6, 2, 6, P.iron).b(0, 2, 0, 5, 3, 5, 0xdff4ff, 1.2).b(0, 5, 0, 3.4, 3, 3.4, 0xdff4ff, 1.6).b(0, 8, 0, 1.6, 2.4, 1.6, 0xffffff, 2.4).b(5, 3, 0, 3, 0.8, 0.8, 0xff8a3a, 3).b(5, 5, 1.6, 3, 0.8, 0.8, 0x4aa8ff, 3).b(5, 7, -1.6, 3, 0.8, 0.8, 0x9fe8ff, 3).b(-5, 5, 0, 3, 0.8, 0.8, 0xd9a92c, 3); });
def('i:whetstone', (v) => { v.b(0, 0, 0, 10, 2.4, 5, P.stoneD).b(0, 2.4, 0, 9, 1, 4, P.stoneL).b(0, 3.4, 0, 12, 0.8, 1.6, P.steel).b(-6.4, 3.2, 0, 2, 1.2, 2.4, P.gold).b(-8.2, 3.2, 0, 2, 1.2, 1.4, P.woodD).b(3, 4.2, 0.4, 1, 0.6, 0.6, 0xffe08a, 4); });
def('i:drum', (v) => { v.b(0, 0, 0, 8, 6, 8, 0x8a2a20).b(0, 6, 0, 8.6, 1, 8.6, P.bone).b(0, 0, 0, 8.6, 1, 8.6, P.goldD).b(0, 3, 4.05, 1, 3, 0.2, P.gold).b(-3, 7, 1, 1, 5, 1, P.woodL).b(3, 7, -1, 1, 4, 1, P.woodL); });
def('i:potion', (v, c = 0xff5a4a) => { v.b(0, 0, 0, 7, 1, 7, 0x2a3040).b(0, 1, 0, 6.4, 5, 6.4, c, 1.3).b(0, 6, 0, 5, 1, 5, 0xbfe8ff).b(0, 7, 0, 2.6, 2.4, 2.6, 0xbfe8ff).b(0, 9.4, 0, 3.4, 1.2, 3.4, P.woodL).b(-1.7, 3, 3.25, 1, 2, 0.2, 0xffffff, 2); });
def('i:stone', (v) => { v.b(0, 0, 0, 11, 4, 8, 0x6a705a).b(-1, 4, 0, 8, 3.4, 7, 0x8a9070).b(0.6, 7.4, -0.4, 5, 2.6, 5, 0xa8c070).b(-3.4, 4, 3.6, 2, 1.4, 0.5, 0x4a5040).b(2.6, 1.4, 4.1, 3, 1, 0.5, 0x4a5040).b(1.6, 10, -0.4, 2, 1.2, 2, 0xc8dc9a); });
def('i:wind', (v) => { const c = 0xe4ecff, d = 0xa8b8e0; v.b(-1, 9, 0, 9, 1.4, 1.4, c, 2.6).b(4, 10.4, 0, 1.4, 2.6, 1.4, c, 2.6).b(2.4, 12.4, 0, 2.6, 1.2, 1.4, c, 2.6).b(0, 5.6, 0, 12, 1.4, 1.4, d, 2.2).b(6.4, 4, 0, 1.4, 2.8, 1.4, d, 2.2).b(4.6, 2.6, 0, 2.6, 1.2, 1.4, d, 2.2).b(-3, 2.2, 0, 6, 1.4, 1.4, c, 2.6).b(-6.6, 7.4, 0, 2, 1.2, 1.2, d, 2); });

