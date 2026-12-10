// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.
// The element reactions are adapted from Lanternmarch's combat.js (https://github.com/bboxy450/lanternmarch).

// The rules, in real time. No DOM, no rendering: orders in, events out, so `node test/sim.mjs` can play it.
//
// An autobattler: the hero strikes and casts by itself (autoCast); the player only says where to go.
// State: g = { hero, zone, mobs[], shots[], pools[], sentries[], drops[], ev[] } and the journey around it
//        (seed, depth, found lands, opened ways, the next horde).
// Actions: order(g, o) or hero.dir to move, choose(g, card) when offer(g) has one, drink(g), equip/unequip/
//          sell/buy/gamble, travel(g, land), and
//          step(g, dt), which moves time on. Everything that happened is left in g.ev for whoever draws it.
// Invariants (checked by test/sim.mjs after every step): 0 <= life <= max, nobody stands in a wall, every number
//          is finite, a dead foe is gone from g.mobs, the pack never holds more than INV.

import { Rng } from './util.js';
import { HEROES, SKILLS, FOES, ZONES, BASES, AFFIXES, PCT, UNIQUES, SLOTS, POTION_MAX, CHAMPS, MAX_RANK, POWER, PERKS, FORGE, WEAPON_EL, xpToNext } from './data.js';
import { genZone, findPath, flowFrom, fits, clearShot, blocked, KINDS } from './zone.js';

export const INV = 24;
const MARK_EL = { burn: 'fire', wet: 'water', oil: 'oil', chill: 'frost', poison: 'earth' };
const newMarks = () => ({ burn: 0, burnT: 0, poison: 0, poisonT: 0, wet: 0, oil: 0, oilT: 0, chill: 0, frozen: 0, weak: 0, immune: 0, slow: 0 });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const emit = (g, e) => { if (g.ev.length < 400) g.ev.push(e); };

// --- items -------------------------------------------------------------------------------------------------
const grow = (n, ilvl, k = 0.16) => n * (1 + k * (ilvl - 1));
const r1 = (n) => Math.round(n * 10) / 10;
const RARE_A = ['Grim', 'Ashen', 'Hollow', 'Bright', 'Dusk', 'Storm', 'Rime', 'Ember', 'Bone', 'Gloom', 'Dawn', 'Iron'], RARE_B = ['Thorn', 'Vow', 'Song', 'Fang', 'Ward', 'Bite', 'Crown', 'Grasp', 'Mark', 'Wake', 'Lash', 'Oath'];
export function makeItem(rng, ilvl, { find = 0, least = 'plain', slot = null } = {}) {
  slot ||= rng.pick(['weapon', 'weapon', 'weapon', 'offhand', 'offhand', 'head', 'head', 'body', 'body', 'feet', 'feet', 'charm', 'charm']);
  const roll = rng.next() / (1 + find / 100), order = ['plain', 'magic', 'rare', 'unique'];
  let rarity = roll < 0.012 ? 'unique' : roll < 0.09 ? 'rare' : roll < 0.4 || slot === 'charm' ? 'magic' : 'plain';
  if (order.indexOf(rarity) < order.indexOf(least)) rarity = least;
  const scale = (b) => { const o = {}; for (const k in b) o[k] = k === 'dmg' ? [Math.max(1, Math.round(grow(b.dmg[0], ilvl))), Math.max(2, Math.round(grow(b.dmg[1], ilvl)))] : k === 'aps' || PCT.includes(k) ? b[k] : r1(grow(b[k], ilvl, 0.11)); return o; };
  if (rarity === 'unique') {
    const pool = UNIQUES.filter((u) => u.slot === slot), u = pool.length ? rng.pick(pool) : null;
    if (u) { const stats = {}; for (const k in u.stats) stats[k] = PCT.includes(k) ? u.stats[k] : r1(grow(u.stats[k], ilvl, 0.1)); return { slot, name: u.name, art: u.art, rarity, ilvl, base: scale(u.base), stats, u: u.u, text: u.text, ...(u.el && { el: u.el }) }; }
    rarity = 'rare';
  }
  const [base, art, b] = rng.pick(BASES[slot]), n = rarity === 'rare' ? rng.range(3, 4) : rarity === 'magic' ? rng.range(1, 2) : 0;
  const pool = AFFIXES.filter((a) => a[4].includes(slot)), stats = {}, words = [];
  for (let i = 0; i < n && pool.length; i++) {
    const [word, stat, lo, hi, , pre] = pool.splice(rng.int(pool.length), 1)[0];
    if (stat in stats) continue;
    const v = lo + rng.next() * (hi - lo);
    stats[stat] = stat === 'skills' ? 1 : PCT.includes(stat) ? Math.round(v) : r1(grow(v, ilvl, 0.1)); words.push([word, pre]);
  }
  const pre = words.find((w) => w[1]), suf = words.find((w) => !w[1]), el = slot === 'weapon' ? rng.pick(Object.keys(WEAPON_EL)) : null;
  const name = rarity === 'rare' ? `${rng.pick(RARE_A)} ${rng.pick(RARE_B)}` : `${pre ? pre[0] + ' ' : ''}${el ? WEAPON_EL[el][0] + ' ' : ''}${base}${suf ? ' ' + suf[0] : ''}`;
  return { slot, name, kind: base, art, rarity, ilvl, base: scale(b), stats, ...(el && { el }) };
}
// One number for "is this better": what the built-in player and the green arrow both go by.
const WORTH = { dmgFlat: 3, dmgPct: 0.7, apsPct: 0.8, armor: 0.7, life: 0.5, cdPct: 1.5, movePct: 0.6, findPct: 0.15, goldPct: 0.05, crit: 1.2, lifeRegen: 5, lifeOnHit: 4, thorns: 0.8, lifeOnKill: 1, firePct: 0.2, waterPct: 0.2, frostPct: 0.2, stormPct: 0.2, airPct: 0.2, oilPct: 0.2, earthPct: 0.2, resAll: 1.2, skills: 14 };
export function itemScore(it) {
  if (!it) return 0;
  let s = it.u ? 12 : it.el ? 6 : 0;
  if (it.base.dmg) s += (it.base.dmg[0] + it.base.dmg[1]) / 2 * it.base.aps * 4;
  for (const k in it.base) if (WORTH[k]) s += it.base[k] * WORTH[k];
  for (const k in it.stats) s += it.stats[k] * (WORTH[k] || 0);
  return s;
}
export const sellPrice = (it) => Math.round((3 + it.ilvl * 1.5) * { plain: 1, magic: 3, rare: 8, unique: 20 }[it.rarity]);
export const potionPrice = (g) => 20 + 4 * g.hero.level;
export const gamblePrice = (g) => 60 + 22 * g.hero.level;

// --- the hero ------------------------------------------------------------------------------------------------
function newHero(cls, rng) {
  const who = HEROES[cls], h = { cls, level: 1, xp: 0, gold: 0, x: 0, y: 0, face: 0, r: 0.3, life: who.life, inv: [], eq: {}, ranks: {}, perks: {}, offers: [], potions: { life: 3 }, cds: {}, buffs: {}, st: newMarks(), atk: 0, order: null, path: null, dir: null, kills: 0, deaths: 0, tick: 0 };
  h.ranks[who.skills[0]] = 1;
  h.eq.weapon = { slot: 'weapon', name: cls === 'dusk' ? 'Twin Daggers' : cls === 'ember' ? 'Mace' : 'Shortsword', kind: 'x', art: cls === 'dusk' ? 'daggers' : cls === 'ember' ? 'mace' : 'sword', rarity: 'plain', ilvl: 1, base: { dmg: [3, 6], aps: 1 }, stats: {} };
  return h;
}
export const slotKeys = () => Object.entries(SLOTS).flatMap(([s, [, n]]) => (n > 1 ? Array.from({ length: n }, (_, i) => s + i) : [s]));
// Everything the hero is, worked out from level and what is worn. Call after either changes.
export function refresh(g) {
  const h = g.hero, who = HEROES[h.cls], d = {};
  for (const k of Object.keys(WORTH)) d[k] = 0;
  Object.assign(d, { area: 0, bolts: 0, magnet: 0, guard: 0, xpPct: 0 });
  for (const k in h.perks) d[PERKS[k].stat] += PERKS[k].n * h.perks[k];
  Object.assign(d, { dmg: [1, 3], aps: 1, armor: 0, lifeRegen: d.lifeRegen + 0.6 + 0.05 * h.level, u: [] });
  d.life += who.life + who.grow[0] * (h.level - 1);
  for (const it of Object.values(h.eq)) {
    if (!it) continue;
    if (it.base.dmg) { d.dmg = [...it.base.dmg]; d.aps = it.base.aps; }
    for (const src of [it.base, it.stats]) for (const k in src) if (k !== 'dmg' && k !== 'aps') d[k] += src[k];
    if (it.u) d.u.push(it.u);
    if (it.el) { d.wel = it.el; d[it.el + 'Pct'] += 15; if (it.el === 'air') d.apsPct += 12; }
  }
  if (h.ranks.aegis) { const [n0, per] = SKILLS.aegis.guard; d.guard += n0 + per * Math.min(MAX_RANK + 3, h.ranks.aegis + d.skills); }
  d.dmg = d.dmg.map((n) => Math.round((n + d.dmgFlat) * (1 + d.dmgPct / 100) * POWER));
  d.avg = (d.dmg[0] + d.dmg[1]) / 2;
  d.aps = d.aps * who.basic.aps * (1 + d.apsPct / 100);
  d.move = 4.3 * (1 + d.movePct / 100);
  d.life = Math.round(d.life); d.resAll = Math.min(60, d.resAll); d.crit = 5 + d.crit; d.cdPct = Math.min(50, d.cdPct); d.guard = Math.min(60, d.guard);
  h.d = d; h.life = Math.min(h.life, d.life);
  return d;
}
const has = (g, u) => g.hero.d.u.includes(u);
export const rankOf = (g, id) => (g.hero.ranks[id] ? Math.min(MAX_RANK + 3, g.hero.ranks[id] + g.hero.d.skills) : 0);

export function newGame(seed, cls = 'ember') {
  const g = { v: 1, kept: {}, back: null, seed: seed >>> 0, rng: new Rng(seed ^ 0x51f15e), t: 0, depth: 0, found: ['keep'], opened: [], visits: 0, ev: [], nextId: 1, stats: { kills: 0, gold: 0 } };
  g.hero = newHero(cls, g.rng); refresh(g); g.hero.life = g.hero.d.life;
  enterZone(g, 'keep');
  return g;
}

// --- lands -----------------------------------------------------------------------------------------------------
function spawnMob(g, key, x, y, extra = {}) {
  const def = FOES[key], z = g.zone, lvl = z.lvl + (def.boss ? 2 : g.rng.int(3)) + (extra.up || 0), m = { id: g.nextId++, key, def, lvl, x, y, r: 0.3 * (def.size || (def.tier >= 3 ? 1.15 : 1)), st: newMarks(), awake: false, cd: g.rng.next(), wind: 0, act: null, casts: 0, moveAt: 3 + g.rng.next() * 2, dash: 0, dashCd: 0, ...extra };
  const k = lvl - 1;
  m.maxHp = Math.round(def.hp * (1 + 0.26 * k + 0.008 * k * k) * (m.champ === 'stout' ? 3 : m.champ ? 1.8 : 1));
  m.hp = m.maxHp; m.dmg = def.dmg * (1 + 0.15 * k) * (m.champ ? 1.25 : 1); m.spd = def.spd * (m.champ === 'swift' ? 1.5 : 1);
  for (let n = 0; n < 30 && !fits(z, m.x, m.y, Math.min(m.r, 0.45)); n++) { m.x = x + (g.rng.next() - 0.5) * 3; m.y = y + (g.rng.next() - 0.5) * 3; }
  if (!fits(z, m.x, m.y, Math.min(m.r, 0.45))) return null;
  g.mobs.push(m);
  return m;
}
// Walk into a land. The last land you were in is as you left it (its foes asleep again) until you walk into
// another; any other is made anew from the seed. `at` puts the hero somewhere other than its gate.
export function enterZone(g, key, at = null) {
  const h = g.hero;
  if (g.zone && !g.zone.safe) g.kept = { [g.zoneKey]: { zone: g.zone, mobs: g.mobs.filter((m) => !m.horde), drops: g.drops, bossId: g.bossId } };
  if (!ZONES[key].safe && !g.kept[key]) g.kept = {};
  const kept = g.kept[key];
  g.zoneKey = key; g.shots = []; g.pools = []; g.sentries = []; g.flow = null; g.flowAt = -1; g.wave = 3; g.waves = 0;
  if (kept) { g.zone = kept.zone; g.mobs = kept.mobs; g.drops = kept.drops; g.bossId = kept.bossId; for (const m of g.mobs) { m.awake = false; m.wind = 0; m.act = null; } }
  else {
    g.zone = genZone(key, (g.seed + g.visits++ * 7919) >>> 0, g.depth); g.mobs = []; g.drops = []; g.bossId = 0;
    for (const p of g.zone.packs) p.keys.forEach((k, i) => spawnMob(g, k, p.x + (g.rng.next() - 0.5) * 2.4, p.y + (g.rng.next() - 0.5) * 2.4, p.champ && i === 0 ? { champ: g.rng.pick(Object.keys(CHAMPS)) } : {}));
    if (g.zone.boss) { const b = spawnMob(g, g.zone.boss.key, g.zone.boss.x, g.zone.boss.y, { boss: true }); if (b) g.bossId = b.id; }
  }
  h.x = (at || g.zone.spawn).x; h.y = (at || g.zone.spawn).y; h.order = null; h.path = null; h.dir = null; h.st = newMarks();
  if (!g.found.includes(key)) g.found.push(key);
  if (g.zone.safe) { h.life = h.d.life; h.buffs = {}; }
  emit(g, { t: 'zone', key });
}
export function travel(g, key) { if (g.found.includes(key) && !g.hero.dead) enterZone(g, key); }
// The lantern's road: from anywhere out there straight home, and from home back to the very spot.
export function recall(g) {
  const h = g.hero;
  if (h.dead) return false;
  if (!g.zone.safe) { g.back = { key: g.zoneKey, x: h.x, y: h.y }; enterZone(g, 'keep'); return true; }
  if (!g.back) return false;
  const b = g.back; g.back = null; enterZone(g, b.key, b); return true;
}
export function respawn(g) {
  const h = g.hero, lost = Math.floor(h.gold * 0.1);
  h.dead = false; h.gold -= lost; h.deaths++; refresh(g); enterZone(g, 'keep');
  return lost;
}
const sealed = (g) => !!g.bossId && !g.opened.includes(g.zoneKey) && g.mobs.some((m) => m.id === g.bossId);

// --- marks and reactions -----------------------------------------------------------------------------------------
const isHero = (g, u) => u === g.hero;
function react(g, u, kind) { emit(g, { t: 'react', kind, x: u.x, y: u.y }); }
function addMark(g, u, key, n) {
  if (n <= 0 || (u.hp !== undefined && u.hp <= 0)) return;
  const st = u.st, long = !isHero(g, u) && has(g, 'circlet') ? 1.5 : 1;
  if (u.def && MARK_EL[key] && u.def.resist === MARK_EL[key]) { react(g, u, 'immune'); return; }
  if (key === 'burn') { st.burn = Math.min(st.burn + n, n * 6); st.burnT = 4 * long; }
  else if (key === 'poison') { st.poison = Math.min(st.poison + n, n * 8); st.poisonT = 7 * long; }
  else if (key === 'wet') st.wet = Math.max(st.wet, n * long);
  else if (key === 'chill') st.chill = Math.max(st.chill, n * long);
  else if (key === 'weak') st.weak = Math.max(st.weak, n);
  else if (key === 'oil') { st.oil = Math.min(9, st.oil + n); st.oilT = 9 * long; if (st.burn > 0) explode(g, u); }
}
function freeze(g, u, secs) {
  const st = u.st;
  if (st.frozen > 0) return;
  if (st.immune > 0 || isHero(g, u)) { st.chill = Math.max(st.chill, secs); if (isHero(g, u)) st.slow = Math.max(st.slow, 1); return; }
  st.frozen = secs * (u.boss ? 0.45 : 1); st.immune = st.frozen + (u.boss ? 7 : 3); st.chill = 0; st.wet = 0;
  react(g, u, 'freeze');
}
function explode(g, u) {
  const st = u.st, n = st.oil, big = has(g, 'flint') ? 1.5 : 1;
  st.oil = 0; st.oilT = 0;
  react(g, u, 'explode');
  if (isHero(g, u)) { hurtHero(g, n * 0.03 * g.hero.d.life, 'fire', null); return; }
  const dmg = n * g.hero.d.avg * 0.85 * big * (1 + (g.hero.d.oilPct + g.hero.d.firePct) / 100), burn = g.hero.d.avg * 0.2;
  for (const m of [...g.mobs]) { const d = dist(m, u); if (m !== u && d < 2.5 * big) { rawDamage(g, m, dmg * 0.5, 'blast'); if (m.hp > 0) addMark(g, m, 'burn', burn); } }
  rawDamage(g, u, dmg, 'blast');
}
// An element touches a unit: what is already on it reacts. Returns what the blow itself is multiplied by.
function touch(g, u, el) {
  const st = u.st;
  if ((el === 'fire' || el === 'storm') && st.oil > 0) explode(g, u);
  if (u.hp !== undefined && u.hp <= 0) return 1;
  if (el === 'fire') {
    if (st.frozen > 0) { st.frozen = 0; st.wet = 2; react(g, u, 'thaw'); }
    else if (st.wet > 0) { st.wet = 0; react(g, u, 'steam'); if (!isHero(g, u)) for (const m of g.mobs) if (dist(m, u) < 3.2) addMark(g, m, 'weak', 5); }
    st.chill = 0;
  } else if (el === 'water') {
    if (st.burn > 0) { const n = st.burn * 4; st.burn = 0; st.burnT = 0; react(g, u, 'scald'); if (isHero(g, u)) hurtHero(g, n, null, null); else rawDamage(g, u, n, 'steam'); }
    if (st.chill > 0 && !(u.hp <= 0)) freeze(g, u, 2.4);
  } else if (el === 'frost') {
    if (st.burn > 0) { st.burn = 0; st.burnT = 0; react(g, u, 'quench'); }
    if (st.wet > 0) freeze(g, u, 2.4);
  } else if (el === 'storm' && st.wet > 0 && !isHero(g, u)) { st.wet = 0; react(g, u, 'conduct'); return 2; }
  return 1;
}
// Damage with no element and no reaction: burns, blasts, thorns. Handles the death.
function rawDamage(g, m, n, kind) {
  if (m.hp <= 0 || !(n > 0)) return;
  n = Math.max(1, Math.round(n));
  m.hp -= n; m.awake = true;
  emit(g, { t: 'hit', id: m.id, x: m.x, y: m.y, n, kind });
  if (m.hp <= 0) kill(g, m);
}
// The hero strikes a foe. `o`: { el, mark: [key, amount], crit, basic, arc: false for a blow that is already an arc }.
export function hitMob(g, m, amount, o = {}) {
  if (m.hp <= 0) return;
  const h = g.hero, d = h.d, el = o.el || null, iced = m.st.frozen > 0; // the blow that freezes is not the blow that shatters
  let k = el ? touch(g, m, el) : 1;
  if (m.hp <= 0) return;
  if (el) k *= 1 + (d[el + 'Pct'] || 0) / 100;
  if (el && m.def.weak === el) k *= 1.5; else if (el && m.def.resist === el) k *= 0.5;
  if (m.def.armor && (!el || m.def.weak !== el)) k *= 1 - m.def.armor;
  if (h.buffs.atk) k *= 1.5;
  if (iced && m.st.frozen > 0 && el !== 'fire') { k *= has(g, 'pick') ? 3 : 2; m.st.frozen = 0; react(g, m, 'shatter'); }
  if (o.crit) k *= 2;
  const n = Math.max(1, Math.round(amount * k));
  m.hp -= n; m.awake = true;
  emit(g, { t: 'hit', id: m.id, x: m.x, y: m.y, n, kind: el || 'hit', crit: !!o.crit });
  if (k >= 2 && el === 'storm' && o.arc !== false) for (const f of [...g.mobs]) if (f !== m && dist(f, m) < 3.6) { emit(g, { t: 'arc', x0: m.x, y0: m.y, x1: f.x, y1: f.y }); hitMob(g, f, n * (has(g, 'rod') ? 1 : 0.5) / (f.def.weak === 'storm' ? 1.5 : 1), { el: 'storm', arc: false }); }
  if (o.basic && d.lifeOnHit) h.life = Math.min(d.life, h.life + d.lifeOnHit);
  if (m.hp <= 0) { kill(g, m); return; }
  if (o.mark) addMark(g, m, o.mark[0], o.mark[1]);
  if (h.buffs.venom && (o.basic || o.blade)) addMark(g, m, 'poison', h.buffs.venomN);
}
// Put something on the ground near (x, y), where a hero can reach it.
function dropAt(g, x, y, d) {
  let px = x, py = y;
  for (let n = 0; n < 24; n++) { const a = g.rng.next() * 6.283, r = 0.3 + g.rng.next() * (0.8 + n * 0.08); px = x + Math.cos(a) * r; py = y + Math.sin(a) * r; if (fits(g.zone, px, py, 0.3)) break; px = g.hero.x; py = g.hero.y; }
  g.drops.push({ id: g.nextId++, x: px, y: py, ...d }); emit(g, { t: 'drop' });
}
function kill(g, m) {
  const i = g.mobs.indexOf(m), h = g.hero;
  if (i < 0) return;
  g.mobs.splice(i, 1); m.hp = 0;
  emit(g, { t: 'die', id: m.id, x: m.x, y: m.y, boss: !!m.boss });
  if (m.champ === 'volatile') { emit(g, { t: 'react', kind: 'explode', x: m.x, y: m.y }); if (dist(m, h) < 2.4) hurtHero(g, m.dmg * 1.6, 'fire', null); }
  if (m.brood) return; // what a warden calls up is worth nothing
  g.stats.kills++; h.kills++;
  const tier = m.def.tier, ilvl = m.lvl;
  gainXp(g, [0, 5, 9, 14, 70, 180][tier] * (1 + 0.22 * (m.lvl - 1)) * (m.champ ? 3 : 1) * (m.horde ? 0.25 : 1) * (h.buffs.lore ? 1.5 : 1) * (1 + h.d.xpPct / 100));
  if (h.d.lifeOnKill) h.life = Math.min(h.d.life, h.life + h.d.lifeOnKill);
  if (has(g, 'cleaver')) h.life = Math.min(h.d.life, h.life + h.d.life * 0.1);
  if (has(g, 'spurs')) h.buffs.haste = Math.max(h.buffs.haste || 0, 3);
  const drop = (d) => dropAt(g, m.x, m.y, d);
  if (m.boss) {
    h.offers.push({ kind: 'chest', lvl: ilvl + 2, least: 'rare', from: m.key });
    drop({ gold: Math.round((40 + ilvl * 12) * (1 + h.d.goldPct / 100)) }); drop({ potion: 'life' }); drop({ potion: 'life' });
    if (!g.opened.includes(g.zoneKey)) g.opened.push(g.zoneKey);
    emit(g, { t: 'sigil', key: m.key, king: m.key === 'king' });
    return;
  }
  const rich = m.horde ? 0.3 : 1; // a horde is many, and carries little
  if (m.champ) h.offers.push({ kind: 'chest', lvl: ilvl + 1, least: 'magic', from: m.key }); // things to wear come only as a choice
  if (g.rng.chance(0.4 * rich)) drop({ gold: Math.max(1, Math.round((2 + ilvl * 1.4) * (0.6 + g.rng.next()) * tier * (m.champ ? 3 : 1) * (1 + h.d.goldPct / 100))) });
  if (g.rng.chance(0.06 * rich)) drop({ potion: 'life' });
}
export function gainXp(g, n) {
  const h = g.hero;
  h.xp += Math.round(n);
  while (h.xp >= xpToNext(h.level)) {
    h.xp -= xpToNext(h.level); h.level++; h.offers.push({ kind: 'level', level: h.level });
    refresh(g); h.life = h.d.life;
    emit(g, { t: 'level', level: h.level });
  }
}

// --- choices: a level puts three cards on the table, and so does a chest, a champion or a warden -----------------------
// An offer is { kind: 'level', level } or { kind: 'chest', lvl, least }, queued on hero.offers. Its cards are drawn the
// first time it is looked at, so each draw sees the choices made before it. A card is { t: 'learn' | 'rank', id } |
// { t: 'perk', key } | { t: 'item', item } | { t: 'forge', key }: wear this, or make what is worn there better.
function draw(g, o) {
  const h = g.hero, rng = g.rng, skills = HEROES[h.cls].skills, cards = [];
  if (o.kind === 'level') {
    const due = skills.filter((id) => !h.ranks[id] && SKILLS[id].at <= h.level);
    if (due.length) cards.push({ t: 'learn', id: rng.pick(due) }); // a skill that is due is always on the table
    const pool = [...skills.filter((id) => h.ranks[id] && h.ranks[id] < MAX_RANK).map((id) => ({ t: 'rank', id })), ...Object.keys(PERKS).filter((k) => (h.perks[k] || 0) < PERKS[k].max).map((key) => ({ t: 'perk', key }))];
    while (cards.length < 3 && pool.length) cards.push(pool.splice(rng.int(pool.length), 1)[0]);
  } else {
    const slots = ['weapon', 'weapon', 'offhand', 'head', 'body', 'feet', 'charm'];
    const worn = slotKeys().filter((k) => h.eq[k] && !(h.eq[k].plus >= MAX_FORGE)), n = worn.length ? 2 : 3;
    for (let i = 0; i < n; i++) { const slot = rng.pick(slots); slots.splice(0, slots.length, ...slots.filter((x) => x !== slot)); cards.push({ t: 'item', item: makeItem(rng, o.lvl, { find: h.d.findPct + 40, least: o.least, slot }) }); }
    if (worn.length) cards.push({ t: 'forge', key: worn.includes('weapon') && rng.chance(0.5) ? 'weapon' : rng.pick(worn) });
  }
  return cards;
}
export function offer(g) { const o = g.hero.offers[0]; if (o && !o.cards) o.cards = draw(g, o); return o || null; }
export function choose(g, i) {
  const h = g.hero, o = offer(g), c = o && o.cards[i];
  if (!c) return false;
  if (c.t === 'learn' || c.t === 'rank') h.ranks[c.id] = (h.ranks[c.id] || 0) + 1;
  else if (c.t === 'perk') h.perks[c.key] = (h.perks[c.key] || 0) + 1;
  else if (c.t === 'item') { h.inv.push(c.item); equip(g, h.inv.length - 1); if (h.inv.length > INV) dropAt(g, h.x, h.y, { item: h.inv.pop() }); } // what it replaces goes to the pack
  else if (c.t === 'forge' && h.eq[c.key] && !(h.eq[c.key].plus >= MAX_FORGE)) forge(h.eq[c.key]);
  const was = h.d.life; h.offers.shift(); refresh(g); h.life = Math.min(h.d.life, h.life + Math.max(0, h.d.life - was)); // more life comes filled
  emit(g, { t: 'chose', card: c });
  return true;
}
// Forging: everything an item gives, a fifth more (whole numbers at least one more), and a +1 on its name; at most
// MAX_FORGE times, so no number runs away.
export const MAX_FORGE = 5;
export function forge(it) {
  const up = (n) => Math.max(n + 1, Math.round(n * (1 + FORGE)));
  it.plus = (it.plus || 0) + 1; it.name = it.name.replace(/ \+\d+$/, '') + ' +' + it.plus;
  if (it.base.dmg) it.base.dmg = it.base.dmg.map(up);
  for (const src of [it.base, it.stats]) for (const k in src) if (k !== 'dmg' && k !== 'aps' && k !== 'skills') src[k] = PCT.includes(k) ? up(src[k]) : r1(src[k] * (1 + FORGE));
  return it;
}
// A foe (or the ground) hurts the hero.
function hurtHero(g, n, el, src) {
  const h = g.hero, d = h.d;
  if (h.dead || !(n > 0)) return;
  const lvl = src ? src.lvl : g.zone.lvl;
  let k = 1 - d.armor / (d.armor + 30 + 9 * lvl) * (el ? 0.5 : 1);
  if (el) k *= 1 - d.resAll / 100;
  if (h.buffs.aegis) k *= SKILLS.aegis.ward;
  if (h.buffs.def) k *= 0.67;
  k *= 1 - d.guard / 100;
  if (src && src.st.weak > 0) k *= 0.75;
  n = Math.max(1, Math.round(n * k));
  h.life -= n;
  emit(g, { t: 'hurt', n, x: h.x, y: h.y, el });
  if (src && src.hp > 0) {
    if (d.thorns) rawDamage(g, src, d.thorns, 'thorns');
    if (src.hp > 0 && has(g, 'thornmail')) addMark(g, src, 'poison', d.avg * 0.12);
    if (src.hp > 0 && h.buffs.aegis) addMark(g, src, 'chill', SKILLS.aegis.chillBack);
  }
  if (h.life <= 0) { h.life = 0; h.dead = true; h.order = null; h.path = null; emit(g, { t: 'dead' }); }
}

// --- what the player can ask for -------------------------------------------------------------------------------------
// An order: { kind: 'move', x, y } | { kind: 'pick', id } | { kind: 'use', id }. Fighting is not an order: it happens.
export function order(g, o) {
  const h = g.hero, was = h.order;
  if (h.dead || !['move', 'pick', 'use'].includes(o.kind)) return;
  if (was && was.kind === o.kind && (o.kind === 'move' ? Math.hypot(was.x - o.x, was.y - o.y) < 0.4 && h.path : was.id === o.id)) return; // the same order again: carry on
  h.order = o; h.path = null; h.repath = 0;
}
const roll = (g) => { const d = g.hero.d; return d.dmg[0] + g.rng.next() * (d.dmg[1] - d.dmg[0]); };
const crit = (g) => g.rng.next() * 100 < g.hero.d.crit;
const within = (g, x, y, r) => g.mobs.filter((m) => Math.hypot(m.x - x, m.y - y) < r + m.r);
function shoot(g, from, ang, o) { g.shots.push({ id: g.nextId++, x: from.x, y: from.y, vx: Math.cos(ang) * o.speed, vy: Math.sin(ang) * o.speed, life: (o.range || 9) / o.speed, hit: [], ...o }); }
export function canCast(g, id) {
  const h = g.hero, s = SKILLS[id];
  return !!s && rankOf(g, id) > 0 && !h.dead && !g.zone.safe && !(h.cds[id] > 0);
}
export function cast(g, id, tx, ty) {
  if (!canCast(g, id)) return false;
  const h = g.hero, s = SKILLS[id], rank = rankOf(g, id), k = 1 + 0.15 * (rank - 1);
  let ang = Math.atan2(ty - h.y, tx - h.x);
  if (!Number.isFinite(ang)) ang = h.face;
  h.cds[id] = s.cd * (has(g, 'hourglass') ? 0.75 : 1) * (1 - h.d.cdPct / 100);
  const d = h.d, markOf = (m) => (m ? [m[0], m[0] === 'burn' ? m[1] * d.avg * 0.13 * k : m[0] === 'poison' ? m[1] * d.avg * 0.1 * k : m[1]] : null), mark = markOf(s.mark);
  const R = (s.r || 0) * (1 + d.area / 100), reach = Math.min(Math.hypot(tx - h.x, ty - h.y), s.range || 99), px = h.x + Math.cos(ang) * reach, py = h.y + Math.sin(ang) * reach;
  emit(g, { t: 'cast', id, el: s.el, kind: s.kind, x: px, y: py, r: R, ang });
  if (s.kind === 'bolt') { const n = (s.n || 1) + d.bolts; for (let i = 0; i < n; i++) shoot(g, h, ang + (i - (n - 1) / 2) * (s.spread || 0.18), { by: 'hero', speed: s.speed, dmg: roll(g) * s.dmg * k, el: s.el, mark, pierce: s.pierce || 0, splash: (s.splash || 0) * (1 + d.area / 100), crit: crit(g), blade: id === 'knives' }); }
  else if (s.kind === 'burst') {
    for (const m of within(g, px, py, R)) hitMob(g, m, roll(g) * s.dmg * k, { el: s.el, mark });
    if (s.zone) g.pools.push({ x: px, y: py, r: R, t: s.zone.dur, tick: s.zone.tick, next: s.zone.tick, dmg: s.zone.dmg * k, el: s.el, mark, slow: s.zone.slow || 0 });
  } else if (s.kind === 'nova') { for (let i = 0; i < (s.hits || 1); i++) for (const m of within(g, h.x, h.y, R)) { hitMob(g, m, roll(g) * s.dmg * k, { el: s.el, mark, crit: crit(g), blade: id === 'whirl' }); if (s.freeze && m.hp > 0) freeze(g, m, s.freeze); } }
  else if (s.kind === 'cone') { for (const m of within(g, h.x, h.y, R)) { let da = Math.atan2(m.y - h.y, m.x - h.x) - ang; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < s.arc || dist(m, h) < 1) hitMob(g, m, roll(g) * s.dmg * k, { el: s.el, mark, crit: crit(g) }); } }
  else if (s.kind === 'chain') {
    let at = g.mobs.filter((m) => Math.hypot(m.x - tx, m.y - ty) < 2.5 && dist(m, h) < s.range + 2).sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))[0] || within(g, h.x, h.y, s.range).sort((a, b) => dist(a, h) - dist(b, h))[0];
    let from = h, dmg = roll(g) * s.dmg * k; const done = [];
    for (let i = 0; i < s.hops && at; i++) {
      emit(g, { t: 'arc', x0: from.x, y0: from.y, x1: at.x, y1: at.y }); done.push(at); hitMob(g, at, dmg, { el: 'storm' }); dmg *= s.fall; from = at;
      at = g.mobs.filter((m) => !done.includes(m) && dist(m, from) < 4.5).sort((a, b) => dist(a, from) - dist(b, from))[0];
    }
  } else if (s.kind === 'dash') {
    let x = h.x, y = h.y; const hit = [];
    for (let i = 0; i < reach * 4; i++) { const nx = x + Math.cos(ang) * 0.25, ny = y + Math.sin(ang) * 0.25; if (!fits(g.zone, nx, ny, h.r)) break; x = nx; y = ny; for (const m of within(g, x, y, 0.9)) if (!hit.includes(m)) { hit.push(m); hitMob(g, m, roll(g) * s.dmg * k, { el: s.el, crit: crit(g), blade: true }); } }
    h.x = x; h.y = y; h.path = null; h.buffs.haste = Math.max(h.buffs.haste || 0, s.haste);
  } else if (s.kind === 'buff') {
    if (id === 'thunderhead') { h.buffs.storm = s.dur; h.buffs.stormN = s.strike.dmg * k; h.buffs.stormAt = 0.2; }
    else if (id === 'aegis') h.buffs.aegis = s.dur + rank * 0.4;
    else if (id === 'venom') { h.buffs.venom = s.dur; h.buffs.venomN = s.poison * d.avg * 0.1 * k; }
  } else if (s.kind === 'sentry') { if (g.sentries.length >= 3) g.sentries.shift(); g.sentries.push({ id: g.nextId++, x: px, y: py, t: s.dur, rate: s.rate, next: 0.3, range: s.range, dmg: s.dmg * k, el: s.el, mark }); }
  return true;
}
export function drink(g, kind = 'life') {
  const h = g.hero;
  if (h.dead || !(h.potions[kind] > 0) || h.cds['potion' + kind] > 0 || h.life >= h.d.life) return false;
  h.potions[kind]--; h.cds['potion' + kind] = 1.5;
  h.life = Math.min(h.d.life, h.life + h.d.life * 0.45);
  emit(g, { t: 'drink', kind });
  return true;
}
// The pack. Wearing an item takes the first free slot of its kind, or changes places with what is worn there.
export function equip(g, i) {
  const h = g.hero, it = h.inv[i];
  if (!it) return false;
  const n = SLOTS[it.slot][1], keys = n > 1 ? Array.from({ length: n }, (_, k) => it.slot + k) : [it.slot];
  const key = keys.find((k) => !h.eq[k]) || keys.reduce((a, b) => (itemScore(h.eq[b]) < itemScore(h.eq[a]) ? b : a));
  const old = h.eq[key];
  h.eq[key] = it; if (old) h.inv[i] = old; else h.inv.splice(i, 1);
  refresh(g); return true;
}
export function unequip(g, key) { const h = g.hero; if (!h.eq[key] || h.inv.length >= INV) return false; h.inv.push(h.eq[key]); delete h.eq[key]; refresh(g); return true; }
export function dropItem(g, i) { const h = g.hero, it = h.inv[i]; if (!it) return false; h.inv.splice(i, 1); dropAt(g, h.x, h.y, { item: it }); return true; }
const atShop = (g) => g.zone.safe;
export function sell(g, i) { const h = g.hero, it = h.inv[i]; if (!it || !atShop(g)) return 0; h.inv.splice(i, 1); const n = sellPrice(it); h.gold += n; return n; }
export function buyPotion(g, kind) { const h = g.hero, p = potionPrice(g); if (!atShop(g) || h.gold < p || h.potions[kind] >= POTION_MAX) return false; h.gold -= p; h.potions[kind]++; return true; }
export function gamble(g) { const h = g.hero, p = gamblePrice(g); if (!atShop(g) || h.gold < p || h.inv.length >= INV) return null; h.gold -= p; const it = makeItem(g.rng, h.level + 1, { find: 60 + h.d.findPct, least: 'magic' }); h.inv.push(it); return it; }

function pickUp(g, d) {
  const h = g.hero;
  if (d.gold) { h.gold += d.gold; g.stats.gold += d.gold; if (has(g, 'idol')) h.life = Math.min(h.d.life, h.life + 2 + h.level); }
  else if (d.potion) { if (h.potions[d.potion] >= POTION_MAX) return false; h.potions[d.potion]++; }
  else { if (h.inv.length >= INV) { emit(g, { t: 'full' }); return false; } h.inv.push(d.item); }
  g.drops.splice(g.drops.indexOf(d), 1);
  emit(g, { t: 'pick', gold: d.gold || 0, potion: d.potion || null, item: d.item || null, x: d.x, y: d.y });
  return true;
}
function use(g, o) {
  const h = g.hero, k = o.kind;
  if (k === 'gate') emit(g, { t: 'gate' });
  else if (k === 'merchant') emit(g, { t: 'shop' });
  else if (k === 'keep') { h.life = h.d.life; emit(g, { t: 'rest' }); }
  else if (k === 'exit') {
    if (sealed(g)) { emit(g, { t: 'sealed', boss: g.zone.boss.key }); return; }
    if (g.zoneKey === 'hollow') { g.depth++; g.opened = []; g.found = ['keep']; g.kept = {}; g.back = null; emit(g, { t: 'deeper', depth: g.depth }); enterZone(g, 'keep'); } else enterZone(g, o.to);
  } else if (o.used) emit(g, { t: 'spent' });
  else if (k === 'chest') {
    o.used = true; h.offers.push({ kind: 'chest', lvl: g.zone.lvl + 1, least: 'magic' });
    dropAt(g, h.x, h.y, { gold: Math.round((8 + g.zone.lvl * 4) * (0.7 + g.rng.next()) * (1 + h.d.goldPct / 100)) });
    emit(g, { t: 'open', id: o.id });
  } else if (k === 'stone') { o.used = true; h.buffs[o.stat] = 60; emit(g, { t: 'shrine', stat: o.stat, id: o.id }); }
  else if (k === 'spring') { o.used = true; h.life = h.d.life; h.st = newMarks(); emit(g, { t: 'well', id: o.id }); }
}

// --- time ----------------------------------------------------------------------------------------------------------------
// How wide a body is to the walls: never wider than a tile can vouch for, however big it looks.
const girth = (u) => Math.min(u.r, 0.45);
function slide(z, u, dx, dy) { // move, sliding along what is in the way
  const r = girth(u);
  if (fits(z, u.x + dx, u.y, r)) u.x += dx;
  if (fits(z, u.x, u.y + dy, r)) u.y += dy;
}
function walkTo(g, u, x, y, speed, dt) {
  const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy), s = Math.min(d, speed * dt);
  if (d < 1e-4) return true;
  u.face = Math.atan2(dy, dx); slide(g.zone, u, dx / d * s, dy / d * s);
  return d - s < 0.08;
}
// Burn, poison and the clocks on every mark. `hurt(n, kind)` takes what the marks deal.
function tickMarks(st, dt, half, hurt) {
  for (const k of ['wet', 'chill', 'frozen', 'weak', 'immune', 'slow']) if (st[k] > 0) st[k] = Math.max(0, st[k] - dt);
  if (st.oil > 0 && (st.oilT -= dt) <= 0) st.oil = 0;
  if (st.burn > 0) { if (half) hurt(st.burn / 2, 'burn'); if ((st.burnT -= dt) <= 0) st.burn = 0; }
  if (st.poison > 0) { if (half) hurt(st.poison / 2, 'poison'); if ((st.poisonT -= dt) <= 0) st.poison = 0; }
}

function stepHero(g, dt) {
  const h = g.hero, d = h.d, z = g.zone, who = HEROES[h.cls];
  if (h.dead) return;
  h.life = Math.min(d.life, h.life + d.lifeRegen * dt);
  for (const k in h.cds) if (h.cds[k] > 0) h.cds[k] -= dt;
  for (const k of ['aegis', 'venom', 'storm', 'haste', 'atk', 'def', 'lore']) if (h.buffs[k] > 0 && (h.buffs[k] -= dt) <= 0) delete h.buffs[k];
  const half = (h.tick += dt) >= 0.5; if (half) h.tick -= 0.5;
  tickMarks(h.st, dt, half, (n) => hurtHero(g, n, null, null));
  if (h.dead) return;
  if (h.buffs.storm && (h.buffs.stormAt -= dt) <= 0) { // the cloud overhead
    h.buffs.stormAt = SKILLS.thunderhead.strike.every;
    const near = within(g, h.x, h.y, SKILLS.thunderhead.strike.range);
    if (near.length) { const m = g.rng.pick(near); emit(g, { t: 'arc', x0: h.x, y0: h.y - 0.4, x1: m.x, y1: m.y, sky: true }); hitMob(g, m, roll(g) * h.buffs.stormN, { el: 'storm' }); }
  }
  if (has(g, 'wisp') && !z.safe && (h.wispAt = (h.wispAt || 0) - dt) <= 0) { h.wispAt = 1; const m = within(g, h.x, h.y, 6).sort((a, b) => dist(a, h) - dist(b, h))[0]; if (m) { emit(g, { t: 'arc', x0: h.x, y0: h.y, x1: m.x, y1: m.y, wisp: true }); hitMob(g, m, roll(g) * 0.6, { el: 'fire' }); } }
  // the magnet: gold and draughts come from a little way off, an item when you walk over it
  for (const dr of [...g.drops]) if (dist(dr, h) < (dr.item ? 0.9 : 2.6 * (1 + h.d.magnet / 100)) && !(dr.item && h.inv.length >= INV)) pickUp(g, dr);
  if (!z.safe) { strike(g, dt); autoCast(g); }
  const speed = d.move * (h.buffs.haste ? 1.3 : 1) * (h.st.chill > 0 || h.st.slow > 0 ? 0.7 : 1);
  if (h.dir) { const n = Math.hypot(h.dir.x, h.dir.y) || 1; h.face = Math.atan2(h.dir.y, h.dir.x); slide(z, h, h.dir.x / n * speed * dt, h.dir.y / n * speed * dt); h.order = null; h.path = null; h.moving = true; return; }
  h.moving = false;
  const o = h.order;
  if (!o) return;
  let goal = null, reach = 0, act = null;
  if (o.kind === 'move') { goal = o; reach = 0.12; act = () => { h.order = null; }; }
  else if (o.kind === 'pick') { const dr = g.drops.find((x) => x.id === o.id); if (!dr) { h.order = null; return; } goal = dr; reach = 1.0; act = () => { pickUp(g, dr); h.order = null; }; }
  else if (o.kind === 'use') { const ob = z.objects[o.id]; if (!ob) { h.order = null; return; } goal = { x: ob.x + 0.5, y: ob.y + (KINDS[ob.kind].big ? 0 : 0.5) }; reach = KINDS[ob.kind].big ? 2.4 : 1.6; act = () => { h.order = null; h.path = null; use(g, ob); }; }
  if (dist(goal, h) <= reach) { h.path = null; act(); return; }
  if (!h.path || (h.repath -= dt) <= 0) { h.path = findPath(z, h.x, h.y, goal.x, goal.y); h.repath = 2;
    // no way there on foot (across water, say): give it up, and remember that it is out of reach
    const end = h.path && h.path.length ? h.path[h.path.length - 1] : h;
    if (o.kind !== 'move' && dist(end, goal) > reach + 0.3) { (o.kind === 'use' ? z.objects[o.id] : goal).far = g.t + 6; h.order = null; h.path = null; emit(g, { t: 'noway' }); return; }
    if (!h.path) { h.order = null; return; } }
  if (!h.path.length) { // as near as the tiles allow, and still short: close the last step directly, for a moment
    h.path = null; h.repath = 0;
    if (o.kind === 'move' || (h.stall = (h.stall || 0) + dt) > 0.8) { if (o.kind !== 'move') (o.kind === 'use' ? z.objects[o.id] : goal).far = g.t + 6; h.order = null; h.stall = 0; return; }
    walkTo(g, h, goal.x, goal.y, speed, dt); return;
  }
  h.stall = 0;
  h.moving = true;
  // skip to the farthest bend that can be walked to in a straight line
  while (h.path.length > 1 && straight(z, h, h.path[1])) h.path.shift();
  if (walkTo(g, h, h.path[0].x, h.path[0].y, speed, dt)) { h.path.shift(); if (!h.path.length && o.kind === 'move') { h.path = null; h.order = null; } }
}
// --- what the hero does by itself -------------------------------------------------------------------------------
const nearest = (g, r, from = g.hero) => { let best = null, bd = r; for (const m of g.mobs) { const d = dist(m, from) - m.r; if (d < bd) { bd = d; best = m; } } return best; };
function densest(g, r, reach) { // the foe with the most others around it
  const h = g.hero; let best = null, bn = 0;
  for (const m of g.mobs) { if (dist(m, h) > reach) continue; let n = 0; for (const f of g.mobs) if (dist(f, m) < r) n++; if (n > bn) { bn = n; best = m; } }
  return best;
}
// The plain attack: at the nearest foe in reach, whenever it is ready. A blade sweeps everything in front of it;
// a bolt flies at the one.
function strike(g, dt) {
  const h = g.hero, d = h.d, b = HEROES[h.cls].basic;
  if ((h.atk -= dt) > 0) return;
  const m = nearest(g, b.range + 0.3);
  if (!m || (b.shot && !clearShot(g.zone, h.x, h.y, m.x, m.y))) { h.atk = 0; return; }
  h.atk = 1 / d.aps;
  const ang = Math.atan2(m.y - h.y, m.x - h.x), mark = b.mark ? [b.mark[0], b.mark[0] === 'burn' ? b.mark[1] * d.avg * 0.13 : b.mark[1]] : null;
  if (!h.moving) h.face = ang;
  emit(g, { t: 'swing', who: 'hero', r: b.shot ? 0 : b.range + 0.3, el: d.wel || b.el });
  const hit = b.shot ? [] : within(g, h.x, h.y, b.range + 0.3);
  if (b.shot) shoot(g, h, ang, { by: 'hero', speed: b.shot, dmg: roll(g) * (b.dmg || 1), el: b.el, mark, pierce: 0, splash: 0, crit: crit(g), basic: true });
  for (const f of hit) { hitMob(g, f, roll(g) * (b.dmg || 1), { el: b.el, mark, crit: crit(g), basic: true }); weaponTouch(g, f); }
}
// What the worn weapon's element adds to a plain blow that landed on `m`.
function weaponTouch(g, m) {
  const d = g.hero.d, el = d.wel;
  if (!el || m.hp <= 0) return;
  const key = WEAPON_EL[el][2];
  if (key) addMark(g, m, key, key === 'burn' ? d.avg * 0.1 : key === 'poison' ? d.avg * 0.08 : 1.2);
  else if (el === 'storm' && g.rng.next() < 0.3) { const f = g.mobs.find((x) => x !== m && x.hp > 0 && dist(x, m) < 3.5); if (f) { emit(g, { t: 'arc', x0: m.x, y0: m.y, x1: f.x, y1: f.y }); hitMob(g, f, roll(g) * 0.5, { el: 'storm', arc: false }); } }
}
// Every learned skill casts itself when it is ready and has something worth casting at.
export function autoCast(g) {
  const h = g.hero;
  for (const id of HEROES[h.cls].skills) {
    if (!canCast(g, id)) continue;
    const s = SKILLS[id];
    let t = null;
    if (s.kind === 'burst') t = densest(g, s.r, s.range);
    else if (s.kind === 'nova') t = nearest(g, s.r - 0.4) && h;
    else if (s.kind === 'cone') t = nearest(g, s.r - 0.3);
    else if (s.kind === 'buff') t = nearest(g, 5.5) && h;
    else if (s.kind === 'sentry') t = nearest(g, s.range - 1) && h;
    else if (s.kind === 'dash') t = h.moving && nearest(g, 6) ? { x: h.x + Math.cos(h.face) * s.range, y: h.y + Math.sin(h.face) * s.range } : null; // a burst of the way you run
    else t = nearest(g, s.range || 8.5); // bolt, chain
    if (t) cast(g, id, t.x, t.y);
  }
}
// The hordes: out in the wild more foes keep coming from beyond sight: sooner, more of them and a level higher
// every 8 waves, the longer you stay. They are worth less than the packs the land was made with.
export const HORDE_CAP = 70;
function stepHorde(g, dt) {
  const z = g.zone, h = g.hero;
  if (z.safe || h.dead || (g.wave -= dt) > 0) return;
  g.waves++; g.wave = Math.max(1.2, 3.5 - g.waves * 0.05);
  if (g.mobs.filter((m) => m.horde).length >= HORDE_CAP) return;
  const keys = g.rng.pick(ZONES[g.zoneKey].groups), n = 4 + Math.min(10, Math.floor(g.waves / 4));
  for (let tries = 0; tries < 12; tries++) {
    const a = g.rng.next() * 6.283, r = 11 + g.rng.next() * 4, x = h.x + Math.cos(a) * r, y = h.y + Math.sin(a) * r, tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= z.W || ty >= z.H || !(g.flow[ty * z.W + tx] >= 9 && g.flow[ty * z.W + tx] < 20)) continue;
    for (let i = 0; i < n; i++) spawnMob(g, keys[i % keys.length], x + (g.rng.next() - 0.5) * 2, y + (g.rng.next() - 0.5) * 2, { horde: true, awake: true, up: Math.floor(g.waves / 8) });
    return;
  }
}
function straight(z, a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 4); for (let i = 1; i <= n; i++) if (!fits(z, a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, a.r)) return false; return true; }

function mobShot(g, m, ang, k = 1) { shoot(g, m, ang, { by: 'mob', speed: m.boss ? 8 : 7, dmg: m.dmg * k, el: m.def.shot || m.def.el || null, mark: m.def.mark || null, lvl: m.lvl, src: m.id, range: 10 }); }
function mobMark(g, m) {
  const h = g.hero, mk = m.champ === 'burning' ? ['burn', 2] : m.champ === 'frostbound' ? ['chill', 2] : m.def.mark;
  if (!mk || h.dead) return;
  addMark(g, h, mk[0], mk[0] === 'burn' || mk[0] === 'poison' ? mk[1] * m.dmg * 0.07 : mk[1]);
}
function stepMob(g, m, dt, half) {
  const h = g.hero, z = g.zone, def = m.def, st = m.st;
  tickMarks(st, dt, half, (n, kind) => rawDamage(g, m, n * (def.resist === (kind === 'burn' ? 'fire' : 'earth') ? 0.5 : 1), kind));
  if (m.hp <= 0) return;
  if (def.regen && half && m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * def.regen / 2);
  const d = dist(m, h);
  if (!m.awake) { if (d < (m.boss ? 9 : 8) && !h.dead) { m.awake = true; if (m.boss) emit(g, { t: 'boss', key: m.key, id: m.id }); for (const f of g.mobs) if (!f.awake && dist(f, m) < 4) f.awake = true; } return; }
  if (d > 24 || h.dead) { if (m.horde) g.mobs.splice(g.mobs.indexOf(m), 1); m.awake = false; m.wind = 0; return; }
  if (st.frozen > 0) return;
  const slow = (st.chill > 0 ? (m.boss ? 0.8 : 0.6) : 1) * (st.slow > 0 ? 0.65 : 1), speed = m.spd * slow, ang = Math.atan2(h.y - m.y, h.x - m.x);
  m.face = ang;
  if (m.wind > 0) { // the blow it has begun
    if ((m.wind -= dt * slow) > 0) return;
    const a = m.act;
    if (a === 'hit') { if (d <= m.reach + 0.7) { hurtHero(g, m.dmg * (0.85 + g.rng.next() * 0.3), def.el || null, m); mobMark(g, m); if ((m.champ === 'leeching' || def.leech) && m.hp > 0) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.06); } }
    else if (a === 'shot') mobShot(g, m, ang + (g.rng.next() - 0.5) * 0.12);
    else if (a === 'hex') { addMark(g, h, 'weak', 5); emit(g, { t: 'hex', x: h.x, y: h.y }); }
    else if (a === 'nova') { emit(g, { t: 'nova', x: m.x, y: m.y, r: 3.8, el: def.el }); if (d < 3.8) { hurtHero(g, m.dmg * 1.9, def.el || null, m); mobMark(g, m); } }
    else if (a === 'volley') for (let i = -3; i <= 3; i++) mobShot(g, m, ang + i * 0.2, 0.8);
    else if (a === 'summon') { for (let i = 0; i < 3 && g.mobs.filter((x) => x.brood === m.id).length < 6; i++) { const b = spawnMob(g, def.brood, m.x + (g.rng.next() - 0.5) * 3, m.y + (g.rng.next() - 0.5) * 3, { brood: m.id }); if (b) b.awake = true; } }
    m.act = null;
    return;
  }
  if (m.cd > 0) m.cd -= dt * slow;
  const begin = (act, wind, cd) => { m.act = act; m.wind = wind; m.cd = cd; emit(g, { t: 'wind', id: m.id, act, x: m.x, y: m.y, r: act === 'nova' ? 3.8 : 0, wind }); };
  if (m.boss && (m.moveAt -= dt) <= 0) { m.moveAt = 4.5; const mv = def.moves[m.casts++ % def.moves.length]; begin(mv, mv === 'nova' ? 1.0 : 0.6, 1.2); return; }
  const ranged = def.ai === 'ranged' || def.ai === 'caster';
  m.reach = (ranged ? 7 : 0.75) + m.r + h.r;
  if (ranged) {
    const sees = d < 7.5 && clearShot(z, m.x, m.y, h.x, h.y);
    if (sees && m.cd <= 0) { if (def.hex && m.casts++ % 3 === 2) begin('hex', 0.7, 2.2); else begin('shot', 0.45, def.ai === 'caster' ? 1.9 : 1.6); return; }
    if (sees && d < 3.2) { slide(z, m, -Math.cos(ang) * speed * 0.8 * dt, -Math.sin(ang) * speed * 0.8 * dt); return; }
    if (sees && d < 6) return;
  } else {
    if (d <= m.reach) { if (m.cd <= 0) begin('hit', m.boss ? 0.5 : 0.36, (m.champ === 'swift' ? 0.75 : 1.15)); return; }
    if (def.ai === 'charge') {
      if (m.dash > 0) { m.dash -= dt; slide(z, m, Math.cos(m.dashA) * speed * 2.4 * dt, Math.sin(m.dashA) * speed * 2.4 * dt); return; }
      if ((m.dashCd -= dt) <= 0 && d > 2.5 && d < 7 && clearShot(z, m.x, m.y, h.x, h.y)) { m.dash = 0.7; m.dashA = ang; m.dashCd = 3 + g.rng.next() * 2; emit(g, { t: 'dash', id: m.id }); return; }
    }
  }
  // follow the hero's trail: step to the neighbouring tile that is nearer on foot
  const tx = Math.floor(m.x), ty = Math.floor(m.y), W = z.W, here = g.flow[ty * W + tx];
  let bx = h.x, by = h.y;
  if (here > 1.5 && here < Infinity) {
    let best = here;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = tx + dx, ny = ty + dy;
      if (blocked(z, nx, ny) || (dx && dy && (blocked(z, tx + dx, ty) || blocked(z, tx, ty + dy)))) continue;
      const f = g.flow[ny * W + nx]; if (f < best) { best = f; bx = nx + 0.5; by = ny + 0.5; }
    }
  }
  walkTo(g, m, bx, by, speed, dt); m.face = ang;
}

function stepShots(g, dt) {
  const z = g.zone, h = g.hero;
  for (const s of [...g.shots]) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    const tx = Math.floor(s.x), ty = Math.floor(s.y), wall = tx < 0 || ty < 0 || tx >= z.W || ty >= z.H || z.type[ty * z.W + tx] > 3;
    let gone = wall || s.life <= 0;
    if (!gone && s.by === 'hero') {
      for (const m of [...g.mobs]) {
        if (s.hit.includes(m.id) || Math.hypot(m.x - s.x, m.y - s.y) > m.r + 0.3) continue;
        s.hit.push(m.id);
        if (s.splash) { gone = true; break; }
        hitMob(g, m, s.dmg, { el: s.el, mark: s.mark, crit: s.crit, basic: s.basic, blade: s.blade }); if (s.basic) weaponTouch(g, m);
        if (s.pierce-- <= 0) { gone = true; break; }
      }
    } else if (!gone && !h.dead && Math.hypot(h.x - s.x, h.y - s.y) < h.r + 0.25) {
      const src = g.mobs.find((m) => m.id === s.src) || { lvl: s.lvl, st: newMarks(), hp: 0 };
      hurtHero(g, s.dmg, s.el, src); if (s.mark && !h.dead) addMark(g, h, s.mark[0], s.mark[0] === 'burn' || s.mark[0] === 'poison' ? s.mark[1] * s.dmg * 0.07 : s.mark[1]);
      gone = true;
    }
    if (gone) {
      if (s.splash && s.by === 'hero') { emit(g, { t: 'splash', x: s.x, y: s.y, r: s.splash, el: s.el }); for (const m of within(g, s.x, s.y, s.splash)) hitMob(g, m, s.dmg, { el: s.el, mark: s.mark, crit: s.crit }); }
      g.shots.splice(g.shots.indexOf(s), 1);
    }
  }
}

export function step(g, dt) {
  const h = g.hero;
  g.t += dt;
  stepHero(g, dt);
  const tile = Math.floor(h.y) * g.zone.W + Math.floor(h.x);
  if (tile !== g.flowAt || !g.flow) { g.flow = flowFrom(g.zone, h.x, h.y, 22); g.flowAt = tile; }
  stepHorde(g, dt);
  const half = Math.floor(g.t * 2) !== Math.floor((g.t - dt) * 2);
  for (const m of [...g.mobs]) if (m.hp > 0) stepMob(g, m, dt, half);
  // nobody stands inside anybody: awake foes push apart, and away from the hero
  const up = g.mobs.filter((m) => m.awake);
  for (let i = 0; i < up.length; i++) {
    const a = up[i];
    for (let j = i + 1; j < up.length; j++) { const b = up[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, o = a.r + b.r - d; if (o > 0) { const px = dx / d * o / 2, py = dy / d * o / 2; slide(g.zone, a, -px, -py); slide(g.zone, b, px, py); } }
    const dx = a.x - h.x, dy = a.y - h.y, d = Math.hypot(dx, dy) || 0.01, o = a.r + h.r - d; if (o > 0) slide(g.zone, a, dx / d * o, dy / d * o);
  }
  stepShots(g, dt);
  for (const p of [...g.pools]) { // what lies on the ground
    p.t -= dt;
    if ((p.next -= dt) <= 0) { p.next += p.tick; for (const m of within(g, p.x, p.y, p.r)) { hitMob(g, m, roll(g) * p.dmg, { el: p.el, mark: p.mark }); if (p.slow && m.hp > 0) m.st.slow = Math.max(m.st.slow, p.slow); } }
    if (p.t <= 0) g.pools.splice(g.pools.indexOf(p), 1);
  }
  for (const s of [...g.sentries]) {
    s.t -= dt;
    if ((s.next -= dt) <= 0) { const m = within(g, s.x, s.y, s.range).filter((x) => clearShot(g.zone, s.x, s.y, x.x, x.y)).sort((a, b) => dist(a, s) - dist(b, s))[0]; s.next = m ? s.rate : 0.2; if (m) shoot(g, s, Math.atan2(m.y - s.y, m.x - s.x), { by: 'hero', speed: 12, dmg: roll(g) * s.dmg, el: s.el, mark: s.mark, pierce: 0, splash: 0 }); }
    if (s.t <= 0) g.sentries.splice(g.sentries.indexOf(s), 1);
  }
}
export const isSealed = sealed;

// --- saving: the journey and the hero; a land is made again from its seed whenever you walk into it --------------------
export function saveGame(g) {
  const { d, order: _o, path: _p, dir: _d, ...hero } = g.hero;
  return JSON.stringify({ v: 1, seed: g.seed, depth: g.depth, found: g.found, opened: g.opened, visits: g.visits, stats: g.stats, rng: g.rng.s, hero });
}
export function loadGame(json) {
  const s = JSON.parse(json);
  if (s.v !== 1) throw new Error('unknown save version');
  delete s.hero.mana; delete s.hero.potions.mana; // saves from before skills cast themselves,
  s.hero.perks ||= {}; s.hero.offers ||= Array.from({ length: s.hero.points || 0 }, () => ({ kind: 'level', level: s.hero.level })); delete s.hero.points; // and from before levels were cards
  const g = newGame(s.seed, s.hero.cls);
  Object.assign(g, { depth: s.depth, found: s.found, opened: s.opened, visits: s.visits, stats: s.stats });
  g.rng.s = s.rng; g.hero = { ...g.hero, ...s.hero, order: null, path: null, dir: null, dead: false, atk: 0, buffs: {}, cds: {} };
  refresh(g); enterZone(g, 'keep'); g.ev = [];
  return g;
}
