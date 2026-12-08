// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.
// Adapted from Lanternmarch's world.js (https://github.com/bboxy450/lanternmarch): the terrain, the roads and the path search.

// A land as plain data: terrain, the things standing on it, where its foes wait, and how to walk across it.
// No rendering here (view.js draws it), so `node test/sim.mjs` can generate and walk lands.

import { Rng, fbm, hash2 } from './util.js';
import { ZONES, ORDER } from './data.js';

export const T = { GRASS: 0, ROAD: 1, DIRT: 2, WATER: 3, ROCK: 4, TREES: 5 };
export const passable = (t) => t < 3;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// What stands on the ground. `block`: it fills its tile. `big`: it fills three by two.
export const KINDS = {
  keep: { name: "Wardens' Keep", block: true, big: true, tip: 'Home. Rest here and your wounds close.' },
  merchant: { name: 'Quartermaster', block: true, tip: 'Sells draughts, buys what you do not want, and keeps a crate of things unseen.' },
  gate: { name: 'Waygate', block: true, tip: 'Step through to any land you have reached.' },
  exit: { name: 'The way on', block: true, tip: 'The road to the next land.' },
  chest: { name: 'Chest', block: true, tip: 'Something is in it.' },
  stone: { name: 'Shrine', block: true, tip: 'It lends its strength for a minute.' },
  spring: { name: 'Moonwell', block: true, tip: 'Drink: life and mana are made whole.' },
  camp: { name: 'Campfire', block: true, tip: 'Warm, and nothing more.' },
};

class Heap {
  constructor() { this.d = []; this.i = []; }
  get size() { return this.d.length; }
  push(d, i) { const D = this.d, I = this.i; let k = D.length; D.push(d); I.push(i); while (k > 0) { const p = (k - 1) >> 1; if (D[p] <= d) break; D[k] = D[p]; I[k] = I[p]; k = p; } D[k] = d; I[k] = i; }
  pop() {
    const D = this.d, I = this.i, top = [D[0], I[0]], d = D.pop(), i = I.pop(), n = D.length;
    if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && D[c + 1] < D[c]) c++; if (D[c] >= d) break; D[k] = D[c]; I[k] = I[c]; k = c; } D[k] = d; I[k] = i; }
    return top;
  }
}
// Cheapest walks from one tile over `open(x, y)` tiles, eight ways, never cutting a corner. Stops past `far`.
function walks(z, sx, sy, open, far = Infinity, cost = null) {
  const { W, H } = z, dist = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), heap = new Heap();
  dist[sy * W + sx] = 0; heap.push(0, sy * W + sx);
  while (heap.size) {
    const [d, i] = heap.pop();
    if (d > dist[i] || d > far) continue;
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || !open(nx, ny)) continue;
      if (dx && dy && (!open(x + dx, y) || !open(x, y + dy))) continue;
      const nd = Math.fround(d + (cost ? cost(nx, ny) : 1) * (dx && dy ? 1.41 : 1)), ni = ny * W + nx;
      if (nd < dist[ni]) { dist[ni] = nd; prev[ni] = i; heap.push(nd, ni); }
    }
  }
  return { dist, prev };
}
export const inside = (z, x, y) => x >= 0 && y >= 0 && x < z.W && y < z.H;
export const blocked = (z, x, y) => !inside(z, x, y) || z.block[y * z.W + x] === 1;
// Can a body of radius r stand with its middle at (x, y)?
export const fits = (z, x, y, r = 0.3) => !blocked(z, Math.floor(x - r), Math.floor(y - r)) && !blocked(z, Math.floor(x + r), Math.floor(y - r)) && !blocked(z, Math.floor(x - r), Math.floor(y + r)) && !blocked(z, Math.floor(x + r), Math.floor(y + r));
// Does a thing in flight get from a to b? Rock and trees stop it; water does not.
export function clearShot(z, x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3);
  for (let i = 1; i < n; i++) { const x = Math.floor(x0 + (x1 - x0) * i / n), y = Math.floor(y0 + (y1 - y0) * i / n); if (!inside(z, x, y) || z.type[y * z.W + x] > T.WATER) return false; }
  return true;
}
// The way from (sx, sy) to (tx, ty) as tile middles. A blocked goal is swapped for the open tile nearest it.
export function findPath(z, sx, sy, tx, ty) {
  const { W, H } = z, open = (x, y) => !z.block[y * W + x];
  sx = Math.floor(sx); sy = Math.floor(sy); tx = Math.max(0, Math.min(W - 1, Math.floor(tx))); ty = Math.max(0, Math.min(H - 1, Math.floor(ty)));
  if (!inside(z, sx, sy)) return null;
  const { dist, prev } = walks(z, sx, sy, open);
  let goal = ty * W + tx;
  if (dist[goal] === Infinity) { // nearest reachable tile to the goal
    let best = -1, bd = Infinity;
    for (let y = Math.max(0, ty - 6); y <= Math.min(H - 1, ty + 6); y++) for (let x = Math.max(0, tx - 6); x <= Math.min(W - 1, tx + 6); x++) {
      const i = y * W + x, d = Math.hypot(x - tx, y - ty) + dist[i] * 0.01;
      if (dist[i] < Infinity && d < bd) { bd = d; best = i; }
    }
    if (best < 0) return null;
    goal = best;
  }
  const out = [];
  for (let i = goal; i >= 0 && i !== sy * W + sx; i = prev[i]) out.push({ x: (i % W) + 0.5, y: ((i / W) | 0) + 0.5 });
  return out.reverse();
}
// How far every tile near (x, y) is from it on foot: what foes follow to reach the hero.
export const flowFrom = (z, x, y, far = 20) => walks(z, Math.floor(x), Math.floor(y), (a, b) => !z.block[b * z.W + a], far).dist;

export function footprint(o) {
  if (!KINDS[o.kind].big) return [[o.x, o.y]];
  const out = [];
  for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) out.push([o.x + dx, o.y + dy]);
  return out;
}

// Build a land. One seed always gives one land.
export function genZone(key, seed, depth = 0) {
  const def = ZONES[key], home = !!def.safe, W = home ? 28 : 58, H = home ? 24 : 58, rng = new Rng((seed ^ (ORDER.indexOf(key) + 2) * 0x9e3779b1) >>> 0);
  const type = new Uint8Array(W * H), height = new Float32Array(W * H), block = new Uint8Array(W * H), idx = (x, y) => y * W + x;
  const z = { key, name: def.name, look: def.look, safe: home, W, H, type, height, block, objects: [], packs: [], boss: null, lvl: def.lvl + depth * 26 };
  const s1 = rng.int(1e6), s2 = rng.int(1e6);
  const [water, rock, trees, dirt] = def.land || [0.2, 0.74, 0.7, 0.3];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
    const e = fbm(x / 9, y / 9, s1, 4), m = fbm(x / 6 + 40, y / 6 + 40, s2, 3);
    let t = T.GRASS;
    if (e < water) t = T.WATER; else if (e > rock) t = T.ROCK; else if (m > trees) t = T.TREES; else if (m < dirt) t = T.DIRT;
    if (edge < 2) t = edge === 0 || hash2(x, y, s1) < 0.7 ? (home ? T.TREES : T.ROCK) : t; // a rim, so nothing walks off the slab
    if (home && edge >= 2 && t !== T.DIRT) t = edge < 4 && hash2(x, y, s2) < 0.5 ? T.TREES : T.GRASS;
    type[idx(x, y)] = t; height[idx(x, y)] = t === T.ROCK ? Math.max(e, 0.72) : e;
  }
  const clear = (cx, cy, r) => { for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (x > 1 && y > 1 && x < W - 2 && y < H - 2 && Math.hypot(x - cx, y - cy) <= r + 0.5) { type[idx(x, y)] = T.GRASS; height[idx(x, y)] = 0.5; } };
  const flip = ORDER.indexOf(key) % 2 === 1;
  const start = home ? { x: 14, y: 12 } : { x: flip ? W - 8 : 7, y: H - 8 }, end = home ? { x: 14, y: 20 } : { x: flip ? 8 : W - 9, y: 8 };
  clear(start.x, start.y, home ? 8 : 4); clear(end.x, end.y, home ? 2 : 6);
  // the road: cheapest over the raw land through two bends, so it winds
  const stops = home ? [start, end] : [start, { x: rng.range(14, W - 15), y: rng.range(H >> 1, H - 14) }, { x: rng.range(14, W - 15), y: rng.range(12, H >> 1) }, end];
  const roadCost = (x, y) => { const t = type[idx(x, y)]; return (x < 2 || y < 2 || x > W - 3 || y > H - 3 ? 30 : 0) + (t === T.ROAD ? 0.35 : t === T.WATER ? 9 : t === T.ROCK ? 8 : t === T.TREES ? 3 : 1) + hash2(x, y, s1) * 1.5; };
  for (let k = 0; k + 1 < stops.length; k++) {
    const { prev } = walks(z, stops[k].x, stops[k].y, () => true, Infinity, roadCost);
    for (let i = idx(stops[k + 1].x, stops[k + 1].y); i >= 0; i = prev[i]) {
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) { const j = i + dx + dy * W; if (type[j] !== T.ROAD) { type[j] = dx || dy ? (passable(type[j]) ? type[j] : T.DIRT) : T.ROAD; height[j] = Math.min(0.58, Math.max(0.42, height[j])); } }
    }
  }
  for (let i = 0; i < W * H; i++) block[i] = passable(type[i]) ? 0 : 1;
  z.spawn = { x: start.x + 0.5, y: start.y + 0.5 };

  let reach = walks(z, start.x, start.y, (x, y) => !block[idx(x, y)]).dist;
  const add = (o) => { o.id = z.objects.length; z.objects.push(o); if (KINDS[o.kind].block) for (const [x, y] of footprint(o)) { block[idx(x, y)] = 1; if (!passable(type[idx(x, y)])) type[idx(x, y)] = T.GRASS; } return o; };
  const free = (x, y, gap) => x > 2 && y > 2 && x < W - 3 && y < H - 3 && reach[idx(x, y)] < Infinity && !block[idx(x, y)] && Math.hypot(x - start.x, y - start.y) > 1.5 && !z.objects.some((o) => Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < gap);
  const near = (cx, cy, r, gap = 2) => { for (let n = 0; n < 400; n++) { const x = cx + rng.range(-r, r), y = cy + rng.range(-r, r); if (free(x, y, gap) && type[idx(x, y)] !== T.ROAD) return { x, y }; } return null; };
  const anywhere = (gap, far) => { for (let n = 0; n < 3000; n++) { const x = rng.int(W), y = rng.int(H); if (free(x, y, gap) && reach[idx(x, y)] > far && type[idx(x, y)] !== T.ROAD) return { x, y }; } return null; };

  if (home) {
    add({ kind: 'keep', x: 14, y: 8 }); add({ kind: 'merchant', x: 8, y: 12 }); add({ kind: 'gate', x: 20, y: 12 }); add({ kind: 'camp', x: 11, y: 15 }); add({ kind: 'exit', x: end.x, y: end.y, to: 'vale' });
    return z;
  }
  const gate = near(start.x, start.y, 3); if (gate) add({ kind: 'gate', ...gate });
  const next = ORDER[ORDER.indexOf(key) + 1] || 'keep';
  add({ kind: 'exit', x: end.x, y: end.y - 2, to: next });
  if (def.boss) z.boss = { x: end.x + 0.5, y: end.y + 1.5, key: def.boss };
  for (let i = 0; i < 6; i++) { const p = anywhere(4, 10); if (p) add({ kind: 'chest', ...p }); }
  for (let i = 0; i < 3; i++) { const p = anywhere(5, 12); if (p) add({ kind: 'stone', ...p, stat: rng.pick(['atk', 'def', 'lore']) }); }
  for (let i = 0; i < 2; i++) { const p = anywhere(5, 14); if (p) add({ kind: 'spring', ...p }); }
  reach = walks(z, start.x, start.y, (x, y) => !block[idx(x, y)]).dist; // the things just placed are walls now
  // packs: on the road every so often, so the way on is always contested, and scattered over the rest
  const far = (x, y, d) => Math.hypot(x - start.x, y - start.y) > d && Math.hypot(x - end.x, y - end.y) > 7 && !z.packs.some((p) => Math.hypot(p.x - x, p.y - y) < 6);
  const pack = (x, y) => { const keys = rng.pick(def.groups).flatMap((k) => Array.from({ length: rng.range(1, 2) }, () => k)); z.packs.push({ x: x + 0.5, y: y + 0.5, keys, champ: rng.chance(0.14 + 0.05 * depth) }); };
  const road = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (type[idx(x, y)] === T.ROAD && reach[idx(x, y)] < Infinity) road.push([x, y]);
  road.sort((a, b) => reach[idx(a[0], a[1])] - reach[idx(b[0], b[1])]);
  for (const [x, y] of road) if (far(x, y, 9) && !block[idx(x, y)]) pack(x, y);
  for (let n = 0; n < 4000 && z.packs.length < 26; n++) { const x = rng.int(W), y = rng.int(H); if (reach[idx(x, y)] < Infinity && !block[idx(x, y)] && far(x, y, 10)) pack(x, y); }
  return z;
}
