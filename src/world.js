// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// The adventure map as plain data: terrain, things standing on it, movement and days.
// No rendering here (worldview.js draws it), so `node test/sim.mjs` can generate and walk maps.

import { Rng, fbm, hash2 } from './util.js';
import { SLOTS, RELICS, GROUPS, BIOMES, LAIRS, ENCHANTS, POTIONS, POTION_SLOTS, rollPotions, enchantsFor, rollEnchants, HEROES, HERALDS, HERALD_RELICS, BOONS, SKILLS, BUILDINGS, CARDS, xpToNext, rollCards, rollRelics } from './data.js';

export const T = { GRASS: 0, ROAD: 1, DIRT: 2, WATER: 3, ROCK: 4, TREES: 5 };
export const W = 72, H = 54;
export const passable = (t) => t < 3;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const idx = (x, y) => y * W + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

// What each kind of map object is. `block`: you stop beside it. `foot`: extra tiles it stands on.
export const KINDS = {
  keep: { name: 'Wardens\' Keep', block: true, big: true, tip: 'Home. Rest, trade and study.' },
  citadel: { name: 'The Hollow Throne', block: true, big: true, tip: 'The Gloom King waits. Sealed by three sigils.' },
  lair: { name: 'Sigil Warden', block: true, zoc: true, tip: 'A sigil warden. Its sigil breaks the seal.' },
  stack: { name: 'Foes', block: true, zoc: true, tip: '' },
  gold: { name: 'Gold', tip: 'A pile of coins.' },
  chest: { name: 'Chest', tip: 'Gold, or something better.' },
  camp: { name: 'Campfire', block: true, tip: 'Rest here once to heal.' },
  forge: { name: 'Rune Forge', block: true, tip: 'Upgrade one card. Once.' },
  purge: { name: 'Still Pool', block: true, tip: 'Remove one card from your deck. Once.' },
  mine: { name: 'Gold Mine', block: true, tip: 'Claim it for gold every day.' },
  altar: { name: 'Relic Altar', block: true, tip: 'A relic rests here.' },
  merchant: { name: 'Wandering Merchant', block: true, tip: 'Cards and relics for gold.' },
  tower: { name: 'Watchtower', block: true, tip: 'Climb it to see far.' },
  house: { name: 'Strange House', block: true, tip: 'Someone, or something, is home.' },
  stone: { name: 'Standing Stone', block: true, tip: 'Old wardens left their craft in it. It teaches once.' },
  gate: { name: 'Waygate', block: true, tip: 'Step through to any other waygate you have found.' },
  archive: { name: 'Sunken Archive', block: true, tip: 'Rare cards, for whoever gets past what guards them.' },
  spring: { name: 'Moonwell', block: true, tip: 'Drink once a week: your health mends a little and the day starts over.' },
  circle: { name: 'Rune Circle', block: true, tip: 'Old stones that still remember how to write on a card. They will do it once.' },
  rival: { name: 'Herald', block: true, zoc: true, tip: 'A rival hero of the Gloom. It rides, gathers and hunts as you do.' },
};

// A binary heap of [cost, tile] pairs, for the path searches below.
class Heap {
  constructor() { this.d = []; this.i = []; }
  get size() { return this.d.length; }
  push(d, i) {
    const D = this.d, I = this.i; let k = D.length; D.push(d); I.push(i);
    while (k > 0) { const p = (k - 1) >> 1; if (D[p] <= d) break; D[k] = D[p]; I[k] = I[p]; k = p; }
    D[k] = d; I[k] = i;
  }
  pop() {
    const D = this.d, I = this.i, top = [D[0], I[0]], d = D.pop(), i = I.pop(), n = D.length;
    if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && D[c + 1] < D[c]) c++; if (D[c] >= d) break; D[k] = D[c]; I[k] = I[c]; k = c; } D[k] = d; I[k] = i; }
    return top;
  }
}
// Cheapest paths from one tile. `expand(x, y, d, relax)` calls relax(nx, ny, cost) for each way on from a tile.
function paths(sx, sy, expand) {
  const dist = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), heap = new Heap();
  dist[idx(sx, sy)] = 0; heap.push(0, idx(sx, sy));
  while (heap.size) {
    const [d, i] = heap.pop();
    if (d > dist[i]) continue;
    expand(i % W, (i / W) | 0, d, (nx, ny, c) => { const ni = idx(nx, ny), nd = Math.fround(d + c); if (nd < dist[ni]) { dist[ni] = nd; prev[ni] = i; heap.push(nd, ni); } });
  }
  return { dist, prev };
}
// Four-way paths where `cost(x, y)` is the price of stepping onto a tile.
const dijkstra = (cost, sx, sy) => paths(sx, sy, (x, y, d, relax) => {
  for (let k = 0; k < 4; k++) { const nx = x + DIRS[k][0], ny = y + DIRS[k][1]; if (inside(nx, ny)) { const c = cost(nx, ny); if (c < Infinity) relax(nx, ny, c); } }
});

// Where each region and its landmark sits, as fractions of the map. The Keep is in the vale, the
// Hollow Throne in the hollow; every other region holds a sigil warden (BIOMES[..].lair).
export const BIOME_KEYS = Object.keys(BIOMES);
const CENTERS = { vale: [0.11, 0.85], mire: [0.17, 0.25], barrow: [0.46, 0.82], ash: [0.46, 0.43], frost: [0.85, 0.77], storm: [0.63, 0.14], hollow: [0.92, 0.1] };
const ROADS = [['vale', 'barrow'], ['vale', 'mire'], ['mire', 'ash'], ['barrow', 'ash'], ['barrow', 'frost'], ['ash', 'frost'], ['ash', 'storm'], ['mire', 'storm'], ['storm', 'hollow'], ['frost', 'hollow']];
// How the land lies in each region: below `water` it floods, above `rock` it is mountain; `trees` and `dirt` split the rest.
const LAND = { vale: [0.33, 0.67, 0.58, 0.36], mire: [0.41, 0.74, 0.52, 0.3], barrow: [0.3, 0.68, 0.7, 0.5], ash: [0.34, 0.61, 0.72, 0.54], frost: [0.34, 0.66, 0.6, 0.3], storm: [0.3, 0.6, 0.68, 0.42], hollow: [0.31, 0.64, 0.74, 0.52] };
export const biomeAt = (world, x, y) => BIOME_KEYS[world.biome[idx(x, y)]];

// A map must have room to play in. Poor rolls are thrown back and rolled again from the next seed in a
// fixed sequence, so one seed always gives one map.
const NEED = { stack: 34, camp: 9, altar: 6, mine: 5, merchant: 3, rival: 3, house: 12, tower: 5, gate: 5, stone: 4, spring: 4, archive: 3, circle: 5 };
export function genWorld(seed) {
  for (let k = 0; ; k++) {
    const w = roll(seed, (seed + k * 7919) >>> 0);
    const n = (kind) => w.objects.filter((o) => !o.gone && o.kind === kind).length;
    if (k >= 40 || (!w.broken && Object.entries(NEED).every(([kind, min]) => (kind === 'rival' ? n(kind) === min : n(kind) >= min)))) return w;
  }
}

function roll(seed, rolled) {
  const rng = new Rng(rolled);
  const type = new Uint8Array(W * H), height = new Float32Array(W * H), occ = new Int16Array(W * H).fill(-1), biome = new Uint8Array(W * H);
  const s1 = rng.int(1e6), s2 = rng.int(1e6), s3 = rng.int(1e6);
  const j = (n) => rng.range(-n, n);
  const centers = Object.fromEntries(BIOME_KEYS.map((k) => [k, { x: Math.round(CENTERS[k][0] * W) + j(2), y: Math.round(CENTERS[k][1] * H) + j(2) }]));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // the region is the nearest centre, with the border bent by noise; the hollow is kept small
    let best = 0, bd = Infinity;
    BIOME_KEYS.forEach((k, i) => { const d = Math.hypot(x - centers[k].x, y - centers[k].y) * (k === 'hollow' ? 1.7 : 1) + (fbm(x / 8 + i * 31, y / 8, s3, 3) - 0.5) * 16; if (d < bd) { bd = d; best = i; } });
    biome[idx(x, y)] = best;
    const [water, rock, trees, dirt] = LAND[BIOME_KEYS[best]];
    const e = fbm(x / 9, y / 9, s1, 4), m = fbm(x / 6 + 40, y / 6 + 40, s2, 3);
    let t = T.GRASS;
    if (e < water) t = T.WATER; else if (e > rock) t = T.ROCK; else if (m > trees) t = T.TREES; else if (m < dirt) t = T.DIRT;
    type[idx(x, y)] = t;
    height[idx(x, y)] = e;
  }

  const sites = { vale: { x: 6 + j(1), y: H - 6 + j(1) }, hollow: { x: W - 7 + j(1), y: 6 + j(1) } };
  for (const k of BIOME_KEYS) if (BIOMES[k].lair) sites[k] = centers[k];
  const clear = (cx, cy, r) => {
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (inside(x, y) && Math.hypot(x - cx, y - cy) <= r + 0.5) {
      type[idx(x, y)] = T.GRASS; height[idx(x, y)] = 0.5;
    }
  };
  for (const k in sites) clear(sites[k].x, sites[k].y, k === 'vale' || k === 'hollow' ? 3 : 2);

  // Roads: cheapest route over the raw terrain, so they wind through passes and along shores.
  const roadCost = (x, y) => {
    const t = type[idx(x, y)];
    const edge = x < 1 || y < 1 || x > W - 2 || y > H - 2 ? 6 : 0;
    return edge + (t === T.ROAD ? 0.35 : t === T.WATER ? 9 : t === T.ROCK ? 8 : t === T.TREES ? 3 : 1) + hash2(x, y, s1) * 1.5;
  };
  for (const [a, b] of ROADS) {
    const { prev } = dijkstra(roadCost, sites[a].x, sites[a].y);
    for (let i = idx(sites[b].x, sites[b].y); i >= 0; i = prev[i]) { type[i] = T.ROAD; height[i] = Math.min(0.58, Math.max(0.42, height[i])); }
  }

  const world = { seed, type, height, occ, biome, objects: [], sites };
  const add = (o) => { o.id = world.objects.length; o.rank = BIOMES[BIOME_KEYS[biome[idx(o.x, o.y)]]].rank; world.objects.push(o); return o; }; // a thing is as hard as the land it stands in
  const stamp = (o) => { for (const [x, y] of footprint(o)) if (inside(x, y)) { occ[idx(x, y)] = o.id; if (!passable(type[idx(x, y)])) type[idx(x, y)] = T.GRASS; } };

  const keep = add({ kind: 'keep', ...sites.vale });
  const citadel = add({ kind: 'citadel', ...sites.hollow });
  stamp(keep); stamp(citadel);
  world.start = { x: keep.x, y: keep.y + 1 };
  type[idx(world.start.x, world.start.y)] = T.ROAD;
  for (const k of BIOME_KEYS) if (BIOMES[k].lair) stamp(add({ kind: 'lair', key: BIOMES[k].lair, ...sites[k], group: GROUPS[BIOMES[k].lair][0], tier: 4 }));
  // The king stands at his gate. He is the citadel's guard.
  citadel.group = GROUPS.king[0];

  // Foes can be beaten, so they do not count as walls here; buildings do.
  const walk = (x, y) => {
    if (!passable(type[idx(x, y)])) return Infinity;
    const o = world.objects[occ[idx(x, y)]];
    return !o || KINDS[o.kind].zoc ? 1 : Infinity;
  };
  let { dist } = dijkstra(walk, world.start.x, world.start.y);
  // The region decides how dangerous a place is, and who lives there.
  const tierAt = (x, y) => BIOMES[biomeAt(world, x, y)].tier;
  const free = (x, y, gap) => {
    if (!inside(x, y) || x < 1 || y < 1 || x > W - 2 || y > H - 2) return false;
    if (dist[idx(x, y)] === Infinity || occ[idx(x, y)] >= 0) return false;
    for (const o of world.objects) if (Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < (o.kind === 'keep' || o.kind === 'citadel' ? Math.max(gap, 4) : gap)) return false;
    return true;
  };
  const group = (x, y) => rng.pick(BIOMES[biomeAt(world, x, y)].groups);

  // A waygate by the Keep and one near every warden: the long roads only have to be ridden once.
  for (const k in sites) if (k !== 'hollow') {
    for (let tries = 0; tries < 300; tries++) {
      const x = sites[k].x + rng.range(-6, 6), y = sites[k].y + rng.range(-6, 6);
      if (Math.max(Math.abs(x - sites[k].x), Math.abs(y - sites[k].y)) < 3 || !free(x, y, 3) || type[idx(x, y)] === T.ROAD) continue;
      stamp(add({ kind: 'gate', x, y, tier: tierAt(x, y) })); break;
    }
  }

  // Foes on the roads, every few steps, so the way forward is always contested.
  const roadTiles = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (type[idx(x, y)] === T.ROAD && dist[idx(x, y)] < Infinity) roadTiles.push([x, y]);
  roadTiles.sort((a, b) => dist[idx(a[0], a[1])] - dist[idx(b[0], b[1])]);
  for (const [x, y] of roadTiles) {
    if (dist[idx(x, y)] < 5 || !free(x, y, 5)) continue;
    stamp(add({ kind: 'stack', x, y, tier: tierAt(x, y), group: group(x, y) }));
  }

  const scatter = (kind, count, { gap = 3, off = [T.GRASS, T.DIRT], guardChance = 0, guardFrom = 1, minDist = 3, make = null } = {}) => {
    let placed = 0;
    for (let tries = 0; tries < 9000 && placed < count; tries++) {
      const x = rng.int(W), y = rng.int(H);
      if (!off.includes(type[idx(x, y)]) || !free(x, y, gap) || dist[idx(x, y)] < minDist) continue;
      const tier = tierAt(x, y);
      const o = add({ kind, x, y, tier });
      if (tier >= guardFrom && rng.chance(guardChance)) { o.group = group(x, y); o.rich = true; }
      if (make) make(o);
      if (KINDS[kind].block) stamp(o);
      placed++;
    }
  };
  scatter('rival', 3, { gap: 4, minDist: 45, make: (o) => { o.cls = Object.keys(HERALDS)[world.objects.filter((x) => x.kind === 'rival').length % 3]; o.level = 2; o.relics = []; o.loot = 0; o.group = ['herald']; o.tier = 4; } });
  scatter('camp', 15, { gap: 4, minDist: 8 });
  scatter('mine', 8, { gap: 4, guardChance: 1, minDist: 8 });
  scatter('altar', 10, { gap: 4, guardChance: 1, minDist: 10 });
  scatter('archive', 5, { gap: 4, guardChance: 1, minDist: 20 });
  scatter('merchant', 5, { gap: 4, minDist: 14 });
  scatter('house', 20, { gap: 3, minDist: 5 });
  scatter('tower', 8, { gap: 4, minDist: 6 });
  scatter('stone', 6, { gap: 4, minDist: 9, make: (o) => { o.stat = rng.pick(['atk', 'def', 'lore']); } });
  scatter('spring', 7, { gap: 4, minDist: 12 });
  scatter('circle', 8, { gap: 4, minDist: 10, guardChance: 0.4, guardFrom: 2 });
  scatter('stack', 18, { gap: 3, minDist: 7, make: (o) => { o.group = group(o.x, o.y); } });
  scatter('forge', 9, { gap: 3, minDist: 6 });
  scatter('purge', 7, { gap: 3, minDist: 6 });
  scatter('chest', 22, { gap: 3, guardChance: 0.5, guardFrom: 2, minDist: 4 }); // near home they are free; farther out, half are guarded and richer
  scatter('gold', 40, { gap: 2, minDist: 2 });

  // Blocking things may have cut tiles off. Drop anything the hero can no longer reach.
  ({ dist } = dijkstra(walk, world.start.x, world.start.y));
  const reachable = (o) => (KINDS[o.kind].block ? footprint(o).some(([fx, fy]) => DIRS.some(([dx, dy]) => inside(fx + dx, fy + dy) && dist[idx(fx + dx, fy + dy)] < Infinity)) : dist[idx(o.x, o.y)] < Infinity);
  for (const o of world.objects) if (!reachable(o)) {
    if (['keep', 'citadel', 'lair'].includes(o.kind)) { world.broken = `${o.kind} unreachable`; continue; }
    o.gone = true;
    for (const [x, y] of footprint(o)) if (occ[idx(x, y)] === o.id) occ[idx(x, y)] = -1;
  }
  return world;
}

export function footprint(o) {
  if (!KINDS[o.kind].big) return [[o.x, o.y]];
  const out = [];
  for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) out.push([o.x + dx, o.y + dy]);
  return out;
}

// --- a run: the hero on a world --------------------------------------------------------------

export function newRun(seed, cls = 'ember') {
  const world = genWorld(seed), who = HEROES[cls];
  const run = {
    seed, world, rng: new Rng(seed ^ 0x9e3779b9), day: 1, week: 0,
    hero: { cls, x: world.start.x, y: world.start.y, hp: who.hp, maxHp: who.hp, gold: 60, mp: 0, sigils: [], relics: [who.relic], pack: [], potions: ['red'], removals: 0, level: 1, xp: 0, pending: 0, gains: [], stats: { atk: 0, def: 0, lore: 0 }, skills: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, 0])), deck: who.deck.map((id) => ({ id, up: false })) },
    seen: new Uint8Array(W * H), stats: { fights: 0, gold: 0 }, keepRested: -1, mustered: -1, studied: -1, built: [], seenEvents: [], shop: null,
  };
  run.hero.mp = moveMax(run);
  reveal(run);
  return run;
}

// Relics. `hero.relics` are worn and work; `hero.pack` holds the ones there was no free slot for.
// Both arrays are replaced, never changed in place: a battle keeps the list it started with.
export const ownedRelics = (h) => [...h.relics, ...h.pack];
const wornIn = (h, slot) => h.relics.filter((id) => RELICS[id].slot === slot);
function don(run, id) {
  const h = run.hero;
  h.pack = h.pack.filter((x) => x !== id); h.relics = [...h.relics, id];
  if (id === 'heartstone') h.maxHp += 12;
  if (id === 'spyglass') reveal(run);
}
function doff(run, id) {
  const h = run.hero;
  h.relics = h.relics.filter((x) => x !== id); h.pack = [...h.pack, id];
  if (id === 'heartstone') { h.maxHp -= 12; h.hp = Math.min(h.hp, h.maxHp); }
}
// A found relic is worn if its slot has room, else packed. Returns true when it was worn.
export function gainRelic(run, id) {
  const h = run.hero, slot = RELICS[id].slot, room = wornIn(h, slot).length < SLOTS[slot][1];
  if (room) { don(run, id); if (id === 'heartstone') h.hp += 12; if (id === 'boots') h.mp += 5; }
  else h.pack = [...h.pack, id];
  return room;
}
// The hero screen's one move: a worn relic goes to the pack, a packed one is worn (pushing out the
// oldest in a full slot). The signature relic never comes off.
export function swapRelic(run, id) {
  const h = run.hero, slot = RELICS[id].slot;
  if (h.relics.includes(id)) { if (slot !== 'sig') doff(run, id); return; }
  if (!h.pack.includes(id)) return;
  const worn = wornIn(h, slot);
  if (worn.length >= SLOTS[slot][1]) doff(run, worn[0]);
  don(run, id);
}
export const moveMax = (run) => 18 + (run.hero.relics.includes('boots') ? 5 : 0) + 2 * run.hero.skills.logistics + (run.built.includes('stables') ? 4 : 0);
export const sightOf = (run) => 6 + (run.hero.relics.includes('spyglass') ? 3 : 0) + run.hero.skills.scouting;

export function reveal(run, cx = run.hero.x, cy = run.hero.y, r = sightOf(run)) {
  let news = 0;
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (inside(x, y) && Math.hypot(x - cx, y - cy) <= r + 0.3 && !run.seen[idx(x, y)]) { run.seen[idx(x, y)] = 1; news++; }
  }
  return news;
}

const stepCost = (t) => (t === T.ROAD ? 0.75 : t === T.DIRT ? 1.25 : 1);

// Foes own the ring of tiles around them: you may step in, but not through.
export function zocOwner(run, x, y) {
  for (const [dx, dy] of DIRS) {
    const nx = x + dx, ny = y + dy;
    if (!inside(nx, ny)) continue;
    const o = run.world.objects[run.world.occ[idx(nx, ny)]];
    if (o && !o.gone && KINDS[o.kind].zoc) return o;
  }
  return null;
}

// Cheapest movement cost from the hero to every tile he can stand on.
export function costMap(run) {
  const { type, occ } = run.world, cheap = run.hero.relics.includes('treads');
  const open = (x, y) => inside(x, y) && passable(type[idx(x, y)]) && occ[idx(x, y)] < 0 && run.seen[idx(x, y)];
  return paths(run.hero.x, run.hero.y, (x, y, d, relax) => {
    if (d > 0 && zocOwner(run, x, y)) return; // you stop here: the fight starts
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!open(nx, ny)) continue;
      if (dx && dy && (!open(x + dx, y) || !open(x, y + dy))) continue; // no cutting corners
      relax(nx, ny, (cheap ? 0.75 : stepCost(type[idx(nx, ny)])) * (dx && dy ? 1.41 : 1));
    }
  });
}

// The path to a tile, or to the best tile beside a blocking object. Returns [{x,y,cost}] or null.
export function pathTo(run, cm, tx, ty) {
  if (!inside(tx, ty)) return null;
  const o = objectAt(run, tx, ty);
  let goal = -1;
  if (o && KINDS[o.kind].block) {
    let bd = Infinity;
    for (const [fx, fy] of footprint(o)) for (const [dx, dy] of DIRS) {
      const nx = fx + dx, ny = fy + dy;
      if (inside(nx, ny) && cm.dist[idx(nx, ny)] < bd) { bd = cm.dist[idx(nx, ny)]; goal = idx(nx, ny); }
    }
  } else if (cm.dist[idx(tx, ty)] < Infinity) goal = idx(tx, ty);
  if (goal < 0) return null;
  const path = [];
  for (let i = goal; i >= 0; i = cm.prev[i]) path.push({ x: i % W, y: (i / W) | 0, cost: cm.dist[i] });
  path.reverse();
  return { steps: path, target: o && KINDS[o.kind].block ? o : null };
}

// Can the hero stand on this tile: open ground with nothing on it.
export const canStand = (run, x, y) => inside(x, y) && passable(run.world.type[idx(x, y)]) && run.world.occ[idx(x, y)] < 0 && !run.world.objects.some((o) => !o.gone && o.x === x && o.y === y);
// Where a waygate lets you out: the nearest open tile beside it, or null if it is walled in.
export const gateExit = (run, g) => [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => ({ x: g.x + dx, y: g.y + dy })).find((p) => canStand(run, p.x, p.y)) || null;
export function objectAt(run, x, y) {
  const id = run.world.occ[idx(x, y)];
  if (id >= 0) return run.world.objects[id];
  return run.world.objects.find((o) => !o.gone && o.x === x && o.y === y) || null;
}

export function removeObject(run, o) {
  o.gone = true;
  for (const [x, y] of footprint(o)) if (inside(x, y) && run.world.occ[idx(x, y)] === o.id) run.world.occ[idx(x, y)] = -1;
}

// --- experience, levels, the Keep, houses ---------------------------------------------------------
export const xpFor = (o) => (o.kind === 'rival' ? 30 + 10 * o.level : o.kind === 'lair' ? 60 : o.kind === 'citadel' ? 0 : [0, 10, 18, 28][o.tier] || 10);
// Add experience. Each level gained raises one primary stat by itself, weighted by who the hero is
// (recorded in hero.gains for the level-up screen), and leaves one secondary skill to choose (pending).
export function gainXp(run, n) {
  const h = run.hero, growth = HEROES[h.cls].growth;
  h.xp += n;
  while (h.xp >= xpToNext(h.level)) {
    h.xp -= xpToNext(h.level); h.level++; h.pending++;
    let r = run.rng.next() * (growth.atk + growth.def + growth.lore), stat = 'lore';
    for (const k of ['atk', 'def', 'lore']) { r -= growth[k]; if (r <= 0) { stat = k; break; } }
    h.stats[stat]++; h.gains.push({ level: h.level, stat });
  }
}
// Two skills to choose between: any the hero can still deepen.
export const skillChoices = (run) => run.rng.shuffle(Object.keys(SKILLS).filter((k) => run.hero.skills[k] < 3)).slice(0, 2);
export function applySkill(run, key) {
  const h = run.hero;
  h.skills[key]++;
  if (key === 'vigor') { h.maxHp += 6; h.hp += 6; }
  if (key === 'logistics') h.mp += 2;
}
export const applyBoon = (run, key) => { run.hero.stats[key]++; }; // a primary stat from outside levelling (houses)
export function build(run, key) {
  const b = BUILDINGS[key];
  if (!b || run.built.includes(key) || run.hero.gold < b.cost) return false;
  run.hero.gold -= b.cost; run.built.push(key);
  if (key === 'stables') run.hero.mp += 4;
  return true;
}
const randomCard = (run, ok) => { const pool = Object.values(CARDS).filter(ok); return { id: run.rng.pick(pool).id, up: false }; };
const RARER = { starter: 'common', common: 'uncommon', uncommon: 'rare', rare: 'rare' };
// A card of the next rarity up, leaning toward the hero's elements.
export const transformOf = (run, card) => rollCards(run.rng, 1, { lean: lean(run), only: RARER[CARDS[card.id].rarity] })[0];
// Run a house's effects on the journey. Returns what happened, for the player to read.
export function applyFx(run, fx) {
  const h = run.hero, said = [];
  for (const [op, a, b] of fx) {
    if (op === 'gold') { h.gold = Math.max(0, h.gold + a); said.push(`${a > 0 ? '+' : ''}${a} gold`); }
    else if (op === 'hp') { const was = h.hp; h.hp = Math.max(1, Math.min(h.maxHp, h.hp + a)); if (h.hp !== was) said.push(`${h.hp > was ? '+' : ''}${h.hp - was} HP`); }
    else if (op === 'maxHp') { h.maxHp += a; h.hp = Math.max(1, Math.min(h.maxHp, h.hp + Math.max(0, a))); said.push(`${a > 0 ? '+' : ''}${a} max HP`); }
    else if (op === 'healHalf') { const was = h.hp; h.hp = Math.min(h.maxHp, h.hp + Math.ceil(h.maxHp / 2)); said.push(`+${h.hp - was} HP`); }
    else if (op === 'xp') { const n = a === 'level' ? xpToNext(h.level) - h.xp : a; gainXp(run, n); said.push(a === 'level' ? 'you gain a level' : `+${n} experience`); }
    else if (op === 'boon') { applyBoon(run, a); said.push(`+1 ${BOONS[a][0]}`); }
    else if (op === 'endMove') { h.mp = 0; said.push('the day is spent'); }
    else if (op === 'addCard') { h.deck.push({ id: a, up: false }); said.push(`${CARDS[a].name} joins your deck`); }
    else if (op === 'addRarity') { const c = rollCards(run.rng, 1, { lean: lean(run), only: a })[0]; h.deck.push(c); said.push(`${CARDS[c.id].name} joins your deck`); }
    else if (op === 'upRandom') { const list = run.rng.shuffle(h.deck.filter((c) => !c.up && CARDS[c.id].up)).slice(0, a); for (const c of list) c.up = true; said.push(list.length ? `${list.map((c) => CARDS[c.id].name).join(' and ')} upgraded` : 'nothing left to upgrade'); }
    else if (op === 'relic') { const id = rollRelics(run.rng, 1, ownedRelics(h))[0]; if (id) { gainRelic(run, id); said.push('relic:' + id); } }
    else if (op === 'gamble') { h.gold -= a; if (run.rng.chance(0.5)) { h.gold += b; said.push(`you win ${b} gold`); } else said.push(`you lose ${a} gold`); }
    else if (op === 'gambleHp') { if (run.rng.chance(0.5)) { h.maxHp += b; h.hp += b; said.push(`+${b} max HP`); } else { h.hp = Math.max(1, h.hp - a); said.push(`-${a} HP`); } }
    else if (op === 'rivalLevel') { for (const o of run.world.objects) if (o.kind === 'rival' && !o.gone) o.level = Math.max(1, o.level + a); said.push(a > 0 ? 'the heralds grow stronger' : 'the heralds are weakened'); }
    else if (op === 'enchantRandom') { const got = enchantRandom(run, a); said.push(got.length ? `enchanted: ${got.join(' and ')}` : 'nothing left to enchant'); }
    else if (op === 'reveal') { reveal(run, h.x, h.y, a); said.push('the land around is revealed'); }
    else if (op === 'gambleBoon') { if (run.rng.chance(0.5)) { applyBoon(run, a); said.push(`+1 ${BOONS[a][0]}`); } else { h.hp = Math.max(1, h.hp - b); said.push(`-${b} HP`); } }
    else if (!op.endsWith('Pick')) throw new Error('unknown house effect ' + op);
  }
  return said;
}
// Enchant cards without asking which: `n` cards that can still take one, each with an enchantment that
// fits it. Returns their new names. (Houses, and the test bot; the game asks the player where it can.)
export function enchantRandom(run, n = 1) {
  const out = [];
  for (const card of run.rng.shuffle(run.hero.deck.filter((c) => enchantsFor(c).length)).slice(0, n)) { card.ench = rollEnchants(run.rng, card, 1)[0]; out.push(`${ENCHANTS[card.ench].name} ${CARDS[card.id].name}`); }
  return out;
}
// Which house event a visit gets: not one seen before on this journey, while any remain.
export function eventFor(run, events) {
  const fresh = events.filter((e) => !run.seenEvents.includes(e.id));
  const e = run.rng.pick(fresh.length ? fresh : events);
  run.seenEvents.push(e.id);
  return e;
}

// --- rival heroes on the map ------------------------------------------------------------------------
function moveObject(run, o, x, y) {
  const occ = run.world.occ;
  if (occ[idx(o.x, o.y)] === o.id) occ[idx(o.x, o.y)] = -1;
  o.x = x; o.y = y; occ[idx(x, y)] = o.id;
}
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const RIVAL_MOVE = 10, HERALD_LOOT = 10, HERALD_REACH = 4; // tiles a day; things one herald will plunder; how far a hunting herald turns aside
// Every dawn each herald takes its turn: it rides toward what it wants most (you, once the first week
// is out; otherwise your mines, loose treasure and relic altars), takes what it reaches, and stops
// beside you if it can. Returns { news: [text], ambush: herald or null, moved: [heralds] }.
export function rivalsTurn(run) {
  const { type, occ, objects } = run.world, h = run.hero, out = { news: [], ambush: null, moved: [] };
  for (const r of objects) {
    if (r.kind !== 'rival' || r.gone) continue;
    // A herald rides past the Gloom's own foes (they are on its side) but not through buildings, and it
    // can only stop where nothing stands. Without this, foes on the roads pen heralds in for good.
    const free = (i) => occ[i] < 0 || occ[i] === r.id;
    const open = (x, y) => { const i = idx(x, y), o = objects[occ[i]]; return passable(type[i]) && (free(i) || (o && (o.kind === 'stack' || o.kind === 'rival'))) && !(x === h.x && y === h.y) ? 1 : Infinity; };
    const { dist, prev } = dijkstra(open, r.x, r.y);
    const beside = (o) => { let best = -1, bd = Infinity; for (const [dx, dy] of DIRS) { const i = inside(o.x + dx, o.y + dy) ? idx(o.x + dx, o.y + dy) : -1; if (i >= 0 && free(i) && dist[i] < bd) { bd = dist[i]; best = i; } } return [best, bd]; };
    let goal = -1, gd = Infinity, target = null;
    const want = (o, tile, d, bias) => { if (tile >= 0 && d + bias < gd) { gd = d + bias; goal = tile; target = o; } };
    // For two weeks a herald gathers. After that it hunts: it comes for you, and only turns aside for
    // one of your mines or for treasure lying within a few tiles of its road. It plunders ten things
    // at most, so the map is not stripped bare before you have seen it.
    const hunting = run.week >= 2, near = hunting ? HERALD_REACH : Infinity, greedy = r.loot < HERALD_LOOT;
    if (hunting || cheb(r, h) <= 6) { const [t, d] = beside(h); want(h, t, d, hunting ? -8 : 0); }
    for (const o of objects) {
      if (o.gone) continue;
      if (o.kind === 'mine' && o.owned) { const [t, d] = beside(o); want(o, t, d, -3); }
      else if (greedy && o.kind === 'altar' && !o.used && !o.group) { const [t, d] = beside(o); if (d <= near) want(o, t, d, hunting ? -100 : 2); }
      else if (greedy && (o.kind === 'gold' || (o.kind === 'chest' && !o.group))) { const d = dist[idx(o.x, o.y)]; if (d <= near) want(o, idx(o.x, o.y), d, hunting ? -100 : 4); }
    }
    if (goal < 0) continue;
    const path = [];
    for (let i = goal; i >= 0; i = prev[i]) path.push(i);
    path.reverse();
    let k = Math.min(path.length - 1, RIVAL_MOVE);
    while (k > 0 && !free(path[k])) k--; // do not stop on a tile something stands on
    const stop = path[k];
    if (stop !== idx(r.x, r.y)) { moveObject(run, r, stop % W, (stop / W) | 0); out.moved.push(r); }
    const name = HERALDS[r.cls].name;
    if (stop === goal && target !== h) {
      if (target.kind === 'mine') { target.owned = false; target.seized = true; out.news.push(`The ${name} has seized one of your mines.`); }
      else if (target.kind === 'altar') { target.used = true; const id = HERALD_RELICS.find((x) => !r.relics.includes(x)); if (id) r.relics.push(id); out.news.push(`The ${name} has plundered a relic altar.`); out.moved.push(target); }
      else { removeObject(run, target); out.moved.push(target); if (++r.loot % 4 === 0) { r.level++; out.news.push(`The ${name} grows stronger on plunder.`); } }
    }
    if (cheb(r, h) <= 1 && !out.ambush) out.ambush = r;
  }
  return out;
}

export function endDay(run) {
  run.day++;
  const income = run.world.objects.reduce((s, o) => s + (o.kind === 'mine' && o.owned ? mineIncome(o) : 0), 0) + 6 * run.hero.skills.estates + (run.hero.relics.includes('ledger') ? 5 : 0);
  run.hero.gold += income;
  run.hero.mp = moveMax(run);
  let newWeek = false;
  if ((run.day - 1) % 7 === 0) { run.week++; newWeek = true; run.shop = null; if (run.week % 2 === 0) for (const o of run.world.objects) if (o.kind === 'rival' && !o.gone) o.level++; }
  // Time does not heal: fights and fires do. And the Gloom does not wait: from the seventh week it gnaws.
  const drained = run.week >= GLOOM_WEEK ? Math.min(3, run.hero.hp - 1) : 0;
  run.hero.hp -= drained;
  return { income, drained, newWeek };
}

export const goldGain = (run, n) => Math.round(n * (run.hero.relics.includes('idol') ? 1.3 : 1) * (1 + 0.1 * run.hero.skills.fortune));

// What things are worth. The game (main.js) and the simulated runs (test/sim.mjs) both ask here.
export const fightGold = (run, tier) => goldGain(run, tier >= 4 ? 70 : run.rng.range(9, 15) * tier);
// The elements the hero is offered most: their own, and any other they already hold three cards of.
export const lean = (run) => { const n = {}; for (const c of run.hero.deck) { const el = CARDS[c.id].el; if (el) n[el] = (n[el] || 0) + 1; } return [...new Set([...HEROES[run.hero.cls].els, ...Object.keys(n).filter((el) => n[el] >= 3)])]; };
export const fightCards = (run, tier) => rollCards(run.rng, 3, { lean: lean(run), rareBoost: tier >= 4 ? 45 : tier === 3 ? 10 : 0, rare: tier >= 4 ? 1 : 0, upChance: (run.hero.relics.includes('anvil') ? 0.3 : 0) + run.week * 0.04, enchChance: tier >= 4 ? 0.5 : 0.04 * tier });
export const pileGold = (run, o) => goldGain(run, 18 + o.tier * 14 + run.rng.int(12));
export const chestGold = (run, o) => goldGain(run, (35 + o.tier * 25 + run.rng.int(20)) * (o.rich ? 1.6 : 1));
export const campHeal = (run) => Math.min(run.hero.maxHp - run.hero.hp, Math.ceil(run.hero.maxHp * 0.4));
export const GLOOM_WEEK = 14; // week index (the fifteenth week) from which each dawn costs health
export const mineIncome = (o) => 8 + 6 * o.tier; // deeper mines are better guarded and pay more
export const removalPrice = (run, base) => base + 25 * run.hero.removals;
export const chestCards = (run, o) => rollCards(run.rng, 3, { lean: lean(run), rareBoost: 12 * o.tier, rare: o.rich ? 1 : 0, enchChance: o.rich ? 0.4 : 0.1 });
// Winning lets you catch your breath; breaking a sigil restores half your health.
export function afterWin(run, o) {
  const h = run.hero, before = h.hp;
  h.hp = Math.min(h.maxHp, h.hp + (o.kind === 'lair' ? Math.ceil(h.maxHp / 2) : 2) + (h.relics.includes('kit') ? 5 : 0) + 2 * h.skills.mending);
  if (h.relics.includes('spurs')) h.mp += 3;
  return h.hp - before;
}
export const SIGILS = LAIRS.length; // how many must break before the Hollow Throne opens
export const rankOf = (run, o) => (o.kind === 'rival' ? 0 : o.rank ?? BIOMES[biomeAt(run.world, o.x, o.y)].rank); // how much harder the land makes whoever stands here
export const BREAK_AWAY = 8; // health it costs to break away from a herald that has caught you
// Potions. The belt holds POTION_SLOTS, and two more with the Alchemist's Satchel.
export const potionRoom = (h) => POTION_SLOTS + (h.relics.includes('satchel') ? 2 : 0) - h.potions.length;
// What a won battle sends home besides gold: the belt as it was left, a card that gave itself up, and
// relics a card dug out. Returns the relics gained, for whoever wants to announce them.
export function takeSpoils(run, c) {
  const h = run.hero, got = [];
  h.potions = [...c.potions];
  for (const i of [...new Set(c.spoils.gone)].sort((a, b) => b - a)) h.deck.splice(i, 1);
  for (let i = 0; i < c.spoils.relics; i++) { const id = rollRelics(run.rng, 1, ownedRelics(h))[0]; if (id) { gainRelic(run, id); got.push(id); } }
  return got;
}
// Between fights the built-in player drinks a healing potion when it would not be wasted and the hero
// is at 60% health or less. Returns the potions drunk.
export function drinkIfHurt(run) {
  const h = run.hero, drunk = [];
  for (;;) { const i = h.potions.findIndex((k) => POTIONS[k].anywhere && h.maxHp - h.hp >= POTIONS[k].heals); if (i < 0 || h.hp > h.maxHp * 0.6) return drunk; const [k] = h.potions.splice(i, 1); h.hp += POTIONS[k].heals; drunk.push(k); }
}
// One fight in five leaves a potion, if there is room for it.
export function potionDrop(run) { const key = run.rng.chance(0.2) && potionRoom(run.hero) > 0 ? rollPotions(run.rng, 1)[0] : null; if (key) run.hero.potions.push(key); return key; }
// The Apothecary's shelf: three potions, new each week.
export function apothecary(run) { if (!run.brews || run.brews.week !== run.week) run.brews = { week: run.week, keys: rollPotions(run.rng, 3) }; return run.brews.keys; }
export const guardTier = (o) => (o.kind === 'lair' || o.kind === 'rival' ? 4 : o.kind === 'citadel' ? 5 : o.tier);

// Saving: the map comes back from its seed; only what changed on it is stored.
export function saveRun(run) {
  return JSON.stringify({ v: 7, brews: run.brews ?? null, seed: run.seed, rng: run.rng.s, day: run.day, week: run.week, hero: run.hero, stats: run.stats, keepRested: run.keepRested, mustered: run.mustered, studied: run.studied, built: run.built, seenEvents: run.seenEvents, shop: run.shop,
    seen: Array.from(run.seen).join(''), objects: run.world.objects.map(({ id, kind, x, y, gone, group, used, at, owned, seized, shop, level, relics, loot }) => ({ id, gone: !!gone, group: group ?? null, used: !!used, at: at ?? null, owned: !!owned, seized: !!seized, shop: shop ?? null, ...(kind === 'rival' ? { x, y, level, relics, loot } : {}) })) });
}
export function loadRun(json) {
  const d = JSON.parse(json);
  if (d.v !== 7) throw new Error('unknown save version');
  const run = newRun(d.seed, d.hero.cls);
  run.rng.s = d.rng; run.day = d.day; run.week = d.week; run.hero = d.hero; run.hero.potions ||= []; run.brews = d.brews ?? null; run.stats = d.stats; run.keepRested = d.keepRested; run.mustered = d.mustered; run.studied = d.studied; run.built = d.built; run.seenEvents = d.seenEvents; run.shop = d.shop;
  for (let i = 0; i < run.seen.length; i++) run.seen[i] = d.seen[i] === '1' ? 1 : 0;
  for (const s of d.objects) {
    const o = run.world.objects[s.id];
    if (s.gone && !o.gone) removeObject(run, o);
    o.group = s.group ?? null; o.used = s.used; o.at = s.at; o.owned = s.owned; o.seized = s.seized; o.shop = s.shop;
    if (o.kind === 'rival') { o.level = s.level; o.relics = s.relics; o.loot = s.loot; if (!o.gone && (o.x !== s.x || o.y !== s.y)) moveObject(run, o, s.x, s.y); }
  }
  return run;
}
// How dangerous a guard is, for the eye: its tier, pushed up by the rank of its land.
export const dangerOf = (o) => guardTier(o) + (o.kind === 'rival' ? 0 : (o.rank || 0) / 2);
export const threatName = (o) => { const d = dangerOf(o); return o.kind === 'citadel' ? 'Deadly' : o.kind === 'rival' ? 'Herald' : o.kind === 'lair' ? (d >= 5 ? 'Great Warden' : 'Warden') : d < 1.5 ? 'Low' : d < 3 ? 'Medium' : d < 4.2 ? 'High' : d < 4.7 ? 'Severe' : 'Deadly'; };
export { idx, inside, DIRS };
