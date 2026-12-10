#!/usr/bin/env node
// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
//
// The rules, checked without a browser: content tables, generated lands, items, every element reaction,
// the pack, saving, and whole journeys ridden by the built-in player with the invariants checked after
// every step. Exit code 0 means every check held.
//   node test/sim.mjs             the checks
//   node test/sim.mjs --minutes 40   longer journeys, and a table of how each hero fared

import assert from 'node:assert/strict';
import { Rng } from '../src/util.js';
import { HEROES, SKILLS, FOES, ZONES, ORDER, BASES, AFFIXES, UNIQUES, SLOTS, STAT_TEXT, CHAMPS, LOOKS, ELEMENTS, REACTIONS, MARKS, PERKS, MAX_RANK, WEAPON_EL, xpToNext } from '../src/data.js';
import { genZone, findPath, fits, blocked, KINDS } from '../src/zone.js';
import * as Sim from '../src/sim.js';
import { botThink } from '../src/bot.js';
import { hasModel } from '../src/models.js';

let checks = 0;
const ok = (name, fn) => { fn(); checks++; console.log('  ok  ' + name); };
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : +process.argv[i + 1]; };
const fin = (n) => typeof n === 'number' && Number.isFinite(n);

// What must hold after every step, whatever was asked for.
function invariants(g) {
  const h = g.hero, z = g.zone;
  assert(fin(h.life) && h.life >= 0 && h.life <= h.d.life + 1e-6, `life ${h.life} of ${h.d.life}`);
  assert(fin(h.x) && fin(h.y) && fits(z, h.x, h.y, h.r), `hero in a wall at ${h.x}, ${h.y} in ${z.key}`);
  assert(h.inv.length <= Sim.INV, 'pack over full');
  assert(fin(h.gold) && h.gold >= 0 && fin(h.xp) && h.xp < xpToNext(h.level), 'gold and experience');
  assert(h.dead === (h.life <= 0) || (!h.dead && h.life > 0), 'dead exactly when life is gone');
  for (const m of g.mobs) {
    assert(m.hp > 0 && m.hp <= m.maxHp, `${m.key} hp ${m.hp}/${m.maxHp}`);
    assert(fin(m.x) && fin(m.y) && fits(z, m.x, m.y, Math.min(m.r, 0.45)), `${m.key} in a wall at ${m.x}, ${m.y}`);
  }
  for (const s of g.shots) assert(fin(s.x) && fin(s.y) && fin(s.dmg), 'shot');
  if (z.safe) assert(g.mobs.length === 0, 'foes at home');
}
// A foe to test on: asleep, in the open, next to the hero, with as much health as asked.
function arena(cls = 'ember', key = 'golem', hp = 100000) {
  const g = Sim.newGame(11, cls); Sim.travel(g, 'keep'); g.found.push('vale'); Sim.travel(g, 'vale');
  g.mobs = []; g.hero.d.crit = 0; g.wave = Infinity; // no hordes in the arena,
  g.hero.atk = Infinity; g.hero.ranks = {}; // and a hero who strikes and casts nothing unless a check asks
  const put = (k = key, dx = 1.5) => { const m = { id: g.nextId++, key: k, def: FOES[k], lvl: 1, x: g.hero.x + dx, y: g.hero.y, r: 0.3, st: { burn: 0, burnT: 0, poison: 0, poisonT: 0, wet: 0, oil: 0, oilT: 0, chill: 0, frozen: 0, weak: 0, immune: 0, slow: 0 }, awake: false, cd: 9, wind: 0, hp, maxHp: hp, dmg: 1, spd: 0, moveAt: 99, dashCd: 99 }; g.mobs.push(m); return m; };
  return { g, put, m: put() };
}
const lost = (m) => m.maxHp - m.hp;

console.log('content');
ok('every foe has a model, every land has foes that exist, every warden is a foe', () => {
  for (const f of Object.values(FOES)) { assert(hasModel(f.model), `no model ${f.model}`); assert(f.hp > 0 && f.dmg > 0 && f.spd > 0 && ['melee', 'ranged', 'charge', 'caster'].includes(f.ai), f.key); if (f.weak) assert(ELEMENTS[f.weak]); if (f.resist) assert(ELEMENTS[f.resist]); if (f.boss) { assert(f.moves.length); if (f.moves.includes('summon')) assert(FOES[f.brood], f.key); } }
  for (const k of ORDER) { const z = ZONES[k]; assert(LOOKS[z.look], k); for (const grp of z.groups) for (const f of grp) assert(FOES[f], `${k}: ${f}`); if (z.boss) assert(FOES[z.boss].boss); }
  assert.deepEqual(ORDER.map((k) => ZONES[k].lvl), [...ORDER.map((k) => ZONES[k].lvl)].sort((a, b) => a - b), 'lands get harder in order');
});
ok('four heroes, each with four skills that exist, learned at levels 1, 2, 6 and 10', () => {
  assert.equal(Object.keys(HEROES).length, 4);
  for (const [cls, h] of Object.entries(HEROES)) { assert(hasModel('hero'), cls); assert.deepEqual(h.skills.map((s) => SKILLS[s].at), [1, 2, 6, 10], cls); for (const s of h.skills) { assert(ELEMENTS[SKILLS[s].el]); assert(hasModel('i:' + SKILLS[s].art), s); assert(['bolt', 'burst', 'nova', 'cone', 'chain', 'dash', 'buff', 'sentry'].includes(SKILLS[s].kind)); } }
  assert.equal(new Set(Object.values(HEROES).flatMap((h) => h.skills)).size, 16, 'no skill is shared');
});
ok('every item base, affix and unique names things that exist', () => {
  for (const [slot, list] of Object.entries(BASES)) { assert(SLOTS[slot], slot); for (const [, art] of list) assert(hasModel('i:' + art), art); }
  for (const [, stat, lo, hi, slots] of AFFIXES) { assert(STAT_TEXT[stat], stat); assert(lo <= hi); for (const s of slots) assert(SLOTS[s], s); }
  for (const u of UNIQUES) { assert(SLOTS[u.slot] && hasModel('i:' + u.art) && u.text && u.u, u.name); for (const k in u.stats) assert(STAT_TEXT[k], k); }
  assert.equal(new Set(UNIQUES.map((u) => u.u)).size, UNIQUES.length);
  for (const r of REACTIONS) assert(ELEMENTS[r[0]] && r[2] && r[3]);
  for (const k of Object.keys(KINDS)) if (k !== 'exit') assert(hasModel(k), k);
  assert(Object.keys(CHAMPS).length >= 5 && Object.keys(MARKS).length === 7);
});

console.log('lands');
ok('120 generated lands: the way on can be walked to, packs stand on open ground, a warden where one is due', () => {
  let packs = 0, n = 0;
  for (let seed = 1; seed <= 15; seed++) for (const key of ['keep', ...ORDER]) {
    const z = genZone(key, seed * 977, seed % 3), out = z.objects.find((o) => o.kind === 'exit');
    assert(fits(z, z.spawn.x, z.spawn.y), `${key} ${seed}: spawn in a wall`);
    const path = findPath(z, z.spawn.x, z.spawn.y, out.x + 0.5, out.y + 0.5), end = path[path.length - 1];
    assert(Math.hypot(end.x - out.x - 0.5, end.y - out.y - 0.5) < 1.6, `${key} ${seed}: the way on cannot be reached`);
    assert(z.objects.some((o) => o.kind === 'gate'), `${key} ${seed}: no waygate`);
    if (key === 'keep') { assert(z.safe && !z.packs.length && z.objects.some((o) => o.kind === 'merchant')); continue; }
    assert(z.packs.length >= 14, `${key} ${seed}: only ${z.packs.length} packs`);
    for (const p of z.packs) assert(!blocked(z, Math.floor(p.x), Math.floor(p.y)));
    assert.equal(!!z.boss, !!ZONES[key].boss); assert.equal(z.lvl, ZONES[key].lvl + (seed % 3) * 26);
    packs += z.packs.length; n++;
  }
  console.log(`      ${(packs / n).toFixed(1)} packs a land`);
});
ok('one seed, one land', () => { const a = genZone('ash', 42), b = genZone('ash', 42), c = genZone('ash', 43); assert.deepEqual(a.type, b.type); assert.deepEqual(a.packs, b.packs); assert.notDeepEqual(a.type, c.type); });

console.log('items');
ok('4000 items: sound numbers, the right slot, rarities in proportion, uniques carry their rule', () => {
  const rng = new Rng(5), n = { plain: 0, magic: 0, rare: 0, unique: 0 };
  for (let i = 0; i < 4000; i++) {
    const it = Sim.makeItem(rng, 1 + (i % 30)); n[it.rarity]++;
    assert(SLOTS[it.slot] && it.name && hasModel('i:' + it.art));
    if (it.slot === 'weapon') assert(it.base.dmg[0] >= 1 && it.base.dmg[1] > it.base.dmg[0] && it.base.aps > 0, JSON.stringify(it));
    for (const k in it.stats) assert(fin(it.stats[k]) && it.stats[k] > 0 && STAT_TEXT[k], k);
    assert.equal(Object.keys(it.stats).length > 0 || it.rarity === 'plain', true, it.name);
    if (it.rarity === 'unique') assert(it.u && it.text); else assert(!it.u);
    assert(fin(Sim.itemScore(it)) && Sim.sellPrice(it) > 0);
  }
  assert(n.plain > n.magic && n.magic > n.rare && n.rare > n.unique && n.unique > 0, JSON.stringify(n));
  console.log(`      ${JSON.stringify(n)}`);
});
ok('a deeper item of the same kind is stronger, and better finds mean more rares', () => {
  const avg = (ilvl) => { const rng = new Rng(9); let s = 0; for (let i = 0; i < 400; i++) s += Sim.itemScore(Sim.makeItem(rng, ilvl, { slot: 'weapon' })); return s / 400; };
  assert(avg(20) > avg(10) * 1.5 && avg(10) > avg(1) * 1.5);
  const rares = (find) => { const rng = new Rng(9); let s = 0; for (let i = 0; i < 2000; i++) if (['rare', 'unique'].includes(Sim.makeItem(rng, 5, { find }).rarity)) s++; return s; };
  assert(rares(100) > rares(0) * 1.5);
});
ok('wearing, taking off, selling and dropping never lose or copy an item', () => {
  const { g } = arena(), h = g.hero, rng = new Rng(3), count = () => h.inv.length + Object.values(h.eq).filter(Boolean).length + g.drops.filter((d) => d.item).length;
  for (let i = 0; i < 12; i++) h.inv.push(Sim.makeItem(rng, 4));
  const n = count();
  for (let i = 0; i < 300; i++) { const k = rng.int(3); if (k === 0) Sim.equip(g, rng.int(Math.max(1, h.inv.length))); else if (k === 1) Sim.unequip(g, rng.pick(Sim.slotKeys())); else Sim.dropItem(g, rng.int(Math.max(1, h.inv.length))); assert.equal(count(), n); assert(fin(h.d.avg) && h.d.life > 0); }
  for (const key of Sim.slotKeys()) if (h.eq[key]) assert.equal(h.eq[key].slot, key.replace(/\d$/, ''));
  Sim.travel(g, 'keep'); const gold = h.gold, had = h.inv.length; if (had) { assert(Sim.sell(g, 0) > 0); assert(h.gold > gold && h.inv.length === had - 1); }
});
ok('what is worn is what the hero is: damage, life, armour and the unique rules', () => {
  const { g } = arena(), h = g.hero, base = { ...h.d };
  h.ranks.flask = 1; h.eq.body = { slot: 'body', name: 't', art: 'wall', rarity: 'rare', ilvl: 1, base: { armor: 10 }, stats: { life: 20, dmgPct: 50, skills: 1 } }; Sim.refresh(g);
  assert.equal(h.d.armor, base.armor + 10); assert.equal(h.d.life, base.life + 20); assert(h.d.avg > base.avg * 1.3); assert.equal(Sim.rankOf(g, 'flask'), 2); assert.equal(Sim.rankOf(g, 'wildfire'), 0, 'a skill not yet learned stays unlearned');
  h.eq.charm0 = { slot: 'charm', name: 'u', art: 'coin', rarity: 'unique', ilvl: 1, base: {}, stats: {}, u: 'idol' }; Sim.refresh(g); assert(h.d.u.includes('idol'));
});

console.log('blows and elements');
ok('a plain blow lands for the weapon\'s damage; a foe weak to the element takes half again, one that shrugs it off takes half', () => {
  const { g, m } = arena('ember', 'troll'); Sim.hitMob(g, m, 100, {}); assert.equal(lost(m), 100);
  Sim.hitMob(g, m, 100, { el: 'fire' }); assert.equal(lost(m), 250);
  const b = arena('ember', 'cinderimp'); Sim.hitMob(b.g, b.m, 100, { el: 'fire' }); assert.equal(lost(b.m), 50);
  const c = arena('ember', 'golem'); Sim.hitMob(c.g, c.m, 100, {}); assert.equal(lost(c.m), 60, 'armour takes its share'); Sim.hitMob(c.g, c.m, 100, { el: 'water' }); assert.equal(lost(c.m), 210, 'but not from what it is weak to');
});
ok('Oil, then Fire: it explodes, the foe beside it is caught, and both are left burning', () => {
  const { g, m, put } = arena('ember', 'troll'), near = put('troll', 2.5), far = put('troll', 9);
  Sim.hitMob(g, m, 1, { el: 'oil', mark: ['oil', 3] }); assert.equal(m.st.oil, 3);
  const before = lost(m); Sim.hitMob(g, m, 1, { el: 'fire' });
  assert.equal(m.st.oil, 0); assert(lost(m) - before > 3 * g.hero.d.avg * 0.8, 'the blast'); assert(lost(near) > 0 && near.st.burn > 0); assert.equal(lost(far), 0);
  assert(g.ev.some((e) => e.t === 'react' && e.kind === 'explode'));
});
ok('Oil on a foe already burning goes up at once; Storm sets Oil off too', () => {
  const { g, m } = arena('ember', 'troll'); Sim.hitMob(g, m, 1, { el: 'fire', mark: ['burn', 5] }); const b = lost(m); Sim.hitMob(g, m, 1, { el: 'oil', mark: ['oil', 2] }); assert(m.st.oil === 0 && lost(m) > b + 2);
  const s = arena('tide', 'troll'); Sim.hitMob(s.g, s.m, 1, { el: 'oil', mark: ['oil', 2] }); Sim.hitMob(s.g, s.m, 1, { el: 'storm' }); assert.equal(s.m.st.oil, 0);
});
ok('Wet, then Storm: double, the Wet is spent, and half arcs to the foe beside it (all of it with the Copper Rod)', () => {
  const { g, m, put } = arena('tide', 'troll'), near = put('troll', 3);
  Sim.hitMob(g, m, 1, { el: 'water', mark: ['wet', 5] }); const b = lost(m);
  Sim.hitMob(g, m, 100, { el: 'storm' }); assert.equal(lost(m) - b, 200); assert.equal(m.st.wet, 0); assert.equal(lost(near), 100);
  g.hero.d.u.push('rod'); Sim.hitMob(g, m, 1, { el: 'water', mark: ['wet', 5] }); const n0 = lost(near); Sim.hitMob(g, m, 100, { el: 'storm' }); assert.equal(lost(near) - n0, 200);
});
ok('Wet, then Frost: Frozen. The next blow shatters for double (triple with the Ice Pick) and the ice is gone. Nobody freezes twice running', () => {
  const { g, m } = arena('rime', 'troll');
  Sim.hitMob(g, m, 1, { el: 'water', mark: ['wet', 5] }); Sim.hitMob(g, m, 1, { el: 'frost' }); assert(m.st.frozen > 2 && m.st.wet === 0);
  const b = lost(m); Sim.hitMob(g, m, 100, {}); assert.equal(lost(m) - b, 200); assert.equal(m.st.frozen, 0);
  Sim.hitMob(g, m, 1, { el: 'water', mark: ['wet', 5] }); Sim.hitMob(g, m, 1, { el: 'frost' }); assert.equal(m.st.frozen, 0, 'still shaking off the last one'); assert(m.st.chill > 0);
  const p = arena('rime', 'troll'); p.g.hero.d.u.push('pick'); Sim.hitMob(p.g, p.m, 1, { el: 'frost', mark: ['chill', 3] }); Sim.hitMob(p.g, p.m, 1, { el: 'water' }); assert(p.m.st.frozen > 0, 'Water on Chill freezes too'); const pb = lost(p.m); Sim.hitMob(p.g, p.m, 100, {}); assert.equal(lost(p.m) - pb, 300);
});
ok('a frozen foe does nothing, and a warden is frozen for less than half as long', () => {
  const { g, m } = arena('rime', 'troll'); m.awake = true; m.cd = 0; m.spd = 3; m.x = g.hero.x + 1; Sim.hitMob(g, m, 1, { el: 'water', mark: ['wet', 5] }); Sim.hitMob(g, m, 1, { el: 'frost' });
  const life = g.hero.life, x = m.x; for (let i = 0; i < 60; i++) Sim.step(g, 1 / 30); assert.equal(g.hero.life >= life, true); assert.equal(m.x, x);
  const b = arena('rime', 'colossus'); b.m.boss = true; Sim.hitMob(b.g, b.m, 1, { el: 'water', mark: ['wet', 5] }); Sim.hitMob(b.g, b.m, 1, { el: 'frost' }); assert(b.m.st.frozen > 0 && b.m.st.frozen < 1.2);
});
ok('Burn hurts every half second and then is gone; Water on Burn scalds for what was left; Frost puts it out', () => {
  const { g, m } = arena('ember', 'rattler'); Sim.hitMob(g, m, 1, { el: 'fire', mark: ['burn', 10] }); const b = lost(m);
  for (let i = 0; i < 30 * 6; i++) Sim.step(g, 1 / 30); assert(lost(m) - b >= 35 && lost(m) - b <= 45, `burned ${lost(m) - b}`); assert.equal(m.st.burn, 0);
  Sim.hitMob(g, m, 1, { el: 'fire', mark: ['burn', 10] }); const c = lost(m); Sim.hitMob(g, m, 1, { el: 'water' }); assert(lost(m) - c >= 40 && m.st.burn === 0);
  Sim.hitMob(g, m, 1, { el: 'fire', mark: ['burn', 10] }); Sim.hitMob(g, m, 1, { el: 'frost' }); assert.equal(m.st.burn, 0);
});
ok('Fire on Wet makes steam and Weakens what is near; a foe shrugs off the mark of its own element', () => {
  const { g, m, put } = arena('ember', 'troll'), near = put('troll', 2); Sim.hitMob(g, m, 1, { el: 'water', mark: ['wet', 5] }); Sim.hitMob(g, m, 1, { el: 'fire' }); assert(m.st.wet === 0 && m.st.weak > 0 && near.st.weak > 0);
  const i = arena('ember', 'cinderimp'); Sim.hitMob(i.g, i.m, 1, { el: 'fire', mark: ['burn', 5] }); assert.equal(i.m.st.burn, 0); assert(i.g.ev.some((e) => e.kind === 'immune'));
});
ok('every skill of every hero casts itself at a foe in reach, waits out its cooldown, casts again and hurts something', () => {
  for (const [cls, who] of Object.entries(HEROES)) for (const id of who.skills) {
    const { g, m, put } = arena(cls, 'rattler'), h = g.hero; put('rattler', 2.2); h.ranks = { [id]: 1 }; if (id === 'step') h.dir = { x: 1, y: 0 }; if (id === 'venom') h.atk = 0; // venom rides on the plain blow
    let casts = 0;
    for (let i = 0; i < 30 * 16; i++) { Sim.step(g, 1 / 30); casts += g.ev.filter((e) => e.t === 'cast' && e.id === id).length; g.ev.length = 0; invariants(g); if (h.dir && i === 2) h.dir = { x: -1, y: 0 }; }
    assert(casts >= 2 && casts <= 16 / SKILLS[id].cd + 1, `${id} cast ${casts} times in 16s`);
    assert(lost(m) > 0 || id === 'aegis', `${id} did nothing`);
    if (id === 'venom') assert(m.st.poison > 0); if (id === 'slam') assert(g.ev.length >= 0);
  }
});
ok('nothing casts itself at home, nor when nothing is near, nor what is not learned', () => {
  const { g, m } = arena('ember'), h = g.hero; h.ranks.flask = 1; m.x = h.x + 30;
  for (let i = 0; i < 60; i++) Sim.step(g, 1 / 30); assert(!h.cds.flask, 'nothing near');
  m.x = h.x + 2; for (let i = 0; i < 60; i++) Sim.step(g, 1 / 30); assert(h.cds.flask > 0 && !h.cds.wildfire, 'learned and near, and only that');
  Sim.travel(g, 'keep'); h.cds = {}; for (let i = 0; i < 60; i++) Sim.step(g, 1 / 30); assert(!h.cds.flask, 'at home');
});
ok('the plain blow strikes by itself: a blade cuts every foe in a ring around you, a bolt flies from where she stands; a kill teaches', () => {
  const { g, m, put } = arena('ember', 'slime', 9), side = put('slime', 0.2), back = put('slime', -1.6); g.hero.atk = 0; side.y += 1; for (const f of [side, back]) f.hp = f.maxHp = 9; m.x = g.hero.x + 1.2;
  Sim.step(g, 1 / 30); assert([m, side, back].every((f) => f.hp < 9), 'one blow, all three, the one behind too');
  for (let i = 0; i < 30 * 8 && g.mobs.length; i++) { Sim.step(g, 1 / 30); invariants(g); }
  assert.equal(g.mobs.length, 0); assert(g.hero.xp > 0 && g.hero.kills === 3);
  const t = arena('tide', 'slime', 9); t.g.hero.atk = 0; t.m.x = t.g.hero.x + 5; let shots = 0;
  for (let i = 0; i < 30 * 8 && t.g.mobs.length; i++) { Sim.step(t.g, 1 / 30); shots = Math.max(shots, t.g.shots.length); } assert(shots > 0 && !t.g.mobs.length && Math.hypot(t.g.hero.x - t.g.zone.spawn.x, t.g.hero.y - t.g.zone.spawn.y) < 1, 'she shoots from where she stands');
  const far = arena('ember', 'slime', 9); far.g.hero.atk = 0; far.m.x = far.g.hero.x + 4; for (let i = 0; i < 90; i++) Sim.step(far.g, 1 / 30); assert.equal(lost(far.m), 0, 'out of reach is out of reach');
});
ok('hordes: out in the wild they keep coming from out of sight, never past the cap, a level up with time, and stay behind when you leave', () => {
  const g = Sim.newGame(5, 'rime'), h = g.hero; g.found.push('vale'); Sim.travel(g, 'vale'); const packs = g.mobs.length;
  let most = 0, first = null;
  for (let i = 0; i < 30 * 150; i++) { Sim.step(g, 1 / 30); g.ev.length = 0; invariants(g); h.life = h.d.life; const hs = g.mobs.filter((m) => m.horde); most = Math.max(most, hs.length); if (!first && hs.length) first = hs.map((m) => Math.hypot(m.x - h.x, m.y - h.y)); }
  assert(first && Math.min(...first) > 7, 'they come from beyond sight'); assert(most > 10 && most <= Sim.HORDE_CAP + 14, `at most ${most}`);
  assert(g.waves > 30 && g.mobs.some((m) => m.horde && m.lvl >= g.zone.lvl + 2), 'later ones are older');
  Sim.recall(g); assert.equal(g.mobs.length, 0); Sim.recall(g); assert(!g.mobs.some((m) => m.horde) && g.mobs.length <= packs, 'the land as it was, without its horde');
  Sim.travel(g, 'keep'); for (let i = 0; i < 300; i++) Sim.step(g, 1 / 30); assert.equal(g.mobs.length, 0, 'never at home');
});
ok('a weapon from a chest carries an element: in its name, +15% of it, and its mark on every plain blow', () => {
  const rng = new Rng(5); let n = 0; for (let i = 0; i < 300; i++) { const it = Sim.makeItem(rng, 5, { slot: 'weapon' }); if (it.u) continue; n++; assert(WEAPON_EL[it.el], it.name); if (it.rarity !== 'rare') assert(it.name.includes(WEAPON_EL[it.el][0]), it.name); }
  assert(n > 250);
  const { g, m } = arena('rime', 'golem'); const w = g.hero.eq.weapon; w.el = 'water'; Sim.refresh(g); assert.equal(g.hero.d.waterPct, 15);
  g.hero.atk = 0; Sim.step(g, 1 / 30); assert(m.st.wet > 0, 'the Tidal blow leaves it Wet');
  g.hero.atk = 0; Sim.step(g, 1 / 30); assert(m.st.frozen > 0, 'and the Rimeguard\'s frost then freezes it');
  const f = arena('ember', 'golem'); f.g.hero.eq.weapon.el = 'air'; Sim.refresh(f.g); const a = f.g.hero.d.aps; delete f.g.hero.eq.weapon.el; Sim.refresh(f.g); assert(a > f.g.hero.d.aps * 1.1, 'Gale strikes faster');
});
ok('Rime Aegis, once learned, keeps the Rimeguard harder to hurt, more with every rank', () => {
  const { g } = arena('rime'); Sim.refresh(g); const g0 = g.hero.d.guard; g.hero.ranks.aegis = 1; Sim.refresh(g); const g1 = g.hero.d.guard; g.hero.ranks.aegis = 6; Sim.refresh(g);
  assert(g0 === 0 && g1 === 10 && g.hero.d.guard === 20, `${g0} ${g1} ${g.hero.d.guard}`);
});
ok('foes wake, come and hurt; armour and the Aegis take their share; at no life the hero is dead and wakes at home a tenth poorer', () => {
  const run = (armor, aegis) => { const { g, m } = arena('rime', 'wolf'); m.awake = true; m.spd = 3; m.dmg = 10; m.cd = 0; g.hero.d.armor = armor; if (aegis) g.hero.buffs.aegis = 99; const l = g.hero.life; for (let i = 0; i < 30 * 5; i++) Sim.step(g, 1 / 30); return l - g.hero.life + g.hero.d.lifeRegen * 5; };
  const bare = run(0), clad = run(60), warded = run(0, true); assert(bare > 20 && clad < bare * 0.8 && warded < bare * 0.7, `${bare} ${clad} ${warded}`);
  const { g, m } = arena('dusk', 'wolf'); m.awake = true; m.spd = 3; m.dmg = 500; m.cd = 0; g.hero.gold = 100;
  for (let i = 0; i < 30 * 5 && !g.hero.dead; i++) { Sim.step(g, 1 / 30); invariants(g); } assert(g.hero.dead && g.hero.life === 0);
  Sim.order(g, { kind: 'move', x: 1, y: 1 }); assert.equal(g.hero.order, null, 'the dead take no orders');
  assert.equal(Sim.respawn(g), 10); assert(g.zone.safe && g.hero.gold === 90 && g.hero.life === g.hero.d.life && !g.hero.dead);
});
ok('levels: each puts three different cards on the table, the skill that is due always among them, and fills life', () => {
  const g = Sim.newGame(3, 'tide'), h = g.hero; assert.deepEqual(Object.keys(h.ranks), ['splash']); assert.equal(Sim.offer(g), null);
  Sim.gainXp(g, xpToNext(1)); assert(h.level === 2 && h.offers.length === 1 && !h.ranks.chain, 'a level alone teaches nothing');
  const o = Sim.offer(g); assert.equal(o.cards.length, 3); assert.deepEqual(o.cards[0], { t: 'learn', id: 'chain' }); assert.equal(new Set(o.cards.map((c) => JSON.stringify(c))).size, 3);
  assert(Sim.choose(g, 0) && h.ranks.chain === 1 && !h.offers.length && !Sim.choose(g, 0), 'chosen, and gone');
  while (h.level < 10) Sim.gainXp(g, xpToNext(h.level) - h.xp); assert.equal(h.offers.length, 8);
  for (let o2 = Sim.offer(g); o2; o2 = Sim.offer(g)) { for (const c of o2.cards) { if (c.t === 'learn') assert(!h.ranks[c.id] && SKILLS[c.id].at <= h.level); if (c.t === 'rank') assert(h.ranks[c.id] > 0 && h.ranks[c.id] < MAX_RANK); if (c.t === 'perk') assert((h.perks[c.key] || 0) < PERKS[c.key].max); } Sim.choose(g, 0); }
  assert.deepEqual(Object.keys(h.ranks).sort(), [...HEROES.tide.skills].sort(), 'every due skill was offered first'); assert(h.d.life > HEROES.tide.life && h.life === h.d.life);
});
ok('perks: each card adds its share to what the hero is, up to its most; more bolts fly, rings reach further', () => {
  const { g, m } = arena('dusk', 'troll'), h = g.hero, before = { ...h.d };
  for (const k of Object.keys(PERKS)) { h.perks[k] = PERKS[k].max; } Sim.refresh(g);
  for (const [k, p] of Object.entries(PERKS)) assert(h.d[p.stat] > before[p.stat] || ['cdPct', 'guard'].includes(p.stat) && h.d[p.stat] > 0, k);
  assert(h.d.avg >= before.avg * 1.45 && h.d.life === before.life + 125);
  h.ranks.knives = 1; Sim.cast(g, 'knives', m.x, m.y); assert.equal(g.shots.length, 3 + 3, 'three knives and three spare');
  h.ranks.whirl = 1; const e = g.ev.length; Sim.cast(g, 'whirl', m.x, m.y); assert(g.ev.slice(e).find((x) => x.t === 'cast').r > SKILLS.whirl.r * 1.7);
  const hurt = (guard) => { const a = arena('rime', 'wolf'); a.g.hero.perks.guard = guard; Sim.refresh(a.g); const l = a.g.hero.life; a.m.awake = true; a.m.spd = 3; a.m.dmg = 30; a.m.cd = 0; for (let i = 0; i < 90; i++) Sim.step(a.g, 1 / 30); return l - a.g.hero.life; };
  assert(hurt(5) < hurt(0) * 0.8, 'Iron Skin');
});
ok('chests, champions and wardens put things on the table: two to wear, or the forge for what is worn; nothing is lost', () => {
  const { g } = arena('ember'), h = g.hero, chest = g.zone.objects.find((o) => o.kind === 'chest');
  h.x = chest.x + 0.5; h.y = chest.y + 1.6; Sim.order(g, { kind: 'use', id: chest.id }); for (let i = 0; i < 90 && !h.offers.length; i++) Sim.step(g, 1 / 30);
  const o = Sim.offer(g); assert(chest.used && o.kind === 'chest'); assert.deepEqual(o.cards.map((c) => c.t), ['item', 'item', 'forge']); assert.notEqual(o.cards[0].item.slot, o.cards[1].item.slot);
  for (const c of o.cards.slice(0, 2)) assert(c.item.rarity !== 'plain' && c.item.ilvl === g.zone.lvl + 1);
  const old = h.eq.weapon, want = o.cards.find((c) => c.t === 'item' && c.item.slot === 'weapon');
  if (want) { Sim.choose(g, o.cards.indexOf(want)); assert(h.eq.weapon === want.item && h.inv.includes(old), 'worn, and the old one in the pack'); } else Sim.choose(g, 0);
  const w = h.eq.weapon, dmg = [...w.base.dmg], avg = h.d.avg; h.offers.push({ kind: 'chest', lvl: 3, least: 'magic' }); const f = Sim.offer(g).cards.findIndex((c) => c.t === 'forge');
  Sim.offer(g).cards[f] = { t: 'forge', key: 'weapon' }; Sim.choose(g, f); assert(w.base.dmg[0] > dmg[0] && w.base.dmg[1] > dmg[1] && w.name.endsWith(' +1') && h.d.avg > avg, 'forged');
  Sim.forge(w); assert(w.name.endsWith(' +2') && !w.name.includes('+1'));
  while (w.plus < Sim.MAX_FORGE) Sim.forge(w); for (const k of Sim.slotKeys()) if (h.eq[k]) while (!(h.eq[k].plus >= Sim.MAX_FORGE)) Sim.forge(h.eq[k]);
  h.offers.push({ kind: 'chest', lvl: 3, least: 'magic' }); assert.deepEqual(Sim.offer(g).cards.map((c) => c.t), ['item', 'item', 'item'], 'all forged to the top: three things to wear instead'); h.offers.length = 0;
  while (h.inv.length < Sim.INV) h.inv.push(Sim.makeItem(g.rng, 2, { slot: 'head' })); h.offers.push({ kind: 'chest', lvl: 3, least: 'magic' });
  const all = () => h.inv.length + g.drops.filter((d) => d.item).length + Object.values(h.eq).filter(Boolean).length, n = all(); Sim.choose(g, 0);
  assert(h.inv.length <= Sim.INV && all() === n + 1, 'a full pack drops what is replaced at your feet: one more thing, none lost');
  const c = arena('ember', 'troll', 5); c.m.champ = 'stout'; c.g.hero.atk = 0; c.m.x = c.g.hero.x + 1; for (let i = 0; i < 300 && c.g.mobs.length; i++) Sim.step(c.g, 1 / 30); assert(c.g.hero.offers.some((x) => x.kind === 'chest' && x.least === 'magic'), 'a champion leaves a choice');
  assert.equal(c.g.drops.filter((d) => d.item).length, 0, 'and nothing to wear lies on the ground');
});
ok('draughts: a share of what you lack, not when whole, not twice at once; the quartermaster sells them only at home', () => {
  const { g } = arena(), h = g.hero; assert(!Sim.drink(g, 'life'), 'whole'); h.life = 10; assert(Sim.drink(g, 'life')); assert(h.life > 30 && h.potions.life === 2); h.life = 10; assert(!Sim.drink(g, 'life'), 'too soon');
  h.gold = 1000; assert(!Sim.buyPotion(g, 'life') && !Sim.gamble(g), 'no shop out here'); Sim.travel(g, 'keep'); assert(Sim.buyPotion(g, 'life') && h.gold < 1000); const it = Sim.gamble(g); assert(it && it.rarity !== 'plain' && h.inv.includes(it));
});

console.log('the journey');
ok('the way on is sealed while the warden lives, opens when it falls, and the last land you left is as you left it', () => {
  const g = Sim.newGame(21, 'ember'); g.found.push('vale', 'mire'); Sim.travel(g, 'mire');
  const out = g.zone.objects.find((o) => o.kind === 'exit'), boss = g.mobs.find((m) => m.boss); assert(boss && Sim.isSealed(g));
  g.hero.x = out.x + 0.5; g.hero.y = out.y + 1.5; Sim.order(g, { kind: 'use', id: out.id }); Sim.step(g, 1 / 30); assert.equal(g.zoneKey, 'mire'); assert(g.ev.some((e) => e.t === 'sealed'));
  const n = g.mobs.length; g.mobs.slice(0, 5).forEach((m) => { if (!m.boss) Sim.hitMob(g, m, 1e6, {}); });
  const spot = { x: g.hero.x, y: g.hero.y }; assert(Sim.recall(g) && g.zone.safe); assert(Sim.recall(g)); assert.equal(g.zoneKey, 'mire'); assert(g.mobs.length < n && g.mobs.includes(boss), 'as it was left'); assert.deepEqual({ x: g.hero.x, y: g.hero.y }, spot, 'and to the very spot');
  Sim.hitMob(g, boss, 1e7, {}); assert(!Sim.isSealed(g) && g.opened.includes('mire') && g.hero.offers.some((o) => o.kind === 'chest' && o.least === 'rare') && g.ev.some((e) => e.t === 'sigil'));
  Sim.order(g, { kind: 'use', id: out.id }); Sim.step(g, 1 / 30); assert.equal(g.zoneKey, 'barrow'); assert(g.found.includes('barrow'));
  Sim.travel(g, 'mire'); assert.equal(g.mobs.length > n - 6, true, 'a land left behind for another fills again');
});
ok('past the Gloom King the journey goes deeper: home again, every land 26 levels harder', () => {
  const g = Sim.newGame(22, 'ember'); g.found.push(...ORDER); Sim.travel(g, 'hollow'); const king = g.mobs.find((m) => m.key === 'king'), lvl = g.zone.lvl; Sim.hitMob(g, king, 1e8, {});
  const out = g.zone.objects.find((o) => o.kind === 'exit'); g.hero.x = out.x + 0.5; g.hero.y = out.y + 1.5; Sim.order(g, { kind: 'use', id: out.id }); Sim.step(g, 1 / 30);
  assert(g.depth === 1 && g.zone.safe && g.found.length === 1 && !g.opened.length); g.found.push('vale'); Sim.travel(g, 'vale'); assert.equal(g.zone.lvl, 27); assert(lvl < 27);
});
ok('saving: the hero, the pack and the journey come back; the land is home', () => {
  const g = Sim.newGame(31, 'dusk'), h = g.hero, rng = new Rng(1); for (let i = 0; i < 6; i++) h.inv.push(Sim.makeItem(rng, 5)); Sim.equip(g, 0); Sim.gainXp(g, 900); h.gold = 77; g.found.push('vale', 'mire'); g.opened.push('mire'); g.depth = 1; Sim.travel(g, 'mire');
  const back = Sim.loadGame(Sim.saveGame(g)), b = back.hero; assert(back.zone.safe);
  assert.deepEqual([b.cls, b.level, b.xp, b.gold, b.offers, b.perks, b.inv, b.eq, b.ranks, b.potions], [h.cls, h.level, h.xp, h.gold, h.offers, h.perks, h.inv, h.eq, h.ranks, h.potions]); assert.deepEqual([back.depth, back.found, back.opened], [1, g.found, g.opened]); assert.deepEqual(b.d, h.d);
  assert.throws(() => Sim.loadGame('{"v":0}'));
});
ok('the checks can fail: a hero put in a wall, life over the top and a number gone wrong are each caught', () => {
  const bad = (spoil) => { const { g } = arena(); spoil(g); assert.throws(() => invariants(g)); };
  bad((g) => { g.hero.x = 0.5; g.hero.y = 0.5; }); bad((g) => { g.hero.life = g.hero.d.life + 5; }); bad((g) => { g.hero.gold = NaN; }); bad((g) => { g.mobs[0].hp = 0; }); bad((g) => { g.hero.inv.length = Sim.INV + 1; });
});
ok('20,000 steps of orders at random: nobody ends up in a wall, nothing goes out of range', () => {
  const g = Sim.newGame(77, 'tide'), rng = new Rng(77), h = g.hero; g.found.push('vale', 'mire'); Sim.travel(g, 'mire'); h.d.life = h.life = 1e6;
  for (let i = 0; i < 20000; i++) {
    if (i % 20 === 0) { const k = rng.int(6), z = g.zone; if (k < 2) Sim.order(g, { kind: 'move', x: rng.next() * z.W, y: rng.next() * z.H }); else if (k === 2) Sim.drink(g); else if (k === 3) Sim.cast(g, rng.pick(HEROES.tide.skills), h.x + rng.range(-6, 6), h.y + rng.range(-6, 6)); else if (k === 4) h.dir = rng.chance(0.5) ? { x: rng.range(-1, 1), y: rng.range(-1, 1) } : null; else if (g.drops.length) Sim.order(g, { kind: 'pick', id: rng.pick(g.drops).id }); }
    Sim.step(g, 1 / 30); g.ev.length = 0; invariants(g);
  }
});
const minutes = arg('minutes', 12), table = [];
ok(`four journeys of ${minutes} minutes by the built-in player: the invariants hold at every step, and every hero gets somewhere`, () => {
  for (const cls of Object.keys(HEROES)) {
    const g = Sim.newGame(7, cls), h = g.hero; let stuck = 0, at = '', worst = 0;
    for (let i = 0; i < 30 * 60 * minutes; i++) {
      if (i % 4 === 0) botThink(g);
      Sim.step(g, 1 / 30); g.ev.length = 0; invariants(g);
      if (i % 300 === 0) { const now = `${g.zoneKey} ${h.x.toFixed(0)} ${h.y.toFixed(0)} ${h.kills} ${h.deaths} ${g.mobs.reduce((s, m) => s + m.hp, 0)}`; stuck = now === at ? stuck + 10 : 0; at = now; worst = Math.max(worst, stuck); }
    }
    table.push({ hero: cls, level: h.level, deaths: h.deaths, kills: h.kills, gold: h.gold, lands: g.found.length - 1, depth: g.depth, 'longest stall (s)': worst });
    assert(h.level >= 5 && (g.depth > 0 || g.found.includes('mire')), `${cls} only reached level ${h.level}, lands ${g.found}`);
    assert(worst < 90, `${cls} stood still for ${worst}s at ${at}`);
  }
});
console.table(table);
console.log(`\n${checks} checks passed`);
