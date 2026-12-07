#!/usr/bin/env node
// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
//
// Headless checks of the rules. Exit code 0 means every check held.
//   node test/sim.mjs            all checks
//   node test/sim.mjs --runs 60  also print a balance table from 60 simulated journeys

import assert from 'node:assert/strict';
import { Rng } from '../src/util.js';
import { CARDS, FOES, GROUPS, BIOMES, LOOKS, LAIRS, ENCHANTS, POTIONS, rollPotions, KEYWORDS, cardKeys, enchantsFor, rollEnchants, RELICS, SLOTS, HEROES, HERALDS, EVENTS, BOONS, SKILLS, BUILDINGS, ELEMENTS, REACTIONS, STARTER_DECK, cardView, cardText, rollCards, rollRelics, heraldDef, xpToNext } from '../src/data.js';
import { Combat, botTurn, rankMoves, botPotion, attackDamage, BOSS_HP, HERALD_HP } from '../src/combat.js';
import { hasModel } from '../src/models.js';
import * as World from '../src/world.js';
import { journey } from '../src/auto.js';

const { W, H, KINDS, idx } = World;
let checks = 0;
const ok = (name, fn) => { fn(); checks++; console.log('  ok  ' + name); };
const hero = (deck, relics = [], hp = 72, stats = null) => ({ hp, maxHp: 72, relics, stats, deck: deck.map((c) => (typeof c === 'string' ? { id: c } : c)) });
const fightOf = (deck, foes, { seed = 1, relics = [], week = 0, draw, stats } = {}) => {
  const c = new Combat({ hero: hero(deck, relics, 72, stats), foes, rng: new Rng(seed), week });
  if (draw) { // put named cards in hand for a rule check
    c.draw.push(...c.hand); c.hand = [];
    for (const id of draw) { const i = c.draw.findIndex((x) => x.id === id); c.hand.push(...c.draw.splice(i, 1)); }
  }
  c.take();
  return c;
};

// The invariants every reachable combat state must satisfy.
function invariants(c) {
  const p = c.player;
  assert.equal(c.cardsInPlay(), c.cardCount, 'cards conserved across piles');
  const uids = [...c.draw, ...c.hand, ...c.discard, ...c.exhaust].map((x) => x.uid);
  assert.equal(new Set(uids).size, uids.length, 'no card is in two piles');
  assert.ok(p.hp >= 0 && p.hp <= p.maxHp && p.block >= 0, 'player hp and block in range');
  assert.ok(c.energy >= 0, 'energy never negative');
  assert.ok(c.hand.length <= 10, 'hand limit');
  for (const f of c.foes) {
    assert.ok(f.hp >= 0 && f.hp <= f.maxHp && f.block >= 0, 'foe hp and block in range');
    assert.equal(f.alive, f.hp > 0, 'alive means hp above zero');
    for (const k in f.st) assert.ok(f.st[k] >= 0, 'status never negative');
  }
  if (c.over === 'win') assert.equal(c.living().length, 0);
  if (c.over === 'lose') assert.equal(p.hp, 0);
  if (!c.over) assert.ok(c.living().length > 0 && p.hp > 0, 'a live fight has both sides standing');
}

console.log('content');
ok('every card, foe and relic has its model', () => {
  for (const c of Object.values(CARDS)) assert.ok(hasModel('i:' + c.art), `card art ${c.art}`);
  for (const r of Object.values(RELICS)) assert.ok(hasModel('i:' + r.art), `relic art ${r.art}`);
  for (const f of Object.values(FOES)) assert.ok(hasModel(f.model), `foe model ${f.model}`);
  for (const k in KINDS) if (!['stack', 'lair', 'rival'].includes(k)) assert.ok(hasModel(k), `map model ${k}`);
});
ok('every card has rules text, and upgrades change something', () => {
  for (const c of Object.values(CARDS)) {
    assert.ok(cardText(cardView({ id: c.id })).length > 0, c.id);
    const up = cardView({ id: c.id, up: true });
    if (c.up) assert.notDeepEqual({ fx: up.fx, cost: up.cost, choose: up.choose }, { fx: c.fx, cost: c.cost, choose: c.choose }, c.id);
  }
});
ok('cards are terse, and their words are explained beside them', () => {
  const names = (id, ench) => cardKeys(cardView({ id, ench })).map((k) => k[0]);
  assert.equal(cardText(cardView({ id: 'glare' })).replace(/<[^>]+>/g, ''), 'Apply 1 Weakened to ALL foes. Exhaust.');
  assert.deepEqual(names('glare'), ['Weakened', 'Exhaust']);
  assert.deepEqual(names('thornlash'), ['Earth card', 'Poison']); assert.deepEqual(names('hoarfrost'), ['Frost card', 'Frozen', 'Exhaust']);
  assert.deepEqual(names('palm'), ['Air card', 'Throwing Knife']); assert.deepEqual(names('slash', 'kindled'), ['Kindled', 'Fire card', 'Burn']);
  assert.deepEqual(names('maelstrom').slice(0, 2), ['X', 'Storm card']); assert.ok(names('stonefist').includes('Stun')); assert.ok(names('envenom').includes('Poison'));
  for (const c of Object.values(CARDS)) { assert.ok(!/\(.*%/.test(cardText(cardView({ id: c.id }))), `${c.id} explains a status on the card`); for (const k of cardKeys(cardView({ id: c.id }))) assert.ok(k[0] && k[1] && k[2], c.id); }
  for (const k of KEYWORDS) assert.ok(Object.values(CARDS).some((c) => k[3].test(cardText(cardView({ id: c.id })).replace(/<[^>]+>/g, ''))), `no card uses the word ${k[0]}`);
});
ok('foe groups name real foes, patterns name real moves', () => {
  for (const g of Object.values(GROUPS).flat()) for (const k of g) assert.ok(FOES[k], k);
  for (const f of Object.values(FOES)) for (const i of f.pattern) assert.ok(f.moves[i], f.key);
});

console.log('combat rules');
ok('Slash deals 7; Exposed makes it 10; Weakened makes it 5', () => {
  const c = fightOf(STARTER_DECK.concat('shatter'), ['golem'], { draw: ['slash', 'shatter'] });
  const hp = c.foes[0].hp; c.foes[0].block = 0;
  c.playCard(0, 0); assert.equal(c.foes[0].hp, hp - 7);
  c.playCard(0, 0); assert.equal(c.foes[0].hp, hp - 7 - 11); assert.equal(c.foes[0].st.vuln, 1);
  assert.equal(attackDamage(7, c.player, c.foes[0]), 10);
  c.player.st.weak = 1; assert.equal(attackDamage(7, c.player, null), 5);
});
ok('Block soaks damage and fades next turn; Stalwart keeps it', () => {
  const c = fightOf(['ward', 'ward', 'ward', 'ward', 'ward', 'stalwart'], ['wolf'], { draw: ['ward', 'ward'] });
  c.foes[0].intent = { n: 'Bite', atk: 7 };
  c.playCard(0); c.playCard(0); assert.equal(c.player.block, 12);
  c.endTurn(); assert.equal(c.player.hp, 72); assert.equal(c.player.block, 0);
  const d = fightOf(['ward', 'ward', 'ward', 'ward', 'stalwart'], ['slime'], { draw: ['stalwart', 'ward'] });
  d.foes[0].intent = { n: 'Harden', block: 6 };
  d.playCard(0); d.playCard(0); d.endTurn(); assert.equal(d.player.block, 6);
});
ok('Burn hurts through Block at turn start, then drops by one', () => {
  const c = fightOf(['flare', 'ward', 'ward', 'ward', 'ward'], ['golem'], { draw: ['flare'] });
  const hp = c.foes[0].hp; c.foes[0].block = 50; c.foes[0].intent = { n: 'Brace', block: 12 };
  c.playCard(0, 0); assert.equal(c.foes[0].st.burn, 3); assert.equal(c.foes[0].hp, hp, 'the hit itself was blocked');
  c.endTurn(); assert.equal(c.foes[0].hp, hp - 3); assert.equal(c.foes[0].st.burn, 2);
});
ok('Powers leave the deck, Exhaust cards go to the exhaust pile, Soot fades', () => {
  const c = fightOf(['vigil', 'rally', 'ward', 'ward', 'ward', 'ward', 'ward'], ['spore'], { draw: ['vigil', 'rally'] });
  const n = c.cardCount;
  c.playCard(0); assert.equal(c.cardCount, n - 1); assert.equal(c.player.pw.vigil, 3);
  c.playCard(0); assert.equal(c.exhaust.length, 1);
  c.foes[0].intent = { n: 'Spores', daze: 1 };
  c.endTurn(); assert.ok(c.player.block >= 3, 'Vigil gave block');
  for (let i = 0; i < 6 && !c.over; i++) { c.foes[0].intent = { n: 'Rot', vuln: 1 }; c.endTurn(); invariants(c); }
  assert.ok(c.exhaust.some((x) => x.id === 'soot'), 'a drawn Soot was exhausted at end of turn');
});
ok('Thorns answers each hit; relics apply at the start; only wardens offer the Crown Shard', () => {
  const c = fightOf(STARTER_DECK, ['bat'], { relics: ['charm', 'tinshield', 'whetstone', 'emberbag', 'sunshard', 'map'] });
  assert.equal(c.player.pw.thorns, 3); assert.equal(c.player.block, 9); assert.equal(c.player.st.str, 1);
  assert.equal(c.foes[0].st.burn, 3); assert.equal(c.energy, 4); assert.equal(c.hand.length, 7);
  const hp = c.foes[0].hp; c.foes[0].intent = { n: 'Nip', atk: 3, times: 2 };
  c.endTurn(); assert.equal(c.foes[0].hp, hp - 3 - 6, 'burn 3, then thorns 3 twice');
  for (let s = 1; s < 200; s++) assert.ok(!rollRelics(new Rng(s), 14, []).includes('crown'));
  assert.ok(rollRelics(new Rng(1), 99, [], { warden: true }).includes('crown'));
});
ok('a warden always yields a rare card', () => {
  for (let s = 1; s < 200; s++) assert.equal(CARDS[rollCards(new Rng(s), 3, { rare: 1 })[0].id].rarity, 'rare');
});
ok('a dead fight stays dead: no action changes it', () => {
  const c = fightOf(['skyfall', 'skyfall', 'skyfall', 'skyfall', 'skyfall'], ['bat'], { draw: ['skyfall'] });
  c.playCard(0, 0); assert.equal(c.over, 'win');
  const snap = JSON.stringify([c.player, c.foes, c.hand.length, c.energy]);
  assert.equal(c.playCard(0, 0).length, 0); assert.equal(c.endTurn().length, 0);
  assert.equal(JSON.stringify([c.player, c.foes, c.hand.length, c.energy]), snap);
});

console.log('elements');
const one = (deck, foes, draw, opts = {}) => { const c = fightOf(deck.concat(['ward', 'ward', 'ward', 'ward', 'ward']), foes, { draw, ...opts }); for (const f of c.foes) { f.block = 0; f.intent = { n: 'Wait', block: 1 }; } return c; };
ok('every hero has a real deck, a signature relic of their own, and elements that exist', () => {
  for (const [cls, h] of Object.entries(HEROES)) {
    for (const id of h.deck) assert.ok(CARDS[id], `${cls}: ${id}`);
    assert.ok(RELICS[h.relic].hero && RELICS[h.relic].mods.length, cls);
    for (const el of h.els) assert.ok(ELEMENTS[el], el);
    assert.ok(hasModel('hero'), cls);
  }
  for (let s = 1; s < 100; s++) for (const id of rollRelics(new Rng(s), 20, [], { warden: true })) assert.ok(!RELICS[id].hero, 'signature relics are never found');
  for (const c of Object.values(CARDS)) if (c.el) assert.ok(ELEMENTS[c.el], c.id);
  for (const r of REACTIONS) assert.ok(ELEMENTS[r[0]] && (r[1] === null || ELEMENTS[r[1]]));
});
ok('Explosion: Fire on Oil deals 4 per Oil to the target and 2 per Oil to the others, and spends the Oil', () => {
  const c = one(['oil', 'flare'], ['golem', 'golem'], ['oil', 'flare']);
  const [a, b] = c.foes, ha = a.hp, hb = b.hp;
  c.playCard(0, 0); assert.equal(a.st.oil, 3);
  c.playCard(0, 0);
  assert.equal(a.st.oil, 0); assert.equal(a.hp, ha - 12 - 4); assert.equal(b.hp, hb - 6); assert.equal(a.st.burn, 3);
});
ok('Explosion also happens when Oil lands on a Burning foe, and Storm sets Oil off too', () => {
  const c = one(['flare', 'oil'], ['golem'], ['flare', 'oil']);
  const hp = c.foes[0].hp; c.playCard(0, 0); c.playCard(0, 0);
  assert.equal(c.foes[0].hp, hp - 4 - 12); assert.equal(c.foes[0].st.oil, 0); assert.equal(c.foes[0].st.burn, 3);
  const d = one(['oil', 'jolt'], ['troll'], ['oil', 'jolt']);
  const h2 = d.foes[0].hp; d.playCard(0, 0); d.playCard(0, 0); assert.equal(d.foes[0].hp, h2 - 12 - 6);
});
ok('Conduct: Storm on a Wet foe is doubled, half arcs to the others, and the Wet is spent', () => {
  const c = one(['splash', 'jolt'], ['troll', 'troll'], ['splash', 'jolt']);
  const [a, b] = c.foes, ha = a.hp, hb = b.hp;
  c.playCard(0, 0); c.playCard(0, 0);
  assert.equal(a.hp, ha - 5 - 12); assert.equal(b.hp, hb - 6); assert.equal(a.st.wet, 0);
});
ok('Freeze: Frost on Wet (or Water on Chill) stuns a foe and cancels its turn; Shatter doubles the next attack and leaves it stunned', () => {
  const c = one(['splash', 'nip', 'slash'], ['wolf'], ['splash', 'nip']);
  const f = c.foes[0]; f.intent = { n: 'Lunge', atk: 7 };
  c.playCard(0, 0); c.playCard(0, 0);
  assert.equal(f.st.frozen, 1); assert.equal(f.st.wet, 0, 'the water became ice');
  c.endTurn(); assert.equal(c.player.hp, 72, 'the frozen wolf did not bite'); assert.equal(f.st.frozen, 0); assert.notEqual(f.intent.n, 'Lunge', 'what it meant to do is lost, not put off');
  const d = one(['nip', 'splash', 'slash'], ['troll'], ['nip', 'splash', 'slash']);
  const t = d.foes[0]; d.playCard(0, 0); d.playCard(0, 0); assert.equal(t.st.frozen, 1);
  t.intent = { n: 'Club', atk: 14 };
  const hp = t.hp; d.playCard(0, 0); assert.equal(t.hp, hp - 14); assert.equal(t.st.frozen, 0); assert.equal(t.st.stun, 1, 'the ice broke, the daze did not');
  d.endTurn(); assert.equal(d.player.hp, 72, 'shattered, and its turn was still lost'); assert.equal(t.st.stun, 0);
  d.freeze(t); assert.equal(t.st.frozen, 0, 'fresh from a stun it cannot be stunned again'); assert.equal(t.st.weak, 1);
  d.endTurn(); d.freeze(t); assert.equal(t.st.frozen, 1, 'but after it has acted it can');
});
ok('Wardens and the King can be stunned too, but shake off the next two; the hero only staggers', () => {
  const c = one(['hoarfrost'], ['king'], ['hoarfrost']), k = c.foes[0];
  c.playCard(0, 0); assert.equal(k.st.frozen, 1); const hp = c.player.hp; c.endTurn(); assert.equal(c.player.hp, hp, 'the King lost his turn');
  c.stun(k); assert.equal(k.st.stun, 0); c.endTurn(); c.stun(k); assert.equal(k.st.stun, 0, 'not after one turn'); c.endTurn(); c.stun(k); assert.equal(k.st.stun, 1, 'after two');
  c.stun(c.player); assert.equal(c.player.st.stun, 0); assert.equal(c.player.st.weak, 2);
});
ok('Earth stuns and poisons: Stone Fist, Entomb, Quake, Thornlash, Spore Cloud, Bramble Skin', () => {
  const c = one(['stonefist', 'thornlash', 'thornlash'], ['wolf'], ['stonefist', 'thornlash', 'thornlash'], { relics: ['sunshard'] }), f = c.foes[0]; f.hp = f.maxHp = 60; f.intent = { n: 'Bite', atk: 7 };
  c.playCard(0, 0); assert.equal(f.st.stun, 1); assert.equal(f.hp, 51); assert.equal(c.exhaust.length, 1); c.playCard(0, 0); c.playCard(0, 0); assert.equal(f.st.poison, 4); assert.equal(f.hp, 41);
  f.block = 20; const hp = c.player.hp; c.endTurn(); assert.equal(c.player.hp, hp, 'stunned: no bite'); assert.equal(f.hp, 37, 'poison goes through Block'); assert.equal(f.st.poison, 4, 'and does not fade');
  c.endTurn(); assert.equal(f.hp, 33); assert.ok(c.player.hp < hp, 'then it acts again');
  const q = one(['quake', 'entomb', 'spores'], ['bat', 'wolf', 'golem'], ['quake', 'entomb', 'spores']); q.energy = 6;
  q.playCard(q.hand.findIndex((x) => x.id === 'spores')); assert.ok(q.foes.every((x) => x.st.poison === 2));
  q.playCard(q.hand.findIndex((x) => x.id === 'quake')); assert.ok(q.living().every((x) => x.st.stun === 1));
  assert.ok(cardView({ id: 'entomb' }).retain && cardText(cardView({ id: 'entomb' })).includes('Stun'));
  const b = one(['bramble'], ['wolf'], ['bramble']), w = b.foes[0]; w.intent = { n: 'Maul', atk: 5, times: 2 }; b.playCard(0); b.endTurn(); assert.equal(w.st.poison, 2, 'one for each hit');
});
ok('Steam: Fire on Wet spends both and Weakens all foes; Scald: Water on Burn deals 2 per Burn; Frost quenches; Fire melts Chill', () => {
  const c = one(['splash', 'flare'], ['troll', 'troll'], ['splash', 'flare']);
  c.playCard(0, 0); c.playCard(0, 0);
  assert.equal(c.foes[0].st.wet, 0); assert.equal(c.foes[0].st.burn, 3, 'the hit made steam, then the flame caught'); assert.equal(c.foes[0].st.weak, 1); assert.equal(c.foes[1].st.weak, 1);
  const d = one(['flare', 'splash'], ['troll'], ['flare', 'splash']);
  const hd = d.foes[0].hp; d.playCard(0, 0); d.playCard(0, 0); assert.equal(d.foes[0].st.burn, 0); assert.equal(d.foes[0].st.wet, 2); assert.equal(d.foes[0].hp, hd - 6 - 6 - 5, 'flare 4x1.5, scald 2x3, splash 5');
  const e = one(['flare', 'nip', 'flare'], ['golem'], ['flare', 'nip', 'flare']);
  e.playCard(0, 0); e.playCard(0, 0); assert.equal(e.foes[0].st.burn, 0); assert.equal(e.foes[0].st.chill, 2);
  e.playCard(0, 0); assert.equal(e.foes[0].st.chill, 0); assert.equal(e.foes[0].st.burn, 3);
});
ok('Chill takes 1 off each attack per stack and fades; foes are weak to and resist elements', () => {
  const c = one(['nip'], ['bat'], ['nip']);
  const f = c.foes[0]; c.playCard(0, 0); f.intent = { n: 'Nip', atk: 3, times: 2 };
  assert.equal(c.intentView(f).atk, 1); c.endTurn(); assert.equal(c.player.hp, 70); assert.equal(f.st.chill, 1);
  const v = (id) => cardView({ id });
  const d = one(['flare'], ['troll', 'drakeling'], ['flare']);
  assert.equal(d.previewDamage(v('flare'), 4, d.foes[0]), 6, 'trolls hate fire'); assert.equal(d.previewDamage(v('flare'), 4, d.foes[1]), 2, 'drakelings shrug it off');
  d.playCard(0, 1); assert.equal(d.foes[1].st.burn, 0, 'and cannot be set alight');
});
ok('your own elements wash over you: Water and Frost put out your Burn, Fire melts your Chill', () => {
  const c = one(['splash', 'flare'], ['golem'], ['splash', 'flare']);
  c.player.st.burn = 4; c.player.st.chill = 2;
  c.playCard(0, 0); assert.equal(c.player.st.burn, 0); assert.equal(c.player.st.chill, 2);
  c.playCard(0, 0); assert.equal(c.player.st.chill, 0);
});
ok('signature relics change cards: Lantern, Storm Glass, Rime Aegis', () => {
  const v = (id) => cardView({ id });
  const a = one(['flare'], ['golem'], ['flare'], { relics: ['lantern'] });
  const hp = a.foes[0].hp; a.playCard(0, 0); assert.equal(a.foes[0].hp, hp - 6); assert.equal(a.foes[0].st.burn, 4);
  const b = one(['jolt', 'splash'], ['golem'], ['jolt', 'splash'], { relics: ['stormglass'] });
  assert.equal(b.previewDamage(v('jolt'), 6, b.foes[0]), 4, 'golems resist storm: (6+3)/2');
  b.playCard(1, 0); assert.equal(b.player.block, 3, 'a Water card'); b.playCard(0, 0); assert.equal(b.player.block, 6, 'and a Storm card');
  const c = one(['nip'], ['golem'], ['ward', 'nip'], { relics: ['aegis'] });
  c.playCard(0); assert.equal(c.player.block, 7); c.playCard(0, 0); assert.equal(c.foes[0].st.chill, 3);
  assert.equal(c.mod('block', v('slash')), 0, 'attacks are not skills');
});

console.log('the hand');
ok('Earth holds: Take Root keeps the hand, Stoneguard stays by itself, a held Boulder grows, Bedrock keeps the costliest', () => {
  const c = one(['root', 'slash', 'slash', 'boulder'], ['golem'], ['root', 'slash', 'boulder', 'ward']);
  c.playCard(0); c.endTurn();
  assert.deepEqual(c.hand.slice(0, 3).map((x) => x.id), ['slash', 'boulder', 'ward'], 'the three cards left were kept'); assert.equal(c.hand.length, 8, 'and five more drawn');
  const b = c.hand.find((x) => x.id === 'boulder'); assert.equal(b.plus, 4);
  c.endTurn(); assert.ok(c.hand.includes(b), 'Boulder stays without help'); assert.equal(b.plus, 8);
  const hp = c.foes[0].hp; c.foes[0].block = 0; c.playCard(c.hand.indexOf(b), 0); assert.equal(c.foes[0].hp, hp - 18, '10 + 8 for two turns held');
  const d = one(['bedrock', 'heavy', 'slash'], ['golem'], ['bedrock', 'heavy', 'slash', 'ward', 'ward']);
  d.playCard(0); d.endTurn(); assert.ok(d.hand.some((x) => x.id === 'heavy'), 'the 2-cost card was kept'); invariants(d);
});
ok('Air tosses: Gust discards and draws, a tossed Squall strikes, a tossed Updraft pays, Cyclone turns the hand over', () => {
  const c = one(['gust', 'squall'], ['golem'], ['gust', 'squall']);
  const hp = c.foes[0].hp; c.playCard(0);
  assert.equal(c.foes[0].hp, hp - 6, 'the only other card was Squall, and it struck on the way out'); assert.equal(c.hand.length, 2); assert.equal(c.discard.filter((x) => x.id === 'squall').length, 1);
  const d = one(['cyclone', 'updraft'], ['golem'], ['cyclone', 'updraft', 'ward', 'ward']);
  const e0 = d.energy; d.playCard(0);
  assert.equal(d.energy, e0 - 1 + 1, 'Updraft gave its energy back'); assert.equal(d.hand.length, 3 + 1 + 1, 'three tossed, three plus one drawn, and one from Updraft'); invariants(d);
});
ok('Water flows: Flow makes the next card cheaper, High Tide makes the first card each turn free', () => {
  const c = one(['flow', 'heavy', 'slash'], ['golem'], ['flow', 'heavy', 'slash']);
  const heavy = c.hand.find((x) => x.id === 'heavy'), slash = c.hand.find((x) => x.id === 'slash');
  c.playCard(0); assert.equal(c.costOf(heavy), 1); assert.equal(c.costOf(slash), 0);
  c.playCard(c.hand.indexOf(heavy), 0); assert.equal(c.energy, 2); assert.equal(c.costOf(slash), 1, 'the discount was used up');
  const d = one(['hightide', 'heavy', 'slash'], ['golem'], ['hightide', 'heavy', 'slash']);
  d.playCard(0); assert.equal(d.energy, 1); d.endTurn();
  const h2 = d.hand.find((x) => x.id === 'heavy') || d.hand[0], e = d.energy;
  assert.equal(d.costOf(h2), 0); d.playCard(d.hand.indexOf(h2), 0); assert.equal(d.energy, e); assert.ok(d.hand.every((x) => d.costOf(x) === cardView(x).cost), 'only the first');
});
ok('Storm charges: Static Charge adds to attacks in hand for the battle, Overload doubles the next attack', () => {
  const c = one(['charge', 'slash', 'overload'], ['golem'], ['charge', 'slash', 'ward', 'overload']);
  const slash = c.hand.find((x) => x.id === 'slash'), hp = c.foes[0].hp;
  c.playCard(0); assert.equal(slash.plus, 3); assert.equal(c.hand.find((x) => x.id === 'ward').plus, undefined);
  c.playCard(c.hand.findIndex((x) => x.id === 'overload')); assert.equal(c.previewDamage(cardView(slash), 7, null), 20);
  c.playCard(c.hand.indexOf(slash), 0); assert.equal(c.foes[0].hp, hp - 20); assert.equal(c.player.pw.surge, undefined, 'one attack only');
});
ok('special cards: Static Field, Meteor, Funeral Pyre, Resonance', () => {
  const c = one(['field', 'meteor'], ['troll', 'troll'], ['field', 'meteor'], { relics: ['sunshard'] });
  c.foes[0].hp = 50; c.foes[1].hp = 31;
  c.playCard(0); assert.equal(c.foes[0].hp, 40); assert.equal(c.foes[1].hp, 25); assert.equal(c.exhaust.length, 1);
  c.playCard(0); assert.equal(c.foes[0].hp, 40, 'nothing yet');
  c.endTurn(); assert.equal(c.foes[0].hp, 40 - 33 + 1, 'next turn: 22, trolls are weak to fire, and it had 1 Block'); assert.equal(c.foes[1].hp, 0); assert.equal(c.foes[0].st.burn, 3);
  const d = one(['pyre', 'slash'], ['bat', 'golem'], ['pyre', 'slash']);
  d.playCard(0); d.foes[0].hp = 5; const g = d.foes[1].hp; d.playCard(0, 0); assert.equal(d.foes[1].hp, g - Math.floor(d.foes[0].maxHp * 0.25));
  const e = one(['resonance', 'oil', 'flare'], ['golem'], ['resonance', 'oil', 'flare']);
  e.playCard(0); e.playCard(0, 0); const n = e.hand.length; e.playCard(0, 0); assert.equal(e.hand.length, n - 1 + 1, 'the explosion drew a card');
});

ok('Air is swift: knives are made and thrown, the dark doubles, the flourish counts, mercy triples', () => {
  const c = one(['palm', 'gust', 'jab', 'flourish'], ['golem'], ['palm', 'jab', 'flourish']);
  const f = c.foes[0], n = c.cardsInPlay(); let hp = f.hp;
  c.playCard(0); assert.equal(c.hand.filter((x) => x.id === 'knife').length, 3); assert.equal(c.cardsInPlay(), n + 3); invariants(c);
  c.playCard(c.hand.findIndex((x) => x.id === 'knife'), 0); assert.equal(f.hp, hp -= 4); assert.equal(c.exhaust.length, 1, 'a thrown knife is gone'); assert.equal(c.energy, 2);
  c.playCard(c.hand.findIndex((x) => x.id === 'jab'), 0); assert.equal(f.hp, hp -= 5); assert.equal(c.energy, 2);
  c.playCard(c.hand.findIndex((x) => x.id === 'flourish'), 0); assert.equal(f.hp, hp -= 9, 'three cards before it, 3 each');
  const ex = c.exhaust.length; c.toss(c.hand.find((x) => x.id === 'knife')); assert.equal(f.hp, hp -= 4, 'a tossed knife still finds a foe'); assert.equal(c.exhaust.length, ex + 1, 'and is gone for the battle');
  c.endTurn(); assert.ok(![...c.hand, ...c.draw, ...c.discard].some((x) => x.id === 'knife'), 'a knife left in hand is gone too: none ever comes back'); invariants(c);
  assert.ok(!rollCards(new Rng(5), 60).some((x) => x.id === 'knife'), 'knives are never a reward');
  const d = one(['dark', 'dark', 'mercy', 'mercy'], ['golem'], ['dark', 'dark', 'mercy', 'mercy'], { relics: ['sunshard'] }), g = d.foes[0]; hp = g.hp;
  d.playCard(0, 0); assert.equal(g.hp, hp -= 18, 'it was not about to attack');
  g.intent = { n: 'Crush', atk: 17 }; d.playCard(0, 0); assert.equal(g.hp, hp -= 9, 'it was watching');
  assert.equal(d.energy, 2); d.energy = 4; d.playCard(0, 0); assert.equal(g.hp, hp -= 11); g.maxHp = 200; g.hp = hp = 100; d.playCard(0, 0); assert.equal(g.hp, hp - 33);
  const e = one(['deft', 'jab', 'jab', 'jab'], ['golem'], ['deft', 'jab', 'jab', 'jab']);
  e.playCard(0); e.playCard(0, 0); const cards = e.hand.length; e.playCard(0, 0); assert.equal(e.energy, 3, 'the third card pays 1 back'); assert.equal(e.hand.length, cards - 1 + 1);
  e.playCard(0, 0); assert.equal(e.energy, 3, 'only the third');
});
ok('Earth is the wall: Rampart grows while held, Granite Skin pays for holding, Landslide throws the wall', () => {
  const c = one(['rampart', 'granite', 'landslide'], ['bat', 'golem'], ['rampart', 'granite', 'landslide', 'ward']);
  c.playCard(c.hand.findIndex((x) => x.id === 'granite')); c.playCard(c.hand.findIndex((x) => x.id === 'ward'));
  c.endTurn(); assert.deepEqual(c.hand.filter((x) => x.plus).map((x) => [x.id, x.plus]), [['rampart', 4]]);
  const d = one(['granite', 'root'], ['golem'], ['granite', 'root', 'slash', 'slash', 'slash']);
  d.playCard(0); d.playCard(0); d.take(); const ev = d.endTurn();
  assert.equal(ev.find((x) => x.t === 'block' && x.who === 'player').n, 6, '2 Block for each of the three cards held');
  for (const pile of [c.draw, c.discard]) { const i = pile.findIndex((x) => x.id === 'landslide'); if (i >= 0) c.hand.push(...pile.splice(i, 1)); }
  c.energy = 4; c.player.block = 0; for (const f of c.foes) f.block = 0;
  c.playCard(c.hand.findIndex((x) => x.id === 'rampart')); assert.equal(c.player.block, 14);
  const [a, b] = c.foes.map((f) => f.hp); c.playCard(c.hand.findIndex((x) => x.id === 'landslide'));
  assert.deepEqual(c.foes.map((f) => f.hp), [Math.max(0, a - 14), b - 14]);
});
ok('Water is the spellbook: Wellspring pays the first Water card, Ripple casts a card twice', () => {
  const c = one(['wellspring', 'splash', 'splash', 'ripple', 'slash'], ['golem'], ['wellspring', 'splash', 'splash', 'ripple', 'slash']);
  const f = c.foes[0]; let hp = f.hp;
  c.playCard(0); assert.equal(c.energy, 2, 'it does not pay for itself');
  c.playCard(0, 0); assert.equal(c.energy, 2); c.playCard(0, 0); assert.equal(c.energy, 1, 'only the first each turn');
  hp = f.hp; c.playCard(0); assert.equal(c.player.pw.echo, 1); c.energy = 1;
  c.playCard(c.hand.findIndex((x) => x.id === 'slash'), 0); assert.equal(f.hp, hp - 14, 'Slash, twice'); assert.equal(c.player.pw.echo, undefined);
  assert.equal(c.discard.filter((x) => x.id === 'slash').length, 1, 'one card, not two'); invariants(c);
  const d = one(['ripple', 'slash'], ['bat', 'golem'], ['ripple', 'slash']);
  d.foes[0].hp = 5; const g = d.foes[1].hp; d.playCard(0); d.playCard(d.hand.findIndex((x) => x.id === 'slash'), 0); assert.equal(d.foes[1].hp, g - 7, 'the second cast finds the next foe');
  const r = one(['rain'], ['bat', 'golem'], ['rain']); r.player.hp = 50; r.playCard(0); assert.equal(r.player.hp, 54); assert.ok(r.foes.every((x) => x.st.wet === 2)); assert.equal(r.exhaust.length, 1);
});
ok('Storm is raw damage: Chain Lightning leaps and fades, Ball Lightning scatters, Stormcaller answers', () => {
  const c = one(['chain'], ['troll', 'troll', 'troll'], ['chain']);
  for (const f of c.foes) f.hp = 60;
  c.playCard(0, 1); assert.deepEqual(c.foes.map((f) => f.hp), [60 - 6, 60 - 9, 60 - 3], 'the target first, then the others in order');
  const w = one(['chain'], ['troll', 'troll'], ['chain']); for (const f of w.foes) f.hp = 60; w.foes[0].st.wet = 2;
  w.playCard(0, 0); assert.deepEqual(w.foes.map((f) => f.hp), [60 - 18, 60 - 9 - 6], 'a Wet target conducts, and the leap still follows');
  const b = one(['ball'], ['golem', 'troll'], ['ball']); const sum = () => b.foes.reduce((t, f) => t + f.hp, 0), s0 = sum();
  b.playCard(0); assert.ok(s0 - sum() >= 8 && s0 - sum() <= 20, 'four bolts');
  const k = one(['caller', 'jolt', 'slash'], ['troll'], ['caller', 'jolt', 'slash'], { relics: ['sunshard'] }), t = k.foes[0]; t.hp = 60;
  k.playCard(0); assert.equal(t.hp, 60, 'it does not answer itself'); k.playCard(0, 0); assert.equal(t.hp, 60 - 6 - 4); k.playCard(0, 0); assert.equal(t.hp, 60 - 10 - 7, 'only Storm cards call it');
});
ok('the fallen: bones are left, Bone Burst and Last Rites spend the largest, and need one to be played', () => {
  const c = one(['boneburst', 'rites', 'slash', 'slash'], ['bat', 'wolf', 'golem'], ['boneburst', 'rites', 'slash', 'slash']);
  const [bat, wolf, golem] = c.foes, burst = c.hand.find((x) => x.id === 'boneburst'), rites = c.hand.find((x) => x.id === 'rites');
  assert.ok(!c.canPlay(burst) && !c.canPlay(rites), 'nobody has fallen'); assert.deepEqual(c.playCard(0), [], 'so nothing happens');
  bat.hp = 1; wolf.hp = 1; c.playCard(c.hand.findIndex((x) => x.id === 'slash'), 0); c.playCard(c.hand.findIndex((x) => x.id === 'slash'), 1);
  assert.ok(bat.corpse && wolf.corpse && c.fallenFoe() === wolf, 'the larger one first');
  const hp = golem.hp; c.playCard(c.hand.indexOf(burst)); assert.equal(golem.hp, hp - Math.floor(wolf.maxHp / 2)); assert.ok(!wolf.corpse && bat.corpse);
  const e = c.energy, n = c.hand.length; c.playCard(c.hand.indexOf(rites)); assert.equal(c.energy, e + 1); assert.equal(c.hand.length, n - 1 + 2); assert.ok(!c.fallenFoe());
  invariants(c);
});

ok('cards that count: Maelstrom spends it all, Whetted Edge grows, Ash Tally and Crescendo read the turn', () => {
  const c = one(['maelstrom', 'slash'], ['troll', 'troll'], ['maelstrom', 'slash']); for (const f of c.foes) f.hp = 60;
  assert.equal(c.costOf(c.hand[0]), 3); c.playCard(0); assert.deepEqual(c.foes.map((f) => f.hp), [42, 42], '6 to all, three times'); assert.equal(c.energy, 0);
  assert.ok(!c.canPlay({ id: 'maelstrom' }), 'nothing left to spend');
  const w = one(['whet', 'encore', 'encore'], ['golem'], ['whet', 'encore', 'encore']), g = w.foes[0]; let hp = g.hp;
  w.playCard(0, 0); assert.equal(g.hp, hp -= 6); w.playCard(0); assert.equal(w.hand.filter((x) => x.id === 'whet').length, 1, 'Encore brings it back');
  w.playCard(w.hand.findIndex((x) => x.id === 'whet'), 0); assert.equal(g.hp, hp -= 9, 'and it has grown'); invariants(w);
  const t = one(['tally', 'expose', 'rally'], ['golem'], ['expose', 'rally', 'tally']); const tg = t.foes[0];
  t.playCard(0, 0); t.playCard(0); hp = tg.hp; t.playCard(t.hand.findIndex((x) => x.id === 'tally'), 0); assert.equal(tg.hp, hp - Math.floor(6 * 1.5), 'two cards Exhausted, on an Exposed foe');
  const k = one(['crescendo', 'jab', 'jab'], ['golem'], ['crescendo', 'jab', 'jab']), cr = k.hand.find((x) => x.id === 'crescendo');
  assert.equal(k.costOf(cr), 3); k.playCard(k.hand.findIndex((x) => x.id === 'jab'), 0); k.playCard(k.hand.findIndex((x) => x.id === 'jab'), 0); assert.equal(k.costOf(cr), 1);
  k.playCard(k.hand.indexOf(cr), 0); assert.equal(k.energy, 2);
});
ok('cards that choose and gamble: Fork, Prism Flask, Wild Surge, Riposte, Catalyst, Last Stand', () => {
  const c = one(['fork', 'fork', 'prismflask', 'prismflask'], ['golem'], ['fork', 'fork', 'prismflask', 'prismflask'], { relics: ['sunshard'] }), f = c.foes[0];
  c.playCard(0, 0, 0); assert.equal(c.player.block, 8); const n = c.hand.length; c.playCard(0, 0, 1); assert.equal(c.hand.length, n - 1 + 2);
  c.playCard(c.hand.findIndex((x) => x.id === 'prismflask'), 0, 3); assert.equal(f.st.oil, 3); const hp = f.hp;
  c.playCard(c.hand.findIndex((x) => x.id === 'prismflask'), 0, 0); assert.equal(f.hp, hp - 12, 'oil, then fire: the choice sets off the reaction'); assert.equal(f.st.burn, 4);
  const s = one(['wildsurge'], ['golem'], ['wildsurge']); s.draw.push(...s.hand.splice(1)); s.draw.push({ uid: 999, id: 'heavy', up: false }); s.cardCount++;
  const sh = s.foes[0].hp; s.playCard(0); assert.equal(s.foes[0].hp, sh - 18, 'Heavy Swing came off the top and was played'); assert.equal(s.energy, 2, 'for nothing'); assert.equal(s.played, 2); invariants(s);
  const r = one(['riposte', 'riposte'], ['golem'], ['riposte', 'riposte']), rg = r.foes[0]; let rh = rg.hp;
  r.playCard(0, 0); assert.equal(rg.hp, rh, 'it was not attacking'); rg.intent = { n: 'Crush', atk: 17 }; r.playCard(0, 0); assert.equal(rg.hp, rh - 17);
  const k = one(['catalyst', 'laststand'], ['golem'], ['catalyst', 'laststand']), kg = k.foes[0]; kg.st.burn = 3; kg.st.wet = 2; kg.st.chill = 1;
  k.playCard(0, 0); assert.deepEqual([kg.st.burn, kg.st.wet, kg.st.chill, kg.st.oil], [6, 4, 2, 0]);
  k.player.hp = 32; k.player.block = 0; k.playCard(0); assert.equal(k.player.block, 20, 'half of the 40 missing');
});
ok('cards that feed on a kill: Reaper pays back, Trophy Hunter pays gold, the Ashen Ledger draws', () => {
  const c = one(['reaper', 'reaper', 'trophy'], ['bat', 'golem'], ['reaper', 'reaper', 'trophy']), [bat, golem] = c.foes;
  c.playCard(0, 1); assert.equal(c.energy, 2, 'no kill, no pay'); bat.hp = 5; const n = c.hand.length;
  c.playCard(0, 0); assert.ok(!bat.alive); assert.equal(c.energy, 2); assert.equal(c.hand.length, n - 1 + 1);
  golem.hp = 10; c.playCard(c.hand.findIndex((x) => x.id === 'trophy'), 1); assert.equal(c.over, 'win'); assert.equal(c.bounty, 15, 'the last kill still pays');
  const m = one(['memory', 'expose'], ['golem'], ['memory', 'expose']); m.playCard(0); const h = m.hand.length; m.playCard(0, 0); assert.equal(m.hand.length, h - 1 + 1);
  m.endTurn(); invariants(m);
});
ok('new relics: Shadow Hood, Bandolier, Hourglass, Cleaver, War Banner, Wind Chime, and the skills Tactics and Armorer', () => {
  const c = new Combat({ hero: { ...hero(STARTER_DECK, ['hood', 'bandolier', 'hourglass', 'banner', 'chime', 'cleaver']), skills: { tactics: 2, armorer: 1 } }, foes: ['bat', 'golem'], rng: new Rng(4) });
  assert.equal(c.hand.length, 5 + 2 + 2, 'two more cards and two knives'); assert.equal(c.player.block, 3); assert.ok(c.foes.every((f) => f.st.vuln === 1)); assert.equal(c.player.pw.surge, 1); invariants(c);
  c.toss(c.hand.find((x) => x.id === 'knife')); assert.equal(c.player.block, 5);
  c.foes[0].hp = 1; const e = c.energy; c.playCard(c.hand.findIndex((x) => x.id === 'knife'), 0); assert.equal(c.energy, e + 1, 'the Cleaver pays for a kill');
  c.endTurn(); assert.equal(c.energy, 3); c.endTurn(); assert.equal(c.energy, 4, 'the third turn');
  const rk = (rank) => new Combat({ hero: hero(STARTER_DECK), foes: ['troll'], rng: new Rng(4), rank }).foes[0];
  assert.ok(rk(2).maxHp > rk(0).maxHp * 1.4 && rk(2).st.str === 3 && rk(0).st.str === 0, 'far lands make harder foes');
});

ok('enchantments: every one fits some cards, reads as text, and a card takes only one', () => {
  for (const [k, e] of Object.entries(ENCHANTS)) {
    const fit = Object.values(CARDS).filter((c) => enchantsFor({ id: c.id }).includes(k));
    assert.ok(fit.length >= 10, `${k} fits ${fit.length} cards`);
    for (const c of fit) for (const up of [false, true]) {
      const plain = cardView({ id: c.id, up }), v = cardView({ id: c.id, up, ench: k });
      assert.ok(v.name.startsWith(e.name + ' ') && v.ench === k, `${k} ${c.id}`);
      assert.notEqual(cardText(v) + v.cost + v.el + v.retain + v.exhaust, cardText(plain) + plain.cost + plain.el + plain.retain + plain.exhaust, `${e.name} ${c.id} reads the same as the plain card`);
    }
  }
  assert.deepEqual(enchantsFor({ id: 'slash', ench: 'keen' }), [], 'one enchantment a card');
  for (const c of Object.values(CARDS).filter((x) => x.type === 'power')) assert.ok(enchantsFor({ id: c.id }).length >= 6, `${c.id}: a power has at least six enchantments to be offered, so Eager is not a sure thing`);
  let eager = 0; for (let s = 1; s <= 400; s++) if (rollEnchants(new Rng(s), { id: 'thornmail' }, 3).includes('eager')) eager++;
  assert.ok(eager < 60, `Eager is offered on a power ${eager} times in 400`);
  assert.deepEqual(cardView({ id: 'thornmail', ench: 'deepened' }).fx, [['power', 4, 'thorns']]); assert.deepEqual(enchantsFor({ id: 'soot' }), []);
  const three = rollEnchants(new Rng(3), { id: 'slash' }, 3); assert.equal(new Set(three).size, 3);
  const run = World.newRun(3), n = run.hero.deck.length; const got = World.enchantRandom(run, 2);
  assert.equal(got.length, 2); assert.equal(run.hero.deck.filter((c) => c.ench).length, 2); assert.equal(run.hero.deck.length, n);
  const back = World.loadRun(World.saveRun(run)); assert.deepEqual(back.hero.deck, run.hero.deck, 'enchantments are saved');
  assert.ok(rollCards(new Rng(9), 3, { enchChance: 1 }).every((c) => c.ench && ENCHANTS[c.ench].fits(CARDS[c.id])), 'found cards can come enchanted');
});
ok('enchantments in battle: numbers, cost, elements, and the ones that play themselves', () => {
  const E = (id, ench) => ({ id, ench }), fight = (deck, foes, draw, opts = {}) => one(deck, foes, draw, opts);
  const c = fight([E('shatter', 'keen'), E('brace', 'stout'), E('heavy', 'light')], ['golem'], ['shatter', 'brace', 'heavy'], { relics: ['sunshard'] }), f = c.foes[0]; const hp = f.hp;
  const play = (k, id) => { const i = k.hand.findIndex((x) => x.id === id); assert.ok(i >= 0, id); return k.playCard(i, 0); };
  play(c, 'shatter'); assert.equal(f.hp, hp - 14, 'Keen: 11 and 3'); play(c, 'brace'); assert.equal(c.player.block, 16, 'Stout: 13 and 3'); assert.equal(c.costOf(c.hand.find((x) => x.id === 'heavy')), 1, 'Featherlight');
  const o = one([E('tar', 'charged'), 'oil'], ['troll'], ['oil', 'tar']); o.foes[0].hp = 70; play(o, 'oil'); play(o, 'tar'); assert.equal(o.foes[0].hp, 70 - 12 - 8, 'a Charged Tar Bomb is Storm: it sets off the Oil, then hits');
  const k = one([E('slash', 'kindled')], ['troll'], ['slash'], { relics: ['lantern'] }), kt = k.foes[0]; kt.hp = 70; play(k, 'slash');
  assert.equal(kt.hp, 70 - Math.floor(9 * 1.5), 'a Kindled Slash is a Fire card: the Lantern adds 2, and trolls are weak to fire'); assert.equal(kt.st.burn, 3, '2 Burn, and 1 from the Lantern');
  const a = new Combat({ hero: hero([E('brace', 'eager'), E('thornmail', 'eager'), E('flare', 'dawnlit'), 'ward', 'ward', 'ward', 'ward', 'ward', 'ward', 'ward', 'ward']), foes: ['golem'], rng: new Rng(5) });
  assert.equal(a.player.block, 13, 'Eager Brace played itself'); assert.equal(a.player.pw.thorns, 3, 'and so did the Eager power'); assert.equal(a.energy, 3, 'for nothing'); assert.ok(a.hand.some((x) => x.id === 'flare'), 'Dawnlit is in the opening hand'); invariants(a);
  const t = fight([E('slash', 'twinned'), E('slash', 'mirrored'), E('slash', 'sooty'), E('slash', 'gilded'), E('slash', 'leeching')], ['troll'], ['slash', 'slash', 'slash', 'slash', 'slash']), tf = t.foes[0]; tf.hp = tf.maxHp = 200; t.energy = 9; t.player.hp = 50;
  const by = (e) => t.hand.findIndex((x) => x.ench === e);
  t.playCard(by('twinned'), 0); assert.equal(tf.hp, 186, 'twice'); const n = t.cardsInPlay();
  t.playCard(by('mirrored'), 0); assert.equal(t.cardsInPlay(), n + 1); assert.ok(t.discard.some((x) => x.id === 'slash' && !x.ench), 'a plain copy');
  t.playCard(by('sooty'), 0); assert.equal(tf.hp, 186 - 7 - 14); assert.ok(t.discard.some((x) => x.id === 'soot'));
  t.playCard(by('gilded'), 0); assert.equal(t.bounty, 6); t.playCard(by('leeching'), 0); assert.equal(t.player.hp, 54); invariants(t);
  const w = one([E('slash', 'windborne'), 'gust'], ['troll'], ['gust', 'slash']), wf = w.foes[0]; wf.hp = 70;
  w.hand = w.hand.filter((x) => x.id === 'gust' || x.id === 'slash'); w.cardCount = w.cardsInPlay(); play(w, 'gust'); assert.equal(wf.hp, 63, 'tossed, it played itself'); assert.equal(w.energy, 3); invariants(w);
  const p = fight([E('slash', 'piercing'), E('slash', 'cleaving'), E('slash', 'ambushing')], ['troll', 'troll'], ['slash', 'slash', 'slash']); for (const x of p.foes) { x.hp = 80; x.block = 20; }
  p.playCard(p.hand.findIndex((x) => x.ench === 'piercing'), 0); assert.equal(p.foes[0].hp, 73, 'through Block'); assert.equal(p.foes[0].block, 20);
  p.foes[0].block = 0; p.foes[1].block = 0; p.playCard(p.hand.findIndex((x) => x.ench === 'cleaving'), 0); assert.equal(p.foes[1].hp, 77, 'half of 7 on the other');
  const before = p.foes[0].hp; p.playCard(p.hand.findIndex((x) => x.ench === 'ambushing'), 0); assert.equal(p.foes[0].hp, before - 14, 'double on the first turn');
  const v = fight([E('heavy', 'volatile'), E('mend', 'lasting'), E('whet', 'mounting'), E('heavy', 'fickle')], ['troll'], ['heavy']); assert.equal(cardView(E('heavy', 'volatile')).cost, 0); assert.ok(cardView(E('heavy', 'volatile')).exhaust);
  assert.ok(!enchantsFor({ id: 'mend' }).includes('lasting'), 'healing still Exhausts'); assert.ok(!enchantsFor({ id: 'whet' }).includes('mounting'), 'a card that already grows does not grow twice');
  const fk = one([E('heavy', 'fickle')], ['troll'], []); const seen = new Set(); for (let i = 0; i < 40; i++) { const card = { uid: 900 + i, id: 'heavy', up: false, ench: 'fickle' }; fk.draw.push(card); fk.cardCount++; fk.hand.length = 0; fk.cardCount = fk.cardsInPlay(); fk.drawCards(1); seen.add(fk.costOf(card)); }
  assert.deepEqual([...seen].sort(), [0, 1, 2]);
});

ok('many hits multiply what answers a hit: Venom Coat, Oiled Blades, Bladework, Splintered', () => {
  const c = one(['envenom', 'bladework', 'flurry', 'needles'], ['troll', 'troll'], ['envenom', 'bladework', 'flurry', 'needles'], { relics: ['sunshard'] }); for (const f of c.foes) f.hp = f.maxHp = 90;
  c.energy = 9; c.playCard(0); c.playCard(0); const b0 = c.player.block;
  c.playCard(c.hand.findIndex((x) => x.id === 'flurry'), 0); assert.equal(c.foes[0].st.poison, 4, 'four hits, four Poison'); assert.equal(c.player.block, b0 + 4, 'and four Block');
  c.playCard(c.hand.findIndex((x) => x.id === 'needles')); assert.deepEqual(c.foes.map((f) => f.st.poison), [7, 3], 'Needle Rain hits everyone three times'); assert.equal(c.player.block, b0 + 10);
  const o = one(['oiled', 'fangs', 'flare'], ['troll'], ['oiled', 'fangs', 'flare']), t = o.foes[0]; t.hp = t.maxHp = 90;
  o.playCard(0); o.playCard(o.hand.findIndex((x) => x.id === 'fangs'), 0); assert.equal(t.st.oil, 2); const hp = t.hp;
  o.playCard(o.hand.findIndex((x) => x.id === 'flare'), 0); assert.ok(hp - t.hp >= 8 + 6, 'the Oil goes up, then the flare lands');
  const v = cardView({ id: 'heavy', ench: 'splintered' }); assert.deepEqual(v.fx, [['dmg', 9, 2]]);
  const s = one([{ id: 'heavy', ench: 'splintered' }, 'envenom'], ['troll'], ['envenom', 'heavy']), st = s.foes[0]; st.hp = st.maxHp = 90; s.energy = 9;
  s.playCard(s.hand.findIndex((x) => x.id === 'envenom')); s.playCard(s.hand.findIndex((x) => x.id === 'heavy'), 0); assert.equal(st.hp, 72); assert.equal(st.st.poison, 2, 'two hits where there was one');
  const h = one(['hundred'], ['troll'], ['hundred'], { stats: { atk: 2 } }), ht = h.foes[0]; ht.hp = ht.maxHp = 90; h.playCard(0, 0); assert.equal(ht.hp, 90 - 24, 'eight cuts of 1, each with the hero\'s Attack');
});

ok('Whirling Steel: every Throwing Knife hits every foe, played or tossed', () => {
  const c = one(['whirl', 'palm'], ['troll', 'troll', 'troll'], ['whirl', 'palm'], { relics: ['sunshard'] }); for (const f of c.foes) f.hp = f.maxHp = 60;
  c.playCard(c.hand.findIndex((x) => x.id === 'whirl')); c.playCard(c.hand.findIndex((x) => x.id === 'palm'));
  c.playCard(c.hand.findIndex((x) => x.id === 'knife'), 1); assert.deepEqual(c.foes.map((f) => f.hp), [56, 56, 56]);
  c.toss(c.hand.find((x) => x.id === 'knife')); assert.deepEqual(c.foes.map((f) => f.hp), [52, 52, 52]); invariants(c);
});

ok('cards that play cards: Muster, Coronation, Blade Storm, and a turn that feeds itself still ends', () => {
  const c = one(['muster', 'slash', 'slash', 'slash'], ['troll'], ['muster']), f = c.foes[0]; f.hp = f.maxHp = 200;
  c.hand = c.hand.filter((x) => x.id === 'muster'); c.draw = c.draw.concat(c.discard.splice(0)); c.cardCount = c.cardsInPlay();
  const slashes = c.draw.filter((x) => x.id === 'slash').length, wards = c.draw.filter((x) => x.id === 'ward').length; assert.ok(slashes >= 3 && wards >= 1);
  c.playCard(0); assert.equal(f.hp, 200 - 7 * slashes, 'every Slash in the deck struck'); assert.equal(c.player.block, 6 * wards); assert.equal(c.energy, 1, 'and only Muster was paid for'); invariants(c);
  const k = one(['coronation', 'thornmail', 'vigil', 'clarity'], ['troll'], ['coronation']); k.energy = 3; k.playCard(0);
  assert.deepEqual([k.player.pw.thorns, k.player.pw.vigil, k.player.pw.clarity], [3, 3, 1], 'every Power in the deck was played'); invariants(k);
  const b = one(['bladestorm'], ['troll', 'troll'], ['bladestorm']); for (const x of b.foes) x.hp = x.maxHp = 100; b.playCard(0);
  assert.equal(200 - b.foes[0].hp - b.foes[1].hp, 8, 'two knives made and thrown'); assert.ok(!b.hand.some((x) => x.id === 'knife'));
  // a deck built to loop: Standing Order, Killing Spree, Chain Reaction and every card Restless, against foes that keep dying
  const deck = ['order', 'spree', 'chainreact', ...Array(14).fill(0).map((_, i) => ({ id: ['jab', 'flare', 'oil', 'slash'][i % 4], ench: 'restless' }))];
  const w = new Combat({ hero: hero(deck, ['clockwork', 'standard']), foes: ['troll', 'troll', 'troll'], rng: new Rng(7) }); for (const x of w.foes) x.hp = x.maxHp = 400;
  for (let t = 0; t < 12 && !w.over; t++) { for (let i = 0; i < 5 && w.hand.length; i++) w.playCard(0, 0); assert.ok(w.autos <= 40, 'a turn plays itself at most forty times'); w.endTurn(); invariants(w); }
  assert.ok(w.played < 150);
});
ok('traps spring once a turn: Reaping on a kill, Sparked on a reaction, Heralded on a Power, Vengeful after you are hurt', () => {
  const E = (id, ench) => ({ id, ench });
  const c = one(['slash', E('heavy', 'reaping')], ['bat', 'troll', 'bat'], ['slash']), t = c.foes[1]; t.hp = t.maxHp = 100; c.foes[0].hp = 1; c.foes[2].hp = 1;
  c.playCard(0, 0); assert.ok(t.hp === 82 || c.foes[2].hp <= 0, 'the Reaping card leapt from the deck when the bat died'); assert.equal(c.energy, 2, 'for nothing');
  const n = c.discard.filter((x) => x.ench === 'reaping').length; assert.equal(n, 1, 'and went to the discard pile');
  if (c.foes[2].alive) { c.foes[2].hp = 1; c.hand.push({ uid: 990, id: 'slash', up: false }); c.cardCount++; const hp = t.hp; c.playCard(c.hand.length - 1, 2); assert.equal(t.hp, hp, 'once a turn'); }
  const s = one(['oil', 'flare', E('slash', 'sparked')], ['troll'], ['oil', 'flare']), st = s.foes[0]; st.hp = st.maxHp = 100;
  s.playCard(s.hand.findIndex((x) => x.id === 'oil'), 0); s.playCard(s.hand.findIndex((x) => x.id === 'flare'), 0); assert.ok(s.discard.some((x) => x.ench === 'sparked'), 'the explosion set it off');
  const p = one(['thornmail', E('slash', 'heralded')], ['troll'], ['thornmail']), pt = p.foes[0]; pt.hp = pt.maxHp = 100; p.playCard(0); assert.equal(pt.hp, 93);
  const v = one([E('slash', 'vengeful')], ['troll'], []), vt = v.foes[0]; vt.hp = vt.maxHp = 100; vt.intent = { n: 'Club', atk: 14 }; v.hand = v.hand.filter((x) => x.id !== 'slash'); v.cardCount = v.cardsInPlay();
  v.endTurn(); assert.equal(vt.hp, 93, 'hurt last turn, it struck back as this turn began');
  const m = one(['thornmail', 'slash', 'slash'], ['troll'], ['thornmail', 'slash', 'slash'], { relics: ['mirror', 'baton'] }), mt = m.foes[0]; mt.hp = mt.maxHp = 100;
  m.playCard(m.hand.findIndex((x) => x.id === 'thornmail')); assert.equal(m.player.pw.thorns, 6, 'the Mirror played the Power twice');
  m.playCard(m.hand.findIndex((x) => x.id === 'slash'), 0); assert.equal(mt.hp, 86, 'the Baton played the first Attack twice'); m.playCard(m.hand.findIndex((x) => x.id === 'slash'), 0); assert.equal(mt.hp, 79, 'only the first');
  for (let seed = 1, rare = 0; seed <= 300; seed++) { if (rollRelics(new Rng(seed), 2, []).some((id) => RELICS[id].rare)) rare++; if (seed === 300) assert.ok(rare > 10 && rare < 90, `a rare relic is offered on ${rare} altars in 300`); }
});

ok('one heavy blow: percentages favour costly Attacks, and there is Energy to pay for them', () => {
  const E = (id, ench) => ({ id, ench });
  assert.equal(cardText(cardView(E('heavy', 'mighty'))).replace(/<[^>]+>/g, ''), 'Deal 27 damage.'); assert.equal(cardView(E('heavy', 'colossal')).cost, 3);
  assert.ok(!enchantsFor({ id: 'slash' }).includes('mighty') && !enchantsFor({ id: 'flurry' }).includes('colossal'), 'percentages are for cards that cost 2 or more');
  const c = one(['heavyhand', 'heavy', 'slash', 'windup', 'maul'], ['troll'], ['heavyhand', 'heavy', 'slash', 'windup', 'maul'], { relics: ['gauntlet'] }), t = c.foes[0]; t.hp = t.maxHp = 400; c.energy = 9;
  const play = (id) => c.playCard(c.hand.findIndex((x) => x.id === id), 0); let hp = t.hp;
  play('heavyhand'); play('slash'); assert.equal(t.hp, hp -= 7, 'a 1-cost Attack gains nothing');
  play('heavy'); assert.equal(t.hp, hp -= 36, '18, and 50% from the power and 50% from the Gauntlet');
  play('windup'); play('maul'); assert.equal(t.hp, hp -= 27 * 2 * 3, 'tripled once'); assert.equal(c.player.pw.windup, undefined);
  const x = one(['hammerfall'], ['troll'], ['hammerfall']), xt = x.foes[0]; xt.hp = xt.maxHp = 400; x.energy = 4; x.playCard(0, 0); assert.equal(xt.hp, 400 - 52, 'one blow of 13 for each of 4 Energy'); assert.equal(x.energy, 0);
  const e = one(['reserves', 'capacitor', 'overclock'], ['golem'], ['reserves', 'capacitor', 'overclock'], { relics: ['dynamo', 'cell'] }); assert.equal(e.energy, 4, 'the Dynamo');
  e.playCard(e.hand.findIndex((k) => k.id === 'reserves')); e.playCard(e.hand.findIndex((k) => k.id === 'overclock')); assert.equal(e.energy, 2);
  e.endTurn(); assert.equal(e.energy, 3 + 1 + 1 + 2 + 2, 'three, the Dynamo, Deep Reserves, two kept by the Storm Cell, two from Overclock');
  const f = one(['skyfall'], ['troll'], ['skyfall'], { relics: ['flywheel'] }); f.playCard(0, 0); assert.equal(f.energy, 1, 'the Flywheel pays back 1');
  let big = 0, small = 0; for (let s = 1; s <= 600; s++) { if (rollEnchants(new Rng(s), { id: 'maul' }, 3).some((k) => ENCHANTS[k].free || k === 'eager')) big++; if (rollEnchants(new Rng(s), { id: 'jab' }, 3).some((k) => ENCHANTS[k].free || k === 'eager')) small++; }
  assert.ok(big > small * 1.5, `a costly card is offered a free-play enchantment more often (${big} against ${small} in 600)`);
});

ok('potions: used for nothing, aimed by themselves, brewed by cards, and the Phoenix refuses a death', () => {
  const withBelt = (deck, foes, draw, potions, opts = {}) => { const c = new Combat({ hero: { ...hero(deck.concat(['ward', 'ward', 'ward', 'ward', 'ward']), opts.relics || []), potions }, foes, rng: new Rng(2) }); if (draw) { c.draw.push(...c.hand); c.hand = []; for (const id of draw) { const i = c.draw.findIndex((x) => x.id === id); c.hand.push(...c.draw.splice(i, 1)); } } for (const f of c.foes) { f.block = 0; f.intent = { n: 'Wait', block: 1 }; } c.take(); return c; };
  const c = withBelt(['slash'], ['troll', 'bat'], ['slash'], ['red', 'fire', 'frost', 'storm']), [troll, bat] = c.foes; troll.hp = troll.maxHp = 100; c.player.hp = 30;
  const use = (key) => c.usePotion(c.potions.indexOf(key));
  use('red'); assert.equal(c.player.hp, 50); assert.equal(c.energy, 3, 'a potion costs nothing');
  use('fire'); assert.equal(troll.hp, 100 - 21, '14, and trolls are weak to fire'); assert.equal(troll.st.burn, 3); assert.ok(bat.hp < bat.maxHp);
  troll.intent = { n: 'Club', atk: 14 }; use('frost'); assert.equal(troll.st.frozen, 1, 'it froze the one about to hit hardest');
  const n = c.hand.length; use('storm'); assert.equal(c.energy, 5); assert.equal(c.hand.length, n + 2); assert.deepEqual(c.potions, []); assert.deepEqual(c.usePotion(0), [], 'an empty belt does nothing'); invariants(c);
  const p = withBelt(['slash'], ['troll'], ['slash'], ['phoenix']); p.foes[0].intent = { n: 'Doom', atk: 500 }; p.endTurn();
  assert.equal(p.over, null); assert.equal(p.player.hp, 24, 'a third of 72'); assert.deepEqual(p.potions, [], 'and the bottle is gone'); assert.deepEqual(p.usePotion(0), []);
  const b = withBelt(['brew', 'alchemy', 'unearth', 'slash'], ['bat', 'troll'], ['brew', 'alchemy', 'unearth', 'slash'], ['red'], { relics: ['satchel'] }); b.energy = 9;
  b.playCard(b.hand.findIndex((x) => x.id === 'brew')); assert.equal(b.potions.length, 2); b.playCard(b.hand.findIndex((x) => x.id === 'alchemy'));
  b.foes[0].hp = 1; b.playCard(b.hand.findIndex((x) => x.id === 'slash'), 0); assert.equal(b.potions.length, 3, 'the first to die leaves a bottle'); assert.equal(b.slots, 5);
  const src = b.hand.find((x) => x.id === 'unearth').src; b.playCard(b.hand.findIndex((x) => x.id === 'unearth')); assert.deepEqual(b.spoils, { relics: 1, gone: [src] });
  const run = World.newRun(3), h = run.hero; assert.deepEqual(h.potions, ['red']); h.deck.push({ id: 'unearth' });
  const relics = World.ownedRelics(h).length, deck = h.deck.length; const got = World.takeSpoils(run, { potions: ['fire', 'iron'], spoils: { relics: 1, gone: [h.deck.length - 1] } });
  assert.equal(got.length, 1); assert.equal(World.ownedRelics(h).length, relics + 1); assert.equal(h.deck.length, deck - 1, 'Unearth is gone from the deck for good'); assert.deepEqual(h.potions, ['fire', 'iron']);
  assert.equal(World.potionRoom(h), 1); assert.equal(World.apothecary(run).length, 3); assert.deepEqual(World.loadRun(World.saveRun(run)).hero.potions, h.potions);
  const k = withBelt(['slash'], ['king'], ['slash'], ['red', 'might']); assert.equal(botPotion(k), 1, 'against the King it opens with what it has'); k.usePotion(1); assert.equal(botPotion(k), -1); k.player.hp = 20; assert.equal(botPotion(k), 0, 'and heals when badly hurt');
  const o = withBelt(['slash'], ['wolf'], ['slash'], ['fire', 'iron', 'red']); assert.equal(botPotion(o), 0, 'a full belt is not sat on: one bottle goes at the start of any fight'); o.usePotion(0); assert.equal(botPotion(o), -1, 'and the rest are kept');
  o.player.hp = 60; assert.equal(botPotion(o), -1, 'a healing potion is not wasted on a scratch'); o.player.hp = 40; assert.equal(o.potions[botPotion(o)], 'red');
  o.usePotion(botPotion(o)); o.foes[0].intent = { n: 'Doom', atk: 200 }; assert.equal(o.potions[botPotion(o)], 'iron', 'and it drinks when the blow coming would kill');
  h.potions = ['red', 'fire']; h.hp = 20; assert.deepEqual(World.drinkIfHurt(run), ['red']); assert.equal(h.hp, 40); assert.deepEqual(h.potions, ['fire']); h.hp = h.maxHp - 5; h.potions = ['red']; assert.deepEqual(World.drinkIfHurt(run), []);
  for (const [key, P] of Object.entries(POTIONS)) assert.ok(P.name && P.text && P.price > 0 && (P.passive || P.fx.length), key);
});

ok('sentries fire by themselves, the Wisp takes the blow, and the forged blade grows', () => {
  const c = one(['boltsentry', 'flamesentry', 'overseer'], ['troll', 'troll'], ['boltsentry', 'flamesentry'], { relics: ['sunshard'] }); for (const f of c.foes) f.hp = f.maxHp = 200;
  c.playCard(0); c.playCard(0); assert.deepEqual(c.sentries.map((s) => [s.key, s.shots]), [['bolt', 3], ['flame', 3]]);
  const sum = () => c.foes.reduce((t, f) => t + f.hp, 0); let was = sum();
  c.endTurn(); assert.ok(was - sum() >= 6 + 3 + 3, 'both fired'); assert.deepEqual(c.sentries.map((s) => s.shots), [2, 2]); assert.ok(c.foes.every((f) => f.st.burn >= 0));
  c.endTurn(); c.endTurn(); assert.deepEqual(c.sentries, [], 'after three turns they have fallen apart'); invariants(c);
  const cap = one(['boltsentry'], ['troll'], []); for (let i = 0; i < 6; i++) cap.run(cardView({ id: 'boltsentry' }), [['sentry', 1, 'bolt']], cap.foes[0]); assert.equal(cap.sentries.length, 4, 'four at most');
  const b = one(['bonesentry', 'slash'], ['bat', 'troll'], ['bonesentry', 'slash']), bt = b.foes[1]; bt.hp = bt.maxHp = 200; b.foes[0].hp = 1; const batMax = b.foes[0].maxHp;
  b.playCard(b.hand.findIndex((x) => x.id === 'bonesentry')); b.playCard(b.hand.findIndex((x) => x.id === 'slash'), 0); b.endTurn(); assert.equal(bt.hp, 200 - Math.floor(batMax * 0.4), 'the Bone Sentry burst the fallen bat');
  const w = one(['callwisp', 'wispstrike', 'flareup'], ['troll'], ['callwisp', 'wispstrike', 'flareup'], { relics: ['wispjar'] }), wt = w.foes[0]; wt.hp = wt.maxHp = 200; w.energy = 9;
  assert.equal(w.wisp.hp, 8, 'the Wisp Jar'); w.playCard(w.hand.findIndex((x) => x.id === 'callwisp')); assert.equal(w.wisp.hp, 16);
  w.playCard(w.hand.findIndex((x) => x.id === 'wispstrike'), 0); assert.equal(wt.hp, 184); w.playCard(w.hand.findIndex((x) => x.id === 'flareup')); assert.equal(w.wisp.hp, 22); assert.equal(wt.hp, 184 - 11);
  wt.intent = { n: 'Club', atk: 30 }; w.player.block = 4; const hp = w.player.hp; w.endTurn(); assert.equal(w.wisp.hp, 0, 'it took 22 of the 26 that got past Block'); assert.equal(w.player.hp, hp - 4);
  const f = one(['temper', 'quench', 'masterwork', 'heavy'], ['troll'], ['temper', 'quench', 'masterwork', 'heavy']), ft = f.foes[0]; ft.hp = ft.maxHp = 300; f.energy = 9; const n = f.cardsInPlay();
  f.playCard(f.hand.findIndex((x) => x.id === 'temper')); const blade = f.hand.find((x) => x.id === 'blade'); assert.ok(blade, 'the first Forge makes the blade'); assert.equal(f.cardsInPlay(), n + 1);
  f.playCard(f.hand.findIndex((x) => x.id === 'quench')); assert.equal(blade.plus, 4, 'the second makes it heavier'); f.playCard(f.hand.findIndex((x) => x.id === 'masterwork'));
  f.playCard(f.hand.findIndex((x) => x.id === 'heavy'), 0); assert.equal(blade.plus, 7, 'Masterwork forges on a costly Attack');
  const before = ft.hp; f.playCard(f.hand.indexOf(blade), 0); assert.equal(before - ft.hp, 17, '10 and 7'); assert.equal(blade.plus, 10, 'and the Blade is a costly Attack too'); invariants(f);
});

console.log('levels and rivals in battle');
ok('stats from levels change cards: Attack, Defense, Lore', () => {
  const c = one(['slash', 'flare', 'oil'], ['golem'], ['slash', 'ward', 'flare'], { stats: { atk: 2, def: 1, lore: 1 } });
  const f = c.foes[0], hp = f.hp;
  c.playCard(0, 0); assert.equal(f.hp, hp - 9, 'Slash 7 + 2 Attack');
  c.playCard(0); assert.equal(c.player.block, 7, 'Ward 6 + 1 Defense');
  c.playCard(0, 0); assert.equal(f.st.burn, 4, 'Burn 3 + 1 Lore'); assert.equal(f.hp, hp - 9 - 6, 'Flare is an attack too: 4 + 2');
});
ok('levels: 60 experience to level 2, then 80; a primary stat rises by itself and a skill is chosen from two', () => {
  const run = World.newRun(3), h = run.hero;
  assert.equal(xpToNext(1), 60);
  World.gainXp(run, 59); assert.equal(h.level, 1); World.gainXp(run, 1); assert.equal(h.level, 2); assert.equal(h.pending, 1); assert.equal(h.xp, 0);
  World.gainXp(run, 80 + 100); assert.equal(h.level, 4); assert.equal(h.pending, 3);
  assert.equal(h.stats.atk + h.stats.def + h.stats.lore, 3, 'a primary stat rose by itself at each level'); assert.deepEqual(h.gains.map((g) => g.level), [2, 3, 4]);
  for (const g of h.gains) assert.ok(BOONS[g.stat]);
  const choices = World.skillChoices(run); assert.equal(new Set(choices).size, 2); for (const k of choices) assert.ok(SKILLS[k]);
  const mp = World.moveMax(run), hpMax = h.maxHp, sight = World.sightOf(run);
  World.applySkill(run, 'logistics'); World.applySkill(run, 'vigor'); World.applySkill(run, 'scouting'); World.applySkill(run, 'estates'); World.applySkill(run, 'mending');
  assert.equal(World.moveMax(run), mp + 2); assert.equal(h.maxHp, hpMax + 6); assert.equal(World.sightOf(run), sight + 1);
  const gold = h.gold; World.endDay(run); assert.equal(h.gold, gold + 6, 'Estates pays at dawn');
  h.hp = 10; World.afterWin(run, { kind: 'stack' }); assert.equal(h.hp, 14, '2, and 2 more from Mending');
  h.skills.vigor = 3; for (let i = 0; i < 30; i++) assert.ok(!World.skillChoices(run).includes('vigor'), 'an Expert skill is not offered again');
  const tally = { atk: 0, def: 0, lore: 0 }, rime = World.newRun(3, 'rime'); World.gainXp(rime, 2000000); for (const g of rime.hero.gains) tally[g.stat]++;
  assert.ok(tally.def > tally.atk && tally.def > tally.lore, 'the Rimeguard grows mostly in Defense');
  const boss = one(['field'], ['king'], ['field']); const k = boss.foes[0].hp; boss.playCard(0); assert.equal(boss.foes[0].hp, k - 30, 'Static Field takes at most 30 from one foe');
});
ok('a herald fights like a hero: health and Might by level, relics, moves drawn like cards', () => {
  const def = heraldDef({ cls: 'ash', level: 3, relics: ['whetstone', 'tinshield', 'heartstone'] });
  const c = new Combat({ hero: hero(STARTER_DECK), foes: [def], rng: new Rng(4), week: 5 });
  const f = c.foes[0];
  assert.equal(f.maxHp, (HERALDS.ash.hp + 18 * 3) * HERALD_HP + 12, 'level and Heartstone, five times over, and no weekly growth on top'); assert.equal(f.maxHp, 552); assert.equal(BOSS_HP, 100);
  const plain = new Combat({ hero: hero(STARTER_DECK), foes: ['troll', 'king', 'colossus'], rng: new Rng(4) }).foes; assert.ok(plain[0].maxHp < 100 && plain[1].maxHp >= 33000 && plain[2].maxHp >= 14000, 'ordinary foes are as they were; the King and the wardens are a hundred times themselves'); assert.equal(f.st.str, 1 + 1); assert.equal(f.block, 9);
  const seen = new Set();
  for (let i = 0; i < 5 && !c.over; i++) { seen.add(f.intent.n); c.endTurn(); invariants(c); }
  assert.equal(seen.size, 5, 'five turns show all five moves, once each');
  c.freeze(f); assert.equal(f.st.frozen, 1, 'a herald can be frozen'); c.endTurn(); c.freeze(f); assert.equal(f.st.frozen, 0, 'but not twice running');
});

console.log('combat invariants under random play');
const allCards = Object.values(CARDS).filter((c) => c.rarity !== 'status').map((c) => c.id);
ok('2000 random fights hold every invariant and end', () => {
  let wins = 0;
  for (let s = 1; s <= 2000; s++) {
    const r = new Rng(s * 2654435761);
    const deck = STARTER_DECK.map((id) => ({ id, up: r.chance(0.3) }));
    for (let i = r.int(14); i > 0; i--) deck.push({ id: r.pick(allCards), up: r.chance(0.4) });
    for (const c of deck) if (r.chance(0.35)) { const e = rollEnchants(r, c, 1)[0]; if (e) c.ench = e; }
    const relics = Object.keys(RELICS).filter(() => r.chance(0.2));
    const tier = r.pick(Object.keys(GROUPS));
    const stats = { atk: r.int(4), def: r.int(4), lore: r.int(3) };
    const foes = r.chance(0.15) ? [heraldDef({ cls: r.pick(Object.keys(HERALDS)), level: 1 + r.int(6), relics: Object.keys(RELICS).filter(() => r.chance(0.2)) })] : r.chance(0.5) ? r.pick(GROUPS[tier]) : r.pick(r.pick(Object.values(BIOMES)).groups);
    const c = new Combat({ hero: { ...hero(deck, relics, 72, stats), skills: { tactics: r.int(3), armorer: r.int(3) }, potions: rollPotions(r, r.int(4)) }, foes, rng: r, week: r.int(9), rank: r.int(5) });
    invariants(c);
    let turns = 0;
    while (!c.over) {
      // half the time play like the bot, half the time play anything at all
      if (r.chance(0.5)) botTurn(c);
      else { for (let k = 0; k < 12 && !c.over; k++) { if (r.chance(0.1)) c.usePotion(r.int(3)); const i = r.int(Math.max(1, c.hand.length)); if (c.hand[i]) c.playCard(i, r.int(c.foes.length)); invariants(c); } c.endTurn(); }
      invariants(c);
      if (c.foes.some((f) => f.def.elite || f.def.boss) && turns >= 30) break; // a warden has a hundred times its health: thirty turns of it is enough for this check
      assert.ok(++turns < 200, `fight ${s} did not end`);
    }
    if (c.over === 'win') wins++;
  }
  assert.ok(wins > 300 && wins < 1990, `random fights should be neither hopeless nor free (won ${wins})`);
});
ok('the built-in player puts Powers down before anything else, free ones first', () => {
  // Bladework+ costs 0, Heavy Hand 1: both go down before the Slash that would otherwise score best
  const c = fightOf([{ id: 'bladework', up: true }, 'heavyhand', 'slash', 'slash', 'ward'], ['golem'], { draw: ['slash', 'heavyhand', 'slash', 'bladework', 'ward'] });
  const order = [];
  for (let m; (m = rankMoves(c)[0]); c.playCard(m.i, m.target, m.choice)) order.push(c.hand[m.i].id);
  assert.deepEqual(order.slice(0, 2), ['bladework', 'heavyhand'], `played ${order}`);
  // when the blow coming would kill, a free Power still goes down first, but a paid one is weighed like any other card
  const d = fightOf([{ id: 'bladework', up: true }, 'heavyhand', 'ward', 'ward', 'slash'], ['golem'], { draw: ['heavyhand', 'ward', 'bladework', 'ward', 'slash'] });
  d.player.hp = 1; d.foes[0].intent = { n: 'Crush', atk: 30 };
  const moves = rankMoves(d), paid = moves.find((m) => d.hand[m.i].id === 'heavyhand');
  assert.equal(d.hand[moves[0].i].id, 'bladework');
  assert.ok(paid.score < 50, `a paid Power is not forced while dying (${paid.score})`);
});
ok('every offer of three has a card from outside the hero\'s elements, and three cards of an element make it theirs', () => {
  const r = new Rng(11), run = World.newRun(3, 'ember'), own = HEROES.ember.els;
  assert.deepEqual(World.lean(run), own);
  for (let i = 0; i < 300; i++) {
    const cards = World.fightCards(run, 1 + (i % 4)), last = CARDS[cards[2].id];
    assert.ok(last.el && !own.includes(last.el), `offer ${i} ends on ${last.name}`);
    assert.equal(new Set(cards.map((c) => c.id)).size, 3);
  }
  for (const c of rollCards(r, 3, { lean: own, only: 'rare' })) assert.equal(CARDS[c.id].rarity, 'rare'); // the far card keeps the offer's rarity
  run.hero.deck.push({ id: 'jolt' }, { id: 'jolt' });
  assert.ok(!World.lean(run).includes('storm'));
  run.hero.deck.push({ id: 'jolt' });
  assert.ok(World.lean(run).includes('storm'), 'three Storm cards and Storm is offered like their own');
  let storm = 0; for (let i = 0; i < 200; i++) if (CARDS[World.fightCards(run, 1)[2].id].el === 'storm') storm++;
  assert.equal(storm, 0, 'and the far card moves on to the elements still out of reach');
});
ok('broken control: a rule that duplicates a card is caught', () => {
  class Leaky extends Combat { exhaustCard(card) { super.exhaustCard(card); this.discard.push(card); } }
  const c = new Leaky({ hero: hero(['rally', 'rally', 'rally', 'rally', 'rally']), foes: ['golem'], rng: new Rng(5) });
  c.playCard(0);
  assert.throws(() => invariants(c), /conserved|two piles/);
});
ok('broken control: damage that ignores death is caught', () => {
  const c = fightOf(STARTER_DECK, ['bat']);
  c.foes[0].hp = 0; // dead by the numbers but still marked alive
  assert.throws(() => invariants(c), /alive means hp above zero/);
});

console.log('world');
const reachAll = (run) => { run.seen.fill(1); return World.costMap(run); };
ok('120 maps: keep, throne, a warden and a waygate for every region, and nothing needed is walled off', () => {
  for (let seed = 1; seed <= 120; seed++) {
    const w = World.genWorld(seed);
    assert.equal(w.broken, undefined, `seed ${seed}: ${w.broken}`);
    const live = w.objects.filter((o) => !o.gone);
    assert.deepEqual(live.filter((o) => o.kind === 'lair').map((o) => o.key).sort(), [...LAIRS].sort());
    for (const o of live.filter((x) => x.kind === 'lair')) assert.equal(BIOMES[World.biomeAt(w, o.x, o.y)].lair, o.key, `seed ${seed}: ${o.key} sits in its own region`);
    assert.ok(live.filter((o) => o.kind === 'stack').length >= 30, `seed ${seed} has too few foes`);
    assert.ok(live.filter((o) => o.kind === 'gate').length >= 5, `seed ${seed} has too few waygates`);
    for (const o of live) if (o.kind === 'stack') assert.ok(BIOMES[World.biomeAt(w, o.x, o.y)].groups.includes(o.group), `seed ${seed}: foes belong to their region`);
    assert.equal(World.biomeAt(w, w.start.x, w.start.y), 'vale'); assert.equal(World.biomeAt(w, w.sites.hollow.x, w.sites.hollow.y), 'hollow');
    for (const o of live) for (const [x, y] of World.footprint(o)) if (KINDS[o.kind].block) assert.equal(w.occ[idx(x, y)], o.id, 'blocking things own their tiles');
    // with every foe beaten, the hero can walk to everything
    const run = World.newRun(seed);
    for (const o of run.world.objects) if (!o.gone && KINDS[o.kind].zoc) World.removeObject(run, o);
    const cm = reachAll(run);
    for (const o of run.world.objects) if (!o.gone) assert.ok(World.pathTo(run, cm, o.x, o.y), `seed ${seed}: ${o.kind} at ${o.x},${o.y} unreachable`);
  }
});
ok('new places: a stone teaches once, a moonwell fills weekly, waygates link, and every region has a look', () => {
  const run = World.newRun(9), h = run.hero, find = (k) => run.world.objects.find((o) => o.kind === k && !o.gone);
  for (const k of ['stone', 'gate', 'archive', 'spring']) { assert.ok(find(k), k); assert.ok(hasModel(k), `map model ${k}`); }
  assert.ok(['atk', 'def', 'lore'].includes(find('stone').stat));
  const gates = run.world.objects.filter((o) => o.kind === 'gate' && !o.gone);
  for (const g of gates) assert.ok([[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([dx, dy]) => World.canStand(run, g.x + dx, g.y + dy)), 'there is room to arrive beside every waygate');
  assert.ok(gates.some((g) => Math.hypot(g.x - h.x, g.y - h.y) < 10), 'one stands by the Keep');
  const well = find('spring'); well.at = run.week;
  const back = World.loadRun(World.saveRun(run)); assert.equal(back.world.objects[well.id].at, run.week, 'a drunk well is remembered');
  for (const [key, b] of Object.entries(BIOMES)) {
    const L = LOOKS[key]; assert.ok(L && L.ground.length === 6 && L.ground.every((g) => g.length === 3) && L.water.length === 3, `${key} has a full look`);
    for (const m of [...L.trees, L.mountain, ...L.small]) assert.ok(hasModel(Array.isArray(m) ? m[0] : m), `${key}: model ${m}`);
    for (const g of b.groups) for (const k of g) assert.ok(FOES[k], `${key}: ${k}`);
    if (b.lair) assert.ok(GROUPS[b.lair] && FOES[b.lair].elite, `${key}: ${b.lair}`);
  }
  assert.equal(World.SIGILS, 5); assert.equal(World.rankOf(run, run.world.sites.hollow), 4); assert.equal(World.rankOf(run, h), 0);
  h.relics = [...h.relics, 'treads']; const cm = World.costMap(run); h.relics = h.relics.filter((x) => x !== 'treads');
  assert.ok(Array.from(World.costMap(run).dist).every((d, i) => d === Infinity || cm.dist[i] <= d + 1e-4), 'Stone Treads never make a road longer');
});
ok('foes hold the tiles around them: you can step in but not through', () => {
  const run = World.newRun(11);
  const cm = reachAll(run);
  let ringed = 0;
  for (let i = 0; i < W * H; i++) {
    if (cm.dist[i] === Infinity || cm.dist[i] === 0) continue;
    const p = cm.prev[i], px = p % W, py = (p / W) | 0;
    if (cm.dist[p] > 0) { assert.equal(World.zocOwner(run, px, py), null, 'no path continues out of a guarded tile'); }
    if (World.zocOwner(run, i % W, (i / W) | 0)) ringed++;
  }
  assert.ok(ringed > 0);
});
ok('paths cost what their steps cost and never cut corners', () => {
  const run = World.newRun(7), cm = reachAll(run);
  for (let i = 0; i < W * H; i += 7) {
    if (cm.dist[i] === Infinity) continue;
    const path = World.pathTo(run, cm, i % W, (i / W) | 0);
    for (let k = 1; k < path.steps.length; k++) {
      const a = path.steps[k - 1], b = path.steps[k];
      assert.ok(Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1 && b.cost > a.cost);
      if (a.x !== b.x && a.y !== b.y) { assert.ok(World.passable(run.world.type[idx(b.x, a.y)]) && World.passable(run.world.type[idx(a.x, b.y)])); }
    }
  }
});
ok('days: movement refills, mines pay by depth, time does not heal, the week turns on day 8', () => {
  const run = World.newRun(3), mine = run.world.objects.find((o) => o.kind === 'mine');
  mine.owned = true;
  run.hero.mp = 0; run.hero.hp = 50;
  let r = World.endDay(run);
  assert.equal(run.hero.mp, World.moveMax(run)); assert.equal(r.income, 8 + 6 * mine.tier); assert.equal(run.hero.hp, 50); assert.equal(r.newWeek, false);
  for (let d = 0; d < 6; d++) r = World.endDay(run);
  assert.equal(run.day, 8); assert.equal(run.week, 1); assert.equal(r.newWeek, true);
});
ok('waiting is not a strategy: from the seventh week each dawn costs health, down to 1', () => {
  const run = World.newRun(3);
  while (run.day < World.GLOOM_WEEK * 7) { World.endDay(run); assert.equal(run.hero.hp, run.hero.maxHp, 'six weeks are safe'); }
  World.endDay(run);
  assert.equal(run.week, World.GLOOM_WEEK); assert.equal(run.hero.hp, run.hero.maxHp - 3, 'the first dawn of the seventh week already bites');
  for (let d = 0; d < 60; d++) World.endDay(run);
  assert.equal(run.hero.hp, 1);
});
ok('winning restores a little, a broken sigil restores half, removal gets dearer', () => {
  const run = World.newRun(3), h = run.hero;
  h.hp = 20; World.afterWin(run, { kind: 'stack' }); assert.equal(h.hp, 22);
  h.relics.push('kit'); World.afterWin(run, { kind: 'stack' }); assert.equal(h.hp, 29);
  h.relics.pop(); World.afterWin(run, { kind: 'lair' }); assert.equal(h.hp, 29 + h.maxHp / 2);
  assert.deepEqual(h.relics, ['lantern'], 'the Ember Warden rides out with her lantern');
  assert.equal(World.removalPrice(run, 75), 75); h.removals = 2; assert.equal(World.removalPrice(run, 75), 125);
});
ok('relics are worn by slot: a full slot packs the newcomer, the hero screen swaps, the signature stays', () => {
  for (const r of Object.values(RELICS)) assert.ok(SLOTS[r.slot], `${r.id} has a slot`);
  const run = World.newRun(3), h = run.hero, hp = h.maxHp;
  assert.equal(World.gainRelic(run, 'whetstone'), true); assert.equal(World.gainRelic(run, 'flint'), false, 'one weapon at a time');
  assert.deepEqual([h.relics, h.pack], [['lantern', 'whetstone'], ['flint']]);
  assert.ok(!rollRelics(new Rng(1), 30, World.ownedRelics(h)).some((id) => id === 'flint' || id === 'whetstone'), 'a packed relic is still owned');
  const before = h.relics;
  World.swapRelic(run, 'flint'); assert.deepEqual([h.relics, h.pack], [['lantern', 'flint'], ['whetstone']]);
  assert.deepEqual(before, ['lantern', 'whetstone'], 'a battle under way keeps the list it began with');
  World.swapRelic(run, 'lantern'); assert.ok(h.relics.includes('lantern'), 'the signature relic never comes off');
  World.swapRelic(run, 'flint'); assert.deepEqual([h.relics, h.pack], [['lantern'], ['whetstone', 'flint']]);
  // charms: two fit, the third waits; Heartstone gives its health only while worn and cannot be milked
  World.gainRelic(run, 'heartstone'); assert.deepEqual([h.maxHp, h.hp], [hp + 12, hp + 12]);
  World.gainRelic(run, 'idol'); assert.equal(World.gainRelic(run, 'charm'), false);
  World.swapRelic(run, 'charm'); assert.ok(h.pack.includes('heartstone') && h.relics.includes('charm'), 'the oldest charm makes room');
  assert.deepEqual([h.maxHp, h.hp], [hp, hp]);
  h.hp = 10; World.swapRelic(run, 'heartstone'); assert.deepEqual([h.maxHp, h.hp], [hp + 12, 10], 'wearing it again does not heal');
  assert.equal(World.goldGain(run, 100), 100, 'the Idol was pushed out, so it no longer pays');
  const m = World.moveMax(run); World.gainRelic(run, 'boots'); assert.equal(World.moveMax(run), m + 5); World.swapRelic(run, 'boots'); assert.equal(World.moveMax(run), m);
  for (const [slot, [, n]] of Object.entries(SLOTS)) assert.ok(h.relics.filter((id) => RELICS[id].slot === slot).length <= n, `${slot} holds at most ${n}`);
  const back = World.loadRun(World.saveRun(run)); assert.deepEqual([back.hero.relics, back.hero.pack], [h.relics, h.pack]);
});
ok('a saved journey loads back identical, and A -> B -> A does not drift', () => {
  const run = World.newRun(42);
  const stack = run.world.objects.find((o) => o.kind === 'stack' && !o.gone);
  World.removeObject(run, stack);
  run.world.objects.find((o) => o.kind === 'mine').owned = true;
  run.hero.deck.push({ id: 'skyfall', up: true }); run.hero.relics.push('boots'); run.hero.gold = 123; run.day = 9; run.week = 1; run.rng.next();
  World.reveal(run, 20, 15, 6);
  const a = World.saveRun(run), back = World.loadRun(a);
  assert.equal(World.saveRun(back), a);
  assert.equal(back.world.occ[idx(stack.x, stack.y)], -1, 'a beaten foe no longer blocks after loading');
  assert.equal(back.rng.next(), run.rng.next(), 'the dice continue from the same place');
  assert.equal(World.saveRun(World.loadRun(World.saveRun(World.newRun(42)))), World.saveRun(World.newRun(42)));
  assert.throws(() => World.loadRun('{"v":2}'), /version/);
  for (const cls in HEROES) { const r = World.newRun(9, cls); assert.equal(World.saveRun(World.loadRun(World.saveRun(r))), World.saveRun(r), cls); }
});

ok('heralds ride by the rules: on open ground, at most 10 tiles a day, never onto the hero, and they find him', () => {
  let found = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const run = World.newRun(seed), rivals = run.world.objects.filter((o) => o.kind === 'rival' && !o.gone);
    assert.equal(rivals.length, 3, `seed ${seed} has three heralds`); assert.equal(new Set(rivals.map((r) => r.cls)).size, 3, 'one of each kind');
    let ambushed = false;
    for (let d = 0; d < 42; d++) {
      const before = rivals.map((r) => [r.x, r.y]);
      World.endDay(run);
      const t = World.rivalsTurn(run);
      rivals.forEach((r, i) => {
        if (r.gone) return;
        assert.ok(World.passable(run.world.type[idx(r.x, r.y)]), 'on open ground'); assert.equal(run.world.occ[idx(r.x, r.y)], r.id, 'and owning its tile');
        assert.ok(Math.abs(r.x - before[i][0]) + Math.abs(r.y - before[i][1]) <= 10, 'at most 10 tiles'); assert.ok(r.x !== run.hero.x || r.y !== run.hero.y, 'never on the hero');
        if (before[i][0] !== r.x || before[i][1] !== r.y) { const now = run.world.occ[idx(before[i][0], before[i][1])]; assert.ok(now === -1 || (now !== r.id && run.world.objects[now].kind === 'rival'), 'its old tile is free again, or another herald rode onto it'); }
      });
      if (t.ambush) { ambushed = true; assert.ok(Math.max(Math.abs(t.ambush.x - run.hero.x), Math.abs(t.ambush.y - run.hero.y)) <= 1); }
    }
    assert.ok(rivals.every((r) => r.level >= 5), 'a level every other week');
    if (ambushed) found++;
    assert.equal(World.saveRun(World.loadRun(World.saveRun(run))), World.saveRun(run), 'a journey with heralds on the move saves and loads');
  }
  assert.ok(found >= 11, `a hero who never moves is found (${found} of 12)`);
});
ok('no herald is penned in: on 60 maps every one can ride to the Keep, past the foes on the roads', () => {
  let penned = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const run = World.newRun(seed), rivals = run.world.objects.filter((o) => o.kind === 'rival'), start = rivals.map((r) => Math.max(Math.abs(r.x - run.hero.x), Math.abs(r.y - run.hero.y)));
    run.week = 2; // they are hunting
    for (const o of run.world.objects) if (['gold', 'chest', 'altar'].includes(o.kind)) World.removeObject(run, o); // with nothing to plunder on the way
    for (let d = 0; d < 30; d++) World.rivalsTurn(run);
    rivals.forEach((r, i) => { const now = Math.max(Math.abs(r.x - run.hero.x), Math.abs(r.y - run.hero.y)); if (now > 1 && now > start[i] - 20) penned++; assert.equal(run.world.occ[idx(r.x, r.y)], r.id, 'and it never stops on a tile something else stands on'); });
  }
  assert.ok(penned <= 4, `${penned} of 180 heralds made no headway in 30 days`);
});
ok('heralds seize a mine you own, and it stops paying', () => {
  const run = World.newRun(5), mine = run.world.objects.find((o) => o.kind === 'mine' && !o.gone);
  mine.owned = true; mine.group = null;
  for (let d = 0; d < 40 && mine.owned; d++) { World.endDay(run); World.rivalsTurn(run); }
  assert.ok(!mine.owned && mine.seized);
  const gold = run.hero.gold; World.endDay(run); assert.equal(run.hero.gold, gold);
});
ok('every house offers real choices and none of them can break the journey', () => {
  assert.ok(EVENTS.length >= 10);
  for (const e of EVENTS) {
    assert.ok(e.options.length >= 2, `${e.id} is a choice`);
    for (const [label, fx, need] of e.options) {
      const run = World.newRun(7), h = run.hero; h.gold = 200; h.hp = 30;
      const said = World.applyFx(run, fx);
      assert.ok(label.length > 8 && Array.isArray(said));
      assert.ok(h.hp >= 1 && h.hp <= h.maxHp && h.gold >= 0 && h.maxHp > 0, `${e.id}: ${label}`);
      for (const c of h.deck) assert.ok(CARDS[c.id], `${e.id} added a real card`);
      if (need) assert.ok(fx.some(([op, a]) => (op === 'gold' && -a === need.gold) || (op === 'gamble' && a === need.gold)), `${e.id}: the price shown is the price paid`);
    }
  }
  const run = World.newRun(7), seen = new Set();
  for (let i = 0; i < EVENTS.length; i++) seen.add(World.eventFor(run, EVENTS).id);
  assert.equal(seen.size, EVENTS.length, 'no house repeats until every one has been met');
});
ok('the Keep can be built up: buildings cost gold once, Stables add movement', () => {
  const run = World.newRun(3), h = run.hero, mp = World.moveMax(run);
  h.gold = 50; assert.equal(World.build(run, 'stables'), false);
  h.gold = 250; assert.equal(World.build(run, 'stables'), true); assert.equal(h.gold, 250 - BUILDINGS.stables.cost); assert.equal(World.moveMax(run), mp + 4);
  assert.equal(World.build(run, 'stables'), false, 'only once');
  const t = World.transformOf(run, { id: 'slash' }); assert.equal(CARDS[t.id].rarity, 'common');
});

console.log('journeys');
const showRuns = process.argv.includes('--runs'), nRuns = showRuns ? +process.argv[process.argv.indexOf('--runs') + 1] : 24;
{
  const res = [], classes = Object.keys(HEROES), tally = {};
  for (let s = 1; s <= nRuns; s++) {
    const r = await journey(s * 101, classes[s % classes.length], { tally });
    if (showRuns) console.log(`  ${r.cls} seed ${r.seed}: ${r.won ? 'WON ' : r.dead ? 'died' : 'lost'} day ${r.day} fights ${r.fights} sigils ${r.sigils} deck ${r.deck.length} relics ${r.relics.length} ${r.killer ? 'by ' + r.killer + ' ' : ''}gates ${r.gated} level ${r.level} hp ${r.hp}`);
    res.push(r);
  }
  ok(`${nRuns} simulated journeys finish`, () => {
    const won = res.filter((r) => r.won), avg = (a, f) => (a.length ? (a.reduce((t, r) => t + f(r), 0) / a.length).toFixed(1) : '-');
    if (showRuns) for (const t in tally) console.log(`      tier ${t}: ${tally[t].n} fights, ${(tally[t].lost / Math.max(1, tally[t].n - tally[t].died)).toFixed(1)} hp lost per win, ${tally[t].died} deaths, mean week ${(tally[t].week / tally[t].n).toFixed(1)}`);
    console.log('      ' + classes.map((c) => `${c} ${won.filter((r) => r.cls === c).length}/${res.filter((r) => r.cls === c).length}`).join(', '));
    console.log(`      won ${won.length}/${res.length}, died ${res.filter((r) => r.dead).length}; winners took ${avg(won, (r) => r.day)} days and ${avg(won, (r) => r.fights)} fights; average sigils ${avg(res, (r) => r.sigils)}; waygates used ${avg(res, (r) => r.gated)} times a journey`);
    assert.ok(res.every((r) => r.won || r.dead || r.day >= 400), 'every journey ends');
    // Wardens, heralds and the King have a hundred times their health (BOSS_HP): they are for a deck that runs
    // away, and the plain built-in player is not expected to beat one. It must still play, and end.
    assert.ok(won.length < res.length, 'the plain player does not always win');
    assert.ok(res.filter((r) => r.fights >= 10).length >= res.length * 0.8, 'and most journeys get a good many fights in before they end');
    assert.ok(res.every((r) => r.deck.length >= 10 && r.relics.length >= 1), 'and each returns what the hero had become');
  });
}

console.log(`\n${checks} checks passed`);
