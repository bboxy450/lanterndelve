// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// The adventure map as plain data: terrain, things standing on it, movement and days.
// No rendering here (worldview.js draws it), so `node test/sim.mjs` can generate and walk maps.

import { Rng, fbm, hash2 } from './util.js';
import { SLOTS, RELICS, GROUPS, HEROES, HERALDS, HERALD_RELICS, BOONS, SKILLS, BUILDINGS, CARDS, xpToNext, rollCards, rollRelics } from './data.js';

export const T = { GRASS: 0, ROAD: 1, DIRT: 2, WATER: 3, ROCK: 4, TREES: 5 };
export const W = 40, H = 30;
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
  rival: { name: 'Herald', block: true, zoc: true, tip: 'A rival hero of the Gloom. It rides, gathers and hunts as you do.' },
};

function dijkstra(cost, sx, sy) {
  const dist = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
  dist[idx(sx, sy)] = 0;
  for (;;) {
    let best = -1, bd = Infinity;
    for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; best = i; }
    if (best < 0) break;
    done[best] = 1;
    const x = best % W, y = (best / W) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
      if (!inside(nx, ny)) continue;
      const ni = idx(nx, ny), nd = bd + cost(nx, ny);
      if (nd < dist[ni]) { dist[ni] = nd; prev[ni] = best; }
    }
  }
  return { dist, prev };
}

// A map must have room to play in. Poor rolls are thrown back and rolled again from the next seed in a
// fixed sequence, so one seed always gives one map.
export function genWorld(seed) {
  for (let k = 0; ; k++) {
    const w = roll(seed, (seed + k * 7919) >>> 0);
    const n = (kind) => w.objects.filter((o) => !o.gone && o.kind === kind).length;
    if (k >= 40 || (!w.broken && n('stack') >= 12 && n('camp') >= 3 && n('altar') >= 3 && n('mine') >= 2 && n('merchant') >= 1 && n('rival') === 2 && n('house') >= 5 && n('tower') >= 2)) return w;
  }
}

function roll(seed, rolled) {
  const rng = new Rng(rolled);
  const type = new Uint8Array(W * H), height = new Float32Array(W * H), occ = new Int16Array(W * H).fill(-1);
  const s1 = rng.int(1e6), s2 = rng.int(1e6);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const e = fbm(x / 9, y / 9, s1, 4), m = fbm(x / 6 + 40, y / 6 + 40, s2, 3);
    let t = T.GRASS;
    if (e < 0.34) t = T.WATER; else if (e > 0.66) t = T.ROCK; else if (m > 0.58) t = T.TREES; else if (m < 0.36) t = T.DIRT;
    type[idx(x, y)] = t;
    height[idx(x, y)] = e;
  }

  const j = (n) => rng.range(-n, n);
  const sites = {
    keep: { x: 5 + j(1), y: H - 5 + j(1) },
    citadel: { x: W - 6 + j(1), y: 5 + j(1) },
    colossus: { x: W - 8 + j(2), y: H - 7 + j(2) },
    broodmother: { x: 8 + j(2), y: 7 + j(2) },
    ashdrake: { x: (W >> 1) + j(3), y: (H >> 1) + j(2) },
  };
  const clear = (cx, cy, r) => {
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (inside(x, y) && Math.hypot(x - cx, y - cy) <= r + 0.5) {
      type[idx(x, y)] = T.GRASS; height[idx(x, y)] = 0.5;
    }
  };
  for (const k in sites) clear(sites[k].x, sites[k].y, k === 'keep' || k === 'citadel' ? 3 : 2);

  // Roads: cheapest route over the raw terrain, so they wind through passes and along shores.
  const roadCost = (x, y) => {
    const t = type[idx(x, y)];
    const edge = x < 1 || y < 1 || x > W - 2 || y > H - 2 ? 6 : 0;
    return edge + (t === T.ROAD ? 0.35 : t === T.WATER ? 9 : t === T.ROCK ? 8 : t === T.TREES ? 3 : 1) + hash2(x, y, s1) * 1.5;
  };
  const carve = (a, b) => {
    const { prev } = dijkstra(roadCost, a.x, a.y);
    for (let i = idx(b.x, b.y); i >= 0; i = prev[i]) { type[i] = T.ROAD; height[i] = Math.min(0.58, Math.max(0.42, height[i])); }
  };
  carve(sites.keep, sites.ashdrake); carve(sites.ashdrake, sites.colossus); carve(sites.ashdrake, sites.broodmother);
  carve(sites.colossus, sites.citadel); carve(sites.broodmother, sites.citadel); carve(sites.keep, sites.broodmother);
  // A road tile is only a road if it was carved; keep sites themselves grass under their building.

  const world = { seed, type, height, occ, objects: [], sites };
  const add = (o) => { o.id = world.objects.length; world.objects.push(o); return o; };
  const stamp = (o) => { for (const [x, y] of footprint(o)) if (inside(x, y)) { occ[idx(x, y)] = o.id; if (!passable(type[idx(x, y)])) type[idx(x, y)] = T.GRASS; } };

  const keep = add({ kind: 'keep', ...sites.keep });
  const citadel = add({ kind: 'citadel', ...sites.citadel });
  stamp(keep); stamp(citadel);
  world.start = { x: keep.x, y: keep.y + 1 };
  type[idx(world.start.x, world.start.y)] = T.ROAD;
  for (const key of ['colossus', 'broodmother', 'ashdrake']) stamp(add({ kind: 'lair', key, ...sites[key], group: GROUPS[key][0], tier: 4 }));
  // The king stands at his gate. He is the citadel's guard.
  citadel.group = GROUPS.king[0];

  // Distance from the keep decides how dangerous a place is.
  // Foes can be beaten, so they do not count as walls here; buildings do.
  const walk = (x, y) => {
    if (!inside(x, y) || !passable(type[idx(x, y)])) return Infinity;
    const o = world.objects[occ[idx(x, y)]];
    return !o || KINDS[o.kind].zoc ? 1 : Infinity;
  };
  let { dist } = dijkstra(walk, world.start.x, world.start.y);
  let far = 0;
  for (let i = 0; i < dist.length; i++) if (dist[i] < Infinity) far = Math.max(far, dist[i]);
  const tierAt = (x, y) => { const f = dist[idx(x, y)] / far; return f < 0.3 ? 1 : f < 0.62 ? 2 : 3; };
  const free = (x, y, gap) => {
    if (!inside(x, y) || x < 1 || y < 1 || x > W - 2 || y > H - 2) return false;
    if (dist[idx(x, y)] === Infinity || occ[idx(x, y)] >= 0) return false;
    for (const o of world.objects) if (Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < (o.kind === 'keep' || o.kind === 'citadel' ? Math.max(gap, 4) : gap)) return false;
    return true;
  };
  const group = (tier) => rng.pick(GROUPS[tier]);

  // Foes on the roads, every few steps, so the way forward is always contested.
  const roadTiles = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (type[idx(x, y)] === T.ROAD && dist[idx(x, y)] < Infinity) roadTiles.push([x, y]);
  roadTiles.sort((a, b) => dist[idx(a[0], a[1])] - dist[idx(b[0], b[1])]);
  for (const [x, y] of roadTiles) {
    if (dist[idx(x, y)] < 5 || !free(x, y, 4)) continue;
    stamp(add({ kind: 'stack', x, y, tier: tierAt(x, y), group: group(tierAt(x, y)) }));
  }

  const scatter = (kind, count, { gap = 3, off = [T.GRASS, T.DIRT], guardChance = 0, guardFrom = 1, minDist = 3, make = null } = {}) => {
    let placed = 0;
    for (let tries = 0; tries < 4000 && placed < count; tries++) {
      const x = rng.int(W), y = rng.int(H);
      if (!off.includes(type[idx(x, y)]) || !free(x, y, gap) || dist[idx(x, y)] < minDist) continue;
      const tier = tierAt(x, y);
      const o = add({ kind, x, y, tier });
      if (tier >= guardFrom && rng.chance(guardChance)) { o.group = group(tier); o.rich = true; }
      if (make) make(o);
      if (KINDS[kind].block) stamp(o);
      placed++;
    }
  };
  scatter('rival', 2, { gap: 4, minDist: far * 0.5, make: (o) => { o.cls = rng.pick(Object.keys(HERALDS)); o.level = 2; o.relics = []; o.loot = 0; o.group = ['herald']; o.tier = 4; } });
  scatter('camp', 6, { gap: 4, minDist: 8 });
  scatter('mine', 3, { gap: 4, guardChance: 1, minDist: 8 });
  scatter('altar', 4, { gap: 4, guardChance: 1, minDist: 10 });
  scatter('merchant', 2, { gap: 4, minDist: 12 });
  scatter('house', 6, { gap: 3, minDist: 5 });
  scatter('tower', 3, { gap: 4, minDist: 6 });
  scatter('stack', 6, { gap: 3, minDist: 7, make: (o) => { o.group = group(o.tier); } });
  scatter('forge', 4, { gap: 3, minDist: 6 });
  scatter('purge', 3, { gap: 3, minDist: 6 });
  scatter('chest', 10, { gap: 3, guardChance: 0.5, guardFrom: 2, minDist: 4 }); // near home they are free; farther out, half are guarded and richer
  scatter('gold', 14, { gap: 2, minDist: 2 });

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
    hero: { cls, x: world.start.x, y: world.start.y, hp: who.hp, maxHp: who.hp, gold: 60, mp: 0, sigils: [], relics: [who.relic], pack: [], removals: 0, level: 1, xp: 0, pending: 0, gains: [], stats: { atk: 0, def: 0, lore: 0 }, skills: { vigor: 0, logistics: 0, scouting: 0, estates: 0, mending: 0 }, deck: who.deck.map((id) => ({ id, up: false })) },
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
  const { type, occ } = run.world;
  const dist = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
  const open = (x, y) => inside(x, y) && passable(type[idx(x, y)]) && occ[idx(x, y)] < 0 && run.seen[idx(x, y)];
  dist[idx(run.hero.x, run.hero.y)] = 0;
  for (;;) {
    let best = -1, bd = Infinity;
    for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; best = i; }
    if (best < 0) break;
    done[best] = 1;
    const x = best % W, y = (best / W) | 0;
    if (bd > 0 && zocOwner(run, x, y)) continue; // you stop here: the fight starts
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!open(nx, ny)) continue;
      if (dx && dy && (!open(x + dx, y) || !open(x, y + dy))) continue; // no cutting corners
      const nd = bd + stepCost(type[idx(nx, ny)]) * (dx && dy ? 1.41 : 1);
      if (nd < dist[idx(nx, ny)]) { dist[idx(nx, ny)] = nd; prev[idx(nx, ny)] = best; }
    }
  }
  return { dist, prev };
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
    else if (op === 'rivalLevel') { for (const o of run.world.objects) if (o.kind === 'rival' && !o.gone) o.level += a; said.push('the heralds grow stronger'); }
    else if (!op.endsWith('Pick')) throw new Error('unknown house effect ' + op);
  }
  return said;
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
const RIVAL_MOVE = 9;
// Every dawn each herald takes its turn: it rides toward what it wants most (you, once the first week
// is out; otherwise your mines, loose treasure and relic altars), takes what it reaches, and stops
// beside you if it can. Returns { news: [text], ambush: herald or null, moved: [heralds] }.
export function rivalsTurn(run) {
  const { type, occ, objects } = run.world, h = run.hero, out = { news: [], ambush: null, moved: [] };
  for (const r of objects) {
    if (r.kind !== 'rival' || r.gone) continue;
    const open = (x, y) => (inside(x, y) && passable(type[idx(x, y)]) && (occ[idx(x, y)] < 0 || occ[idx(x, y)] === r.id) && !(x === h.x && y === h.y) ? 1 : Infinity);
    const { dist, prev } = dijkstra(open, r.x, r.y);
    const beside = (o) => { let best = -1, bd = Infinity; for (const [dx, dy] of DIRS) { const i = inside(o.x + dx, o.y + dy) ? idx(o.x + dx, o.y + dy) : -1; if (i >= 0 && dist[i] < bd) { bd = dist[i]; best = i; } } return [best, bd]; };
    let goal = -1, gd = Infinity, target = null;
    const want = (o, tile, d, bias) => { if (tile >= 0 && d + bias < gd) { gd = d + bias; goal = tile; target = o; } };
    if (run.week >= 1 || cheb(r, h) <= 6) { const [t, d] = beside(h); want(h, t, d, run.week >= 1 ? -8 : 0); }
    for (const o of objects) {
      if (o.gone) continue;
      if (o.kind === 'mine' && o.owned) { const [t, d] = beside(o); want(o, t, d, -3); }
      else if (o.kind === 'altar' && !o.used && !o.group) { const [t, d] = beside(o); want(o, t, d, 2); }
      else if (o.kind === 'gold' || (o.kind === 'chest' && !o.group)) want(o, idx(o.x, o.y), dist[idx(o.x, o.y)], 4);
    }
    if (goal < 0) continue;
    const path = [];
    for (let i = goal; i >= 0; i = prev[i]) path.push(i);
    path.reverse();
    const stop = path[Math.min(path.length - 1, RIVAL_MOVE)];
    if (stop !== idx(r.x, r.y)) { moveObject(run, r, stop % W, (stop / W) | 0); out.moved.push(r); }
    const name = HERALDS[r.cls].name;
    if (stop === goal && target !== h) {
      if (target.kind === 'mine') { target.owned = false; target.seized = true; out.news.push(`The ${name} has seized one of your mines.`); }
      else if (target.kind === 'altar') { target.used = true; const id = HERALD_RELICS.find((x) => !r.relics.includes(x)); if (id) r.relics.push(id); out.news.push(`The ${name} has plundered a relic altar.`); out.moved.push(target); }
      else { removeObject(run, target); out.moved.push(target); if (++r.loot % 2 === 0) { r.level++; out.news.push(`The ${name} grows stronger on plunder.`); } }
    }
    if (cheb(r, h) <= 1 && !out.ambush) out.ambush = r;
  }
  return out;
}

export function endDay(run) {
  run.day++;
  const income = run.world.objects.reduce((s, o) => s + (o.kind === 'mine' && o.owned ? mineIncome(o) : 0), 0) + 6 * run.hero.skills.estates;
  run.hero.gold += income;
  run.hero.mp = moveMax(run);
  let newWeek = false;
  if ((run.day - 1) % 7 === 0) { run.week++; newWeek = true; run.shop = null; for (const o of run.world.objects) if (o.kind === 'rival' && !o.gone) o.level++; }
  // Time does not heal: fights and fires do. And the Gloom does not wait: from the seventh week it gnaws.
  const drained = run.week >= GLOOM_WEEK ? Math.min(3, run.hero.hp - 1) : 0;
  run.hero.hp -= drained;
  return { income, drained, newWeek };
}

export const goldGain = (run, n) => Math.round(n * (run.hero.relics.includes('idol') ? 1.3 : 1));

// What things are worth. The game (main.js) and the simulated runs (test/sim.mjs) both ask here.
export const fightGold = (run, tier) => goldGain(run, tier >= 4 ? 70 : run.rng.range(9, 15) * tier);
export const lean = (run) => HEROES[run.hero.cls].els;
export const fightCards = (run, tier) => rollCards(run.rng, 3, { lean: lean(run), rareBoost: tier >= 4 ? 45 : tier === 3 ? 10 : 0, rare: tier >= 4 ? 1 : 0, upChance: (run.hero.relics.includes('anvil') ? 0.3 : 0) + run.week * 0.04 });
export const pileGold = (run, o) => goldGain(run, 18 + o.tier * 14 + run.rng.int(12));
export const chestGold = (run, o) => goldGain(run, (35 + o.tier * 25 + run.rng.int(20)) * (o.rich ? 1.6 : 1));
export const campHeal = (run) => Math.min(run.hero.maxHp - run.hero.hp, Math.ceil(run.hero.maxHp * 0.4));
export const GLOOM_WEEK = 6; // week index (the seventh week) from which each dawn costs health
export const mineIncome = (o) => 8 + 6 * o.tier; // deeper mines are better guarded and pay more
export const removalPrice = (run, base) => base + 25 * run.hero.removals;
export const chestCards = (run, o) => rollCards(run.rng, 3, { lean: lean(run), rareBoost: 12 * o.tier, rare: o.rich ? 1 : 0 });
// Winning lets you catch your breath; breaking a sigil restores half your health.
export function afterWin(run, o) {
  const h = run.hero, before = h.hp;
  h.hp = Math.min(h.maxHp, h.hp + (o.kind === 'lair' ? Math.ceil(h.maxHp / 2) : 2) + (h.relics.includes('kit') ? 5 : 0) + 2 * h.skills.mending);
  return h.hp - before;
}
export const guardTier = (o) => (o.kind === 'lair' || o.kind === 'rival' ? 4 : o.kind === 'citadel' ? 5 : o.tier);

// Saving: the map comes back from its seed; only what changed on it is stored.
export function saveRun(run) {
  return JSON.stringify({ v: 6, seed: run.seed, rng: run.rng.s, day: run.day, week: run.week, hero: run.hero, stats: run.stats, keepRested: run.keepRested, mustered: run.mustered, studied: run.studied, built: run.built, seenEvents: run.seenEvents, shop: run.shop,
    seen: Array.from(run.seen).join(''), objects: run.world.objects.map(({ id, kind, x, y, gone, group, used, owned, seized, shop, level, relics, loot }) => ({ id, gone: !!gone, group: group ?? null, used: !!used, owned: !!owned, seized: !!seized, shop: shop ?? null, ...(kind === 'rival' ? { x, y, level, relics, loot } : {}) })) });
}
export function loadRun(json) {
  const d = JSON.parse(json);
  if (d.v !== 6) throw new Error('unknown save version');
  const run = newRun(d.seed, d.hero.cls);
  run.rng.s = d.rng; run.day = d.day; run.week = d.week; run.hero = d.hero; run.stats = d.stats; run.keepRested = d.keepRested; run.mustered = d.mustered; run.studied = d.studied; run.built = d.built; run.seenEvents = d.seenEvents; run.shop = d.shop;
  for (let i = 0; i < run.seen.length; i++) run.seen[i] = d.seen[i] === '1' ? 1 : 0;
  for (const s of d.objects) {
    const o = run.world.objects[s.id];
    if (s.gone && !o.gone) removeObject(run, o);
    o.group = s.group ?? null; o.used = s.used; o.owned = s.owned; o.seized = s.seized; o.shop = s.shop;
    if (o.kind === 'rival') { o.level = s.level; o.relics = s.relics; o.loot = s.loot; if (!o.gone && (o.x !== s.x || o.y !== s.y)) moveObject(run, o, s.x, s.y); }
  }
  return run;
}
export const threatName = (o) => (o.tier >= 5 ? 'Deadly' : o.tier === 4 ? 'Warden' : ['', 'Low', 'Medium', 'High'][o.tier] || 'Deadly');
export { idx, inside, DIRS };
