// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// The battle rules. No DOM, no rendering: state in, events out, so `node test/sim.mjs` can play it.
//
// State variables: player, foes[], draw/hand/discard/exhaust piles, energy, turn, over.
// Atomic actions:  playCard(handIndex, foeIndex) and endTurn(). Both return the events they caused.
// Invariants (checked by test/sim.mjs after every action):
//   cards are conserved across the four piles (plus played powers and junk added by foes),
//   0 <= hp <= maxHp, block >= 0, energy >= 0, and nothing acts after `over` is set.

import { CARDS, FOES, RELICS, POTIONS, POTION_SLOTS, SENTRIES, SENTRY_CAP, rollPotions, cardView } from './data.js';

// What makes foes harder: [health per region rank, Might per region rank, health per week gone by].
// Wardens, heralds and the Gloom King have this many times the health their numbers say (the operator's
// call, 2026-12-05: they are there to be broken by a deck that runs away, not worn down by a plain one).
export const BOSS_HP = 100;
// A herald finds you early, so it gets far less: five times its numbers, about 500 at the level it first shows up.
export const HERALD_HP = 5;
export const HARD = [0.42, 1.5, 0.07];
const newStatus = () => ({ str: 0, weak: 0, vuln: 0, burn: 0, wet: 0, oil: 0, chill: 0, frozen: 0, stun: 0, poison: 0 });
// Powers that leave a mark with every hit the hero lands: [power, mark].
const ON_HIT = [['kindle', 'burn'], ['envenom', 'poison'], ['frostbite', 'chill'], ['oiled', 'oil'], ['spray', 'wet']];
// Cards that play every card of a kind: [what the card says, which cards].
export const PLAY_ALL = {
  basics: ['every Slash and Ward', (c) => c.id === 'slash' || c.id === 'ward'], powers: ['every Power', (c) => c.type === 'power'], storm: ['every Storm and Water Attack', (c) => c.type === 'attack' && (c.el === 'storm' || c.el === 'water')],
  fire: ['every Fire card', (c) => c.el === 'fire' && c.id !== 'rekindle'], knives: ['every Throwing Knife', (c) => c.id === 'knife'],
};
const MARK_EL = { burn: 'fire', wet: 'water', oil: 'oil', chill: 'frost' };

export function attackDamage(base, src, dst) {
  let d = base + src.st.str - src.st.chill;
  if (src.st.weak > 0) d *= 0.75;
  if (dst && dst.st.vuln > 0) d *= 1.5;
  return Math.max(0, Math.floor(d));
}

export class Combat {
  constructor({ hero, foes, rng, week = 0, rank = 0 }) {
    this.rng = rng;
    this.ev = [];
    this.turn = 0;
    this.over = null;
    this.energy = 0;
    this.relics = hero.relics || [];
    this.mods = this.relics.flatMap((id) => RELICS[id]?.mods || []);
    // the hero's stats from levelling: Attack adds to attack cards, Defense to all Block, Lore to every mark
    const stats = hero.stats || {};
    if (stats.atk) this.mods.push({ type: 'attack', dmg: stats.atk });
    if (stats.def) this.mods.push({ all: true, block: stats.def });
    this.lore = (stats.lore || 0) + (this.has('circlet') ? 1 : 0);
    if (this.has('helm')) this.mods.push({ all: true, block: 1 });
    const skills = hero.skills || {};
    this.player = { who: 'player', hp: hero.hp, maxHp: hero.maxHp, block: 0, st: newStatus(), pw: {} };
    // a foe is named by its key in FOES, or given whole (rival heroes are built per fight: heraldDef)
    this.foes = foes.map((entry, i) => {
      const f = typeof entry === 'string' ? FOES[entry] : entry, land = f.herald ? 0 : rank + (f.elite ? 2 : f.boss ? 1 : 0); // a warden stands two ranks above its land, the King one above his
      const hp = Math.round(rng.range(f.hp[0], f.hp[1]) * (f.herald ? HERALD_HP : f.elite || f.boss ? BOSS_HP : 1) * (f.herald ? 1 : 1 + HARD[2] * week + HARD[0] * land)) + (f.relics?.includes('heartstone') ? 12 : 0);
      const foe = { who: i, key: f.key, def: f, name: f.name, model: f.model, hp, maxHp: hp, block: 0, st: newStatus(), alive: true, step: f.fixedStart ? 0 : rng.int(f.pattern.length), enraged: false };
      if (f.shuffle) foe.order = rng.shuffle([...f.pattern]); // a rival hero draws its moves like cards
      foe.st.str = (this.has('crown') ? 1 : 0) + (f.might || 0) + Math.floor(HARD[1] * land) + (f.relics?.includes('whetstone') ? 1 : 0);
      if (f.relics?.includes('tinshield')) foe.block = 9;
      foe.intent = this.moveOf(foe);
      return foe;
    });
    let uid = 1;
    this.draw = rng.shuffle(hero.deck.map((c, src) => ({ uid: uid++, id: c.id, up: !!c.up, src, ...(c.ench ? { ench: c.ench } : {}) }))); // src: its place in the deck, for a card that leaves it for good
    this.draw.sort((a, b) => (cardView(a).innate ? 1 : 0) - (cardView(b).innate ? 1 : 0)); // Dawnlit cards lie on top, so the opening hand takes them
    this.nextUid = uid;
    this.hand = []; this.discard = []; this.exhaust = [];
    this.discount = 0; this.played = 0; this.keepAll = false; this.delayed = []; this.reacted = 0; this.tossed = 0;
    this.queue = []; this.depth = 0; this.autos = 0;
    this.sentries = []; this.wisp = this.has('wispjar') ? { hp: 8 } : null; // devices on the field: [{ key, shots }]; the familiar: { hp }
    // the belt of potions comes into the fight and what is left goes home; `spoils` is what the battle earns beyond gold
    this.potions = [...(hero.potions || [])]; this.slots = POTION_SLOTS + (this.has('satchel') ? 2 : 0); this.spoils = { relics: 0, gone: [] };
    this.cardCount = this.draw.length; this.bounty = 0; // gold earned by cards this battle (Trophy Hunter)

    if (this.has('whetstone')) this.player.st.str += 1;
    if (this.has('tinshield')) this.player.block += 9;
    if (this.has('charm')) this.player.pw.thorns = 3;
    if (this.has('emberbag')) for (const f of this.foes) this.addMark(f, 'burn', 3);
    if (this.has('banner')) for (const f of this.foes) this.addStatus(f, 'vuln', 1);
    if (this.has('hood')) this.player.pw.surge = 1;
    if (skills.armorer) this.player.block += 3 * skills.armorer;
    this.firstDraw = (this.has('map') ? 2 : 0) + (skills.tactics || 0);
    this.startTurn();
    // Eager cards leap out of the deck and play themselves, once, before your first move
    for (const card of [...this.hand, ...this.draw].filter((x) => cardView(x).auto)) this.auto(card);
    const knives = (this.has('bandolier') ? 2 : 0) + (this.has('sheath') ? 1 : 0);
    if (knives) this.run(CARDS.palm, [['make', knives, 'knife']], null);
  }

  has(relic) { return this.relics.includes(relic); }
  moveOf(foe) { const order = foe.order || foe.def.pattern; return foe.def.moves[order[foe.step % order.length]]; }
  living() { return this.foes.filter((f) => f.alive); }
  up(unit) { return unit === this.player ? unit.hp > 0 : unit.alive; }
  emit(e) { this.ev.push(e); }
  take() { const e = this.ev; this.ev = []; return e; }

  // What the hero's relics add to a card, by its element or type: mod('dmg', card), mod('block', card)...
  mod(kind, v) {
    let n = 0;
    for (const m of this.mods) if (m[kind] && (m.all || (m.el && m.el === v.el) || (m.type && m.type === v.type))) n += m[kind];
    if (this.lore && v.type !== 'power' && (kind === 'burn' || kind === 'wet' || kind === 'oil' || kind === 'chill')) n += this.lore;
    return n;
  }

  // --- primitives -----------------------------------------------------------------------------
  addStatus(unit, key, n) {
    if (!this.up(unit) || !n) return;
    unit.st[key] += n;
    this.emit({ t: 'status', who: unit.who, key, n, now: unit.st[key] });
  }

  clear(unit, key) {
    if (!unit.st[key]) return;
    unit.st[key] = 0;
    this.emit({ t: 'status', who: unit.who, key, n: 0, now: 0 });
  }

  addBlock(unit, n) {
    if (n <= 0) return;
    unit.block += n;
    this.emit({ t: 'block', who: unit.who, n, now: unit.block });
  }

  // Raw damage: block soaks it unless `pierce`. Returns HP actually lost.
  hurt(unit, amount, { pierce = false, src = null, kind = 'hit' } = {}) {
    if (this.over || amount <= 0 || !this.up(unit)) return 0;
    const soaked = pierce ? 0 : Math.min(unit.block, amount);
    unit.block -= soaked;
    let through = amount - soaked;
    if (unit === this.player && this.wisp && this.wisp.hp > 0 && through > 0 && !pierce && typeof src === 'number') { // the Wisp stands in the way of a foe's blow
      const took = Math.min(this.wisp.hp, through); this.wisp.hp -= took; through -= took; this.emit({ t: 'wisp', n: -took, hp: this.wisp.hp });
    }
    const lost = Math.min(unit.hp, through);
    unit.hp -= lost;
    this.emit({ t: 'dmg', who: unit.who, src, n: lost, soaked, hp: unit.hp, block: unit.block, kind });
    if (unit === this.player) {
      if (lost > 0 && typeof src === 'number' && !this.queue.includes('hurt')) this.fire('hurt');
      if (unit.hp <= 0 && this.potions.includes('phoenix')) { // Phoenix Tears: the bottle breaks instead of the hero
        this.potions.splice(this.potions.indexOf('phoenix'), 1); unit.hp = Math.ceil(unit.maxHp / 3);
        this.emit({ t: 'potion', key: 'phoenix' }); this.emit({ t: 'heal', who: 'player', n: unit.hp, hp: unit.hp });
      }
      if (unit.hp <= 0) { this.over = 'lose'; this.emit({ t: 'lose' }); }
    } else {
      const def = unit.def;
      if (unit.hp <= 0) {
        unit.alive = false; unit.block = 0; unit.corpse = true; // its bones stay until a card spends them
        this.emit({ t: 'die', who: unit.who }); this.fire('kill');
        if (this.has('cleaver') && this.living().length) { this.energy++; this.emit({ t: 'energy', n: 1 }); }
        if (!this.living().length) { this.over = 'win'; this.emit({ t: 'win' }); }
        else if (this.player.pw.pyre) for (const f of this.living()) this.hurt(f, Math.floor(unit.maxHp * this.player.pw.pyre / 100), { kind: 'blast' });
      } else if (def.enrage && !unit.enraged && unit.hp <= unit.maxHp * def.enrage.at) {
        unit.enraged = true;
        this.emit({ t: 'enrage', who: unit.who });
        this.addStatus(unit, 'str', def.enrage.str);
      }
    }
    return lost;
  }

  react(u, kind) {
    this.emit({ t: 'react', who: u.who, kind });
    if (kind !== 'immune' && kind !== 'stagger') this.reacted++;
  }

  // --- elements ---------------------------------------------------------------------------------
  // An element touches a unit: the marks already on it react. Returns true when the incoming element
  // was spent by the reaction, so its own mark is not left behind. The table is REACTIONS in data.js.
  touch(u, el) {
    const st = u.st, react = (kind) => this.react(u, kind);
    const steam = () => { react('steam'); if (u !== this.player) for (const f of this.living()) this.addStatus(f, 'weak', 1); };
    let spent = false;
    if ((el === 'fire' || el === 'storm') && st.oil) this.explode(u);
    if (!this.up(u) || this.over) return true;
    if (el === 'fire') {
      if (st.frozen) { this.clear(u, 'frozen'); this.addStatus(u, 'wet', 1); react('thaw'); spent = true; }
      else if (st.wet) { this.clear(u, 'wet'); steam(); spent = true; }
      this.clear(u, 'chill');
    } else if (el === 'water') {
      if (st.burn) { const n = st.burn; this.clear(u, 'burn'); react('scald'); this.hurt(u, 2 * n, { kind: 'steam' }); if (!this.up(u)) return true; }
      if (st.chill) { this.clear(u, 'chill'); this.freeze(u); spent = true; }
    } else if (el === 'frost') {
      if (st.burn) { this.clear(u, 'burn'); react('quench'); }
      if (st.wet) { this.clear(u, 'wet'); this.freeze(u); spent = true; }
    }
    return spent;
  }

  explode(u) {
    const n = u.st.oil, k = this.has('flint') ? 1.5 : 1;
    this.clear(u, 'oil');
    this.react(u, 'explode');
    const others = u === this.player ? [] : this.living().filter((f) => f !== u);
    this.hurt(u, Math.floor(4 * n * k), { kind: 'blast' });
    for (const f of others) this.hurt(f, Math.floor(2 * n * k), { kind: 'blast' });
  }

  // A stun takes a foe's whole turn: it does nothing, and what it meant to do is lost. Ice is a stun
  // you can also shatter. Nobody is stunned twice running: a foe shakes off stuns until it has acted
  // again, wardens, heralds and the King until they have acted twice. The hero only staggers.
  stun(u, ice = false) {
    const def = u.def || null;
    if (!this.up(u) || u.st.frozen || u.st.stun) return;
    if (!def || u.steady > 0) { this.react(u, 'stagger'); this.addStatus(u, 'weak', def ? 1 : 2); return; }
    u.steady = def.elite || def.boss ? 3 : 2; // counted down each time its turn comes round, stunned or not
    this.react(u, ice ? 'freeze' : 'stun');
    this.addStatus(u, ice ? 'frozen' : 'stun', 1); this.fire('stun');
  }
  freeze(u) { this.stun(u, true); }

  // Leave an element's mark (Burn, Wet, Oil, Chill) on a unit, reacting with what is already there.
  addMark(u, key, n) {
    if (!this.up(u) || n <= 0 || this.over) return;
    const el = MARK_EL[key], def = u.def || null;
    if (def && def.resist === el) { this.react(u, 'immune'); return; }
    if (this.touch(u, el)) return;
    this.addStatus(u, key, n);
    if (key === 'oil' && u.st.burn) this.explode(u); // oil thrown on a burning foe goes up at once
  }

  // How much one attack of `base` from card `v` would do to `foe` right now. Used by strike() and by
  // the card text, so what the card says is what happens.
  previewDamage(v, base, foe, mult = 1) {
    let d = attackDamage(base + (v.plus || 0) + (v.addDmg || 0) + this.mod('dmg', v), this.player, foe);
    if (v.sooty) d *= 2;
    if (v.opener && this.turn <= 1) d *= 2;
    // percentages: an enchantment's own, and what powers and relics add to Attacks that cost 2 or more
    const costly = v.type === 'attack' && (v.x || v.cost >= 2), p = this.player;
    d *= 1 + ((v.pct || 0) + (costly ? (p.pw.heavyhand || 0) + (this.has('gauntlet') ? 50 : 0) : 0)) / 100;
    if (costly && p.pw.windup) d *= 3;
    if (this.player.pw.surge && v.type === 'attack') d *= 2;
    d *= mult;
    if (!foe) return d;
    const def = foe.def;
    if (v.el && def.weak === v.el) d *= 1.5;
    if (v.el && def.resist === v.el) d *= 0.5;
    if (v.el === 'storm' && foe.st.wet) d *= 2;
    if (foe.st.frozen && v.el !== 'fire') d *= this.has('pick') ? 3 : 2;
    return Math.floor(d);
  }

  // An attack: Might, Weakened and Exposed apply, elements react, Thorns answers.
  // `v` is the card view when the hero strikes with a card; foes pass their move's element in `el`.
  strike(src, dst, base, v = null, el = v ? v.el : null, mult = 1) {
    if (this.over || !this.up(dst) || !this.up(src)) return 0;
    const p = this.player;
    this.emit({ t: 'swing', src: src.who, who: dst.who, el });
    const wet = dst.st.wet > 0, frozen = dst.st.frozen > 0 && el !== 'fire';
    if (el) this.touch(dst, el);
    if (this.over || !this.up(dst)) return 0;
    const dmg = src === p && v ? this.previewDamage(v, base, dst, mult) : attackDamage(base, src, dst);
    if (frozen && src === p) { this.clear(dst, 'frozen'); this.react(dst, 'shatter'); if (this.up(dst)) this.addStatus(dst, 'stun', 1); } // the ice breaks, the daze stays: its turn is still lost
    const lost = this.hurt(dst, dmg, { src: src.who, kind: el || 'hit', pierce: !!(v && v.pierce) });
    if (el === 'storm' && wet && src === p && !this.over) {
      this.react(dst, 'conduct');
      this.clear(dst, 'wet'); // the charge runs off with the water
      for (const f of this.living()) if (f !== dst) this.hurt(f, Math.floor(dmg * (this.has('rod') ? 1 : 0.5)), { kind: 'storm' });
    }
    if (dst === p && p.pw.thorns && !this.over) this.hurt(src, p.pw.thorns, { src: 'player', kind: 'thorns' });
    if (dst === p && p.pw.bramble && !this.over && this.up(src)) this.addStatus(src, 'poison', p.pw.bramble);
    // powers that answer every hit: a card that strikes four times sets them off four times
    if (src === p && !this.over) {
      for (const [pw, mark] of ON_HIT) if (p.pw[pw] && this.up(dst)) { if (mark === 'poison') this.addStatus(dst, mark, p.pw[pw]); else this.addMark(dst, mark, p.pw[pw]); }
      if (p.pw.bladework) this.addBlock(p, p.pw.bladework);
    }
    return lost;
  }

  drawCards(n) {
    for (let i = 0; i < n; i++) {
      if (!this.draw.length) {
        if (!this.discard.length) return;
        this.draw = this.rng.shuffle(this.discard); this.discard = [];
        this.emit({ t: 'shuffle' }); this.fire('shuffle');
      }
      if (this.hand.length >= 10) return;
      const c = this.draw.pop();
      if (cardView(c).fickle) c.roll = this.rng.int(3);
      this.hand.push(c);
      this.emit({ t: 'draw', uid: c.uid });
    }
  }

  exhaustCard(card) {
    this.exhaust.push(card);
    this.emit({ t: 'exhaust', uid: card.uid }); if (!this.ending) this.fire('exhaust');
    if (this.player.pw.memory && !this.ending) this.drawCards(this.player.pw.memory);
    if (this.has('censer')) this.addBlock(this.player, 3);
  }

  // --- turns ----------------------------------------------------------------------------------
  startTurn() {
    const p = this.player;
    this.turn++;
    this.energy = 3 + (this.has('crown') ? 1 : 0) + (this.turn === 1 && this.has('sunshard') ? 1 : 0) + (this.turn % 3 === 0 && this.has('hourglass') ? 1 : 0)
      + (p.pw.reserves || 0) + (this.has('dynamo') ? 1 : 0) + (this.kept || 0); // Deep Reserves, the Brass Dynamo, and Energy kept over from last turn
    this.emit({ t: 'turn', n: this.turn, energy: this.energy });
    if (this.turn > 1 && !p.pw.stalwart) p.block = 0;
    this.discount = 0; this.played = 0; this.keepAll = false; this.tossed = 0; this.welled = false; this.autos = 0; this.chambered = false; this.batoned = false;
    for (const d of this.delayed.filter((x) => x.turn <= this.turn)) { this.emit({ t: 'land', id: d.v.id }); this.run(d.v, d.fx, this.living()[0]); }
    this.delayed = this.delayed.filter((x) => x.turn > this.turn);
    if (this.over) return;
    if (p.pw.fury) this.addStatus(p, 'str', p.pw.fury);
    if (p.pw.vigil) this.addBlock(p, p.pw.vigil);
    if (p.pw.ember) for (const f of this.living()) this.addMark(f, 'burn', p.pw.ember);
    if (p.pw.storm && this.living().length) this.strike(p, this.rng.pick(this.living()), p.pw.storm, { el: 'storm', type: 'power' });
    if (this.over) return;
    this.drawCards(5 + (p.pw.clarity || 0) + (this.turn === 1 ? this.firstDraw : 0));
    this.fire('turn'); this.flush();
  }

  // What a card costs right now: Water can make the next cards cheaper, High Tide makes the first one free.
  costOf(card) {
    const v = cardView(card);
    if (v.x) return this.energy; // an X card takes whatever is left
    if (v.fickle && card.roll != null) return Math.max(0, card.roll - this.discount);
    if (v.cost <= 0) return v.cost;
    if (this.player.pw.tide && this.played === 0) return 0;
    return Math.max(0, v.cost - this.discount - (v.cheaper ? this.played : 0));
  }

  canPlay(card) {
    const v = cardView(card);
    return !this.over && !v.unplayable && this.played < 150 && this.costOf(card) <= this.energy && (!v.corpse || !!this.fallenFoe()) && (!v.x || this.energy > 0);
  }

  // The fallen foe a card would spend: the largest one whose bones still lie on the field.
  fallenFoe() { return this.foes.filter((f) => f.corpse).sort((a, b) => b.maxHp - a.maxHp)[0]; }
  // A foe with no attack coming (or frozen solid) does not see the knife.
  unaware(foe) { return !foe.intent.atk || foe.st.frozen > 0 || foe.st.stun > 0; }

  // A card leaves the hand by an effect (Air), not by the turn ending: its "when discarded" fires.
  toss(card) {
    const i = this.hand.indexOf(card);
    if (i < 0) return;
    const v = cardView(card), p = this.player;
    this.hand.splice(i, 1); this.emit({ t: 'toss', uid: card.uid });
    if (v.fleeting) this.exhaustCard(card); else this.discard.push(card); // a Throwing Knife never comes back
    if (this.has('chime')) this.addBlock(p, 2);
    if (++this.tossed > 6) return; // only the first six tosses of a turn set anything off, so no loop can run away
    if (v.onDiscard && this.living().length) this.run(v, v.onDiscard, this.rng.pick(this.living()));
    if (v.tossPlay) this.auto(card);
    if (p.pw.tailwind && this.living().length && !this.over) this.hurt(this.rng.pick(this.living()), p.pw.tailwind, { kind: 'air' });
  }

  // A card plays itself, for free, from wherever it lies (hand, draw pile or discard pile), at a foe of
  // its own choosing. At most 40 a turn: a deck that feeds itself is welcome, a turn that never ends is not.
  auto(card) {
    const v = cardView(card);
    if (this.over || this.autos >= 40 || !this.living().length || v.unplayable || (v.corpse && !this.fallenFoe())) return false;
    for (const pile of [this.draw, this.discard]) { const i = pile.indexOf(card); if (i >= 0) { pile.splice(i, 1); this.hand.push(card); this.emit({ t: 'draw', uid: card.uid }); } }
    if (!this.hand.includes(card)) return false;
    this.autos++;
    this.cast(card, this.rng.pick(this.living()).who, this.rng.int((v.choose || [0]).length), true);
    return true;
  }
  // The top of the deck, played at once; a card that cannot be played just stays in hand.
  playTop() {
    const before = this.hand.length; this.drawCards(1);
    if (this.hand.length > before) this.auto(this.hand[this.hand.length - 1]);
  }
  // Something happened (a foe died, a reaction went off, a turn began...). It is answered once the
  // card being played has finished: by cards enchanted to spring on it, once a turn each, and by the
  // powers and relics that play the top of the deck.
  fire(event) { this.queue.push(event); }
  flush() {
    if (this.flushing) return;
    this.flushing = true;
    for (let guard = 0; this.queue.length && !this.over && guard < 60; guard++) {
      const ev = this.queue.shift(), p = this.player;
      for (const card of [...this.hand, ...this.draw, ...this.discard]) { if (this.over) break; if (cardView(card).when === ev && card.sprang !== this.turn) { card.sprang = this.turn; this.auto(card); } }
      const tops = ev === 'turn' ? (p.pw.order || 0) + (this.has('clockwork') ? 1 : 0) : ev === 'kill' ? (p.pw.spree || 0) + (this.has('standard') ? 1 : 0) : ev === 'react' ? p.pw.chainreact || 0 : 0;
      for (let i = 0; i < tops && !this.over; i++) this.playTop();
      if (ev === 'kill' && p.pw.alchemy && !this.brewed) { this.brewed = true; this.brew(p.pw.alchemy); }
    }
    this.queue.length = 0; this.flushing = false;
  }

  // Potions. Using one is free and it aims itself; brewing one fills a free place on the belt.
  usePotion(i) {
    const key = this.potions[i], P = POTIONS[key];
    if (this.over || !P || P.passive) return this.take();
    this.potions.splice(i, 1); this.emit({ t: 'potion', key });
    const foes = this.living(), hit = (f) => { const it = this.intentView(f); return it.frozen ? 0 : it.atk * it.times; };
    const foe = P.aim === 'threat' ? foes.reduce((a, b) => (hit(b) > hit(a) ? b : a), foes[0]) : foes[0];
    this.depth++; this.run({ id: 'potion', name: P.name, type: 'potion', el: P.el, cost: 0, target: 'none', fx: P.fx }, P.fx, foe);
    if (--this.depth === 0) this.flush();
    return this.take();
  }
  // Forge: the first one makes the Warden's Blade; every one after makes it heavier, wherever it lies.
  forge(n) {
    let blade = [...this.hand, ...this.draw, ...this.discard].find((k) => k.id === 'blade');
    if (!blade) { blade = { uid: this.nextUid++, id: 'blade', up: false, plus: 0 }; this.cardCount++; if (this.hand.length < 10) { this.hand.push(blade); this.emit({ t: 'draw', uid: blade.uid }); } else this.discard.push(blade); }
    else blade.plus = (blade.plus || 0) + n;
    this.emit({ t: 'forge', n, now: 10 + (blade.plus || 0) });
  }
  brew(n = 1) { for (let i = 0; i < n && this.potions.length < this.slots; i++) { const key = rollPotions(this.rng, 1)[0]; this.potions.push(key); this.emit({ t: 'brew', key }); } }

  // Play a card from the hand. `choice` picks an option on a "Choose one" card.
  playCard(handIndex, target = 0, choice = 0) {
    const card = this.hand[handIndex];
    if (card && this.canPlay(card)) this.cast(card, target, choice, false);
    return this.take();
  }

  // Resolve a card that is in the hand. `free` is a card played by another card: it costs nothing.
  cast(card, target, choice, free) {
    const v = cardView(card), p = this.player, fx = v.choose ? (v.choose[choice] || v.choose[0])[1] : v.fx;
    this.depth++;
    let foe = this.foes[target];
    if (v.target === 'enemy' && (!foe || !foe.alive)) foe = this.living()[0];
    const cost = free ? 0 : this.costOf(card), times = v.x ? (free ? this.energy : cost) : 1; // a free X card still counts your Energy
    if (!free && !v.x && v.cost > 0 && cost < v.cost - (v.cheaper ? this.played : 0) && !(p.pw.tide && this.played === 0)) this.discount = Math.max(0, this.discount - 1);
    this.energy -= Math.max(0, cost); this.played++; this.reacted = 0;
    this.hand.splice(this.hand.indexOf(card), 1);
    this.emit({ t: 'play', uid: card.uid, id: card.id, type: v.type, el: v.el, cost: Math.max(0, cost), target: foe ? foe.who : null });
    // the elements you wield wash over you too: water and frost put out your own Burn, fire melts your Chill
    if (v.el === 'water' || v.el === 'frost') this.clear(p, 'burn');
    if (v.el === 'fire') this.clear(p, 'chill');

    const gain = (n) => { this.energy += n; this.emit({ t: 'energy', n }); };
    const caller = p.pw.caller, echo = p.pw.echo > 0; // powers this very card grants do not answer it
    const twin = v.twin && !card.twinned, first = !card.used; card.used = true; if (twin) card.twinned = true;
    if (first && v.gilt) { this.bounty += v.gilt; this.emit({ t: 'bounty', n: v.gilt, who: 'player' }); }
    if (first && v.feed) this.heal(p, v.feed);
    if (p.pw.well && v.el === 'water' && !this.welled) { this.welled = true; gain(p.pw.well); }
    if (v.corpse) { const f = this.fallenFoe(); f.corpse = false; this.fallen = f.maxHp; this.emit({ t: 'corpse', who: f.who }); }
    if (echo) { if (--p.pw.echo <= 0) delete p.pw.echo; this.emit({ t: 'power', key: 'echo', now: p.pw.echo || 0 }); }

    this.xv = times; // an X card that strikes once reads how much was spent
    for (let i = 0; i < (v.xOnce ? 1 : times); i++) this.run(v, fx, foe);
    // what plays a card again: Ripple, Twinned, an Echo Chamber (your first card each turn), the Conductor's
    // Baton (your first Attack each turn) and the Mirror of Echoes (your first Power each battle)
    let again = (echo ? 1 : 0) + (twin ? 1 : 0);
    if (!free && p.pw.chamber && !this.chambered) { this.chambered = true; again++; }
    if (!free && v.type === 'attack' && this.has('baton') && !this.batoned) { this.batoned = true; again++; }
    if (v.type === 'power' && this.has('mirror') && !this.mirrored) { this.mirrored = true; again++; }
    for (; again > 0 && !this.over; again--) { // Ripple or Twinned: the same card again, on the next foe if the first one fell
      if (v.target === 'enemy' && !foe.alive) foe = this.living()[0];
      this.emit({ t: 'echo' }); this.xv = times; for (let i = 0; i < (v.xOnce ? 1 : times); i++) this.run(v, fx, foe);
    }
    if (caller && v.el === 'storm' && !this.over) this.strike(p, this.rng.pick(this.living()), caller, { el: 'storm', type: 'power' });
    if (p.pw.deft && this.played === 3 && !this.over) { gain(1); this.drawCards(p.pw.deft); }
    if (p.pw.surge && v.type === 'attack') { delete p.pw.surge; this.emit({ t: 'power', key: 'surge', now: 0 }); }
    if (p.pw.windup && v.type === 'attack' && (v.x || v.cost >= 2)) { delete p.pw.windup; this.emit({ t: 'power', key: 'windup', now: 0 }); }
    if (!free && v.cost >= 3 && this.has('flywheel') && !this.over) gain(1);
    if (p.pw.resonance && this.reacted && !this.over) this.drawCards(Math.min(this.reacted, p.pw.resonance));
    if (this.has('prism') && this.reacted && !this.over) this.addBlock(p, 3);
    if (!this.over) this.addBlock(p, this.mod('blockOnPlay', v));
    if (v.ramp) card.plus = (card.plus || 0) + v.ramp;
    if (v.consume && card.src != null) this.spoils.gone.push(card.src);
    if (v.sooty) { const junk = { uid: this.nextUid++, id: 'soot', up: false }; this.discard.push(junk); this.cardCount++; this.emit({ t: 'junk', uid: junk.uid }); }
    if (v.mirror) { this.discard.push({ uid: this.nextUid++, id: card.id, up: card.up }); this.cardCount++; this.emit({ t: 'copy', id: card.id }); }

    if (v.type === 'power') { this.cardCount--; this.emit({ t: 'consumed', uid: card.uid }); this.fire('power'); }
    else if (v.exhaust) this.exhaustCard(card);
    else this.discard.push(card);
    if (p.pw.masterwork && v.type === 'attack' && (v.x || v.cost >= 2) && !this.over) this.forge(p.pw.masterwork); // after the card has landed in its pile, so the Blade can forge itself
    if (this.reacted) this.fire('react');
    if (--this.depth === 0) this.flush();
  }

  // Carry out a list of card effects. `v` is the card they belong to, `foe` its target.
  run(v, fx, foe) {
    const p = this.player;
    for (const [op, n, x] of fx) {
      if (this.over) break;
      if (op === 'dmg' && v.id === 'knife' && p.pw.whirl) for (const f of this.living()) this.strike(p, f, n, v); // Whirling Steel: a knife for everyone
      else if (op === 'dmg') for (let i = 0; i < (x || 1); i++) { this.strike(p, foe, n, v); if (v.cleave) for (const f of this.living()) if (f !== foe) this.strike(p, f, Math.floor((n + (v.plus || 0) + (v.addDmg || 0)) / 2) - (v.plus || 0) - (v.addDmg || 0), v); }
      else if (op === 'dmgAll') for (let i = 0; i < (x || 1); i++) for (const f of this.living()) this.strike(p, f, n, v);
      else if (op === 'dmgBlock') this.strike(p, foe, p.block, v);
      else if (op === 'dmgPerBurn') this.strike(p, foe, foe.st.burn * n, v);
      else if (op === 'leechAll') { let got = 0; for (const f of this.living()) got += this.strike(p, f, n, v); this.heal(p, got); }
      else if (op === 'selfDmg') this.hurt(p, n, { pierce: true, kind: 'self' });
      else if (op === 'block') this.addBlock(p, n + (v.plus || 0) + (v.addBlock || 0) + this.mod('block', v));
      else if (op === 'burn') this.addMark(foe, 'burn', n + this.mod('burn', v));
      else if (op === 'burnAll') for (const f of this.living()) this.addMark(f, 'burn', n + this.mod('burn', v));
      else if (op === 'doubleBurn') { if (foe.st.burn) this.addStatus(foe, 'burn', foe.st.burn); }
      else if (op === 'wet') this.addMark(foe, 'wet', n + this.mod('wet', v));
      else if (op === 'wetAll') for (const f of this.living()) this.addMark(f, 'wet', n + this.mod('wet', v));
      else if (op === 'oil') this.addMark(foe, 'oil', n + this.mod('oil', v));
      else if (op === 'oilAll') for (const f of this.living()) this.addMark(f, 'oil', n + this.mod('oil', v));
      else if (op === 'chill') this.addMark(foe, 'chill', n + this.mod('chill', v));
      else if (op === 'chillAll') for (const f of this.living()) this.addMark(f, 'chill', n + this.mod('chill', v));
      else if (op === 'freeze') this.freeze(foe);
      else if (op === 'stun') this.stun(foe);
      else if (op === 'stunAll') for (const f of this.living()) this.stun(f);
      else if (op === 'poison') this.addStatus(foe, 'poison', n);
      else if (op === 'poisonAll') for (const f of this.living()) this.addStatus(f, 'poison', n);
      else if (op === 'vuln') this.addStatus(foe, 'vuln', n);
      else if (op === 'weak') this.addStatus(foe, 'weak', n);
      else if (op === 'weakAll') for (const f of this.living()) this.addStatus(f, 'weak', n);
      else if (op === 'str') this.addStatus(p, 'str', n);
      else if (op === 'draw') this.drawCards(n);
      else if (op === 'energy') { this.energy += n; this.emit({ t: 'energy', n }); }
      else if (op === 'heal') this.heal(p, n);
      else if (op === 'power') { p.pw[x] = (p.pw[x] || 0) + n; this.emit({ t: 'power', key: x, now: p.pw[x] }); }
      else if (op === 'dmgRandom' && v.id === 'knife' && p.pw.whirl) for (const f of this.living()) this.strike(p, f, n, v);
      else if (op === 'dmgRandom') for (let i = 0; i < (x || 1) && !this.over; i++) this.strike(p, this.rng.pick(this.living()), n, v);
      else if (op === 'chain') { let k = n; for (const f of [foe, ...this.living().filter((o) => o !== foe)]) { if (k <= 0 || this.over) break; this.strike(p, f, k, v); k -= x; } }
      else if (op === 'dmgUnaware') this.strike(p, foe, n, v, v.el, this.unaware(foe) ? 2 : 1);
      else if (op === 'dmgX') this.strike(p, foe, n * this.xv, v);
      else if (op === 'dmgGiant') this.strike(p, foe, n, v, v.el, foe.hp > p.hp ? 2 : 1);
      else if (op === 'dmgLow') this.strike(p, foe, n, v, v.el, foe.hp * 2 <= foe.maxHp ? 3 : 1);
      else if (op === 'dmgPerPlayed') this.strike(p, foe, n * (this.played - 1), v);
      else if (op === 'dmgAllBlock') for (const f of this.living()) this.strike(p, f, p.block, v);
      else if (op === 'dmgAllFallen') for (const f of this.living()) this.hurt(f, Math.floor(this.fallen * n / 100), { kind: 'blast' });
      else if (op === 'dmgPer') this.strike(p, foe, n * this[x].length, v);
      else if (op === 'dmgKill') { const was = foe.alive; this.strike(p, foe, n, v); if (was && !foe.alive) { for (const [k, g] of x) if (k === 'bounty') { this.bounty += g; this.emit({ t: 'bounty', n: g, who: foe.who }); } this.run(v, x.filter(([k]) => k !== 'bounty'), foe); } }
      else if (op === 'dmgIntent') { const it = this.intentView(foe); this.strike(p, foe, it.frozen ? 0 : it.atk * it.times, v); }
      else if (op === 'recall') for (let i = 0; i < n && this.discard.length && this.hand.length < 10; i++) { const c = this.discard.pop(); this.hand.push(c); this.emit({ t: 'draw', uid: c.uid }); }
      else if (op === 'playTop') for (let i = 0; i < n && !this.over; i++) this.playTop();
      else if (op === 'sentry') for (let i = 0; i < n; i++) { if (this.sentries.length >= SENTRY_CAP) this.sentries.shift(); this.sentries.push({ key: x, shots: SENTRIES[x][1] + (this.has('gearbox') ? 1 : 0) }); this.emit({ t: 'sentry', key: x }); }
      else if (op === 'sentryBone') { const f = this.fallenFoe(); if (f) { f.corpse = false; this.emit({ t: 'corpse', who: f.who }); for (const o of this.living()) this.hurt(o, Math.floor(f.maxHp * n / 100), { kind: 'blast' }); } else if (this.living().length) this.strike(p, this.rng.pick(this.living()), 5, v); }
      else if (op === 'summon') { this.wisp ||= { hp: 0 }; this.wisp.hp += n; this.emit({ t: 'wisp', n, hp: this.wisp.hp }); }
      else if (op === 'dmgWisp') this.strike(p, foe, Math.floor((this.wisp?.hp || 0) * n / 100), v);
      else if (op === 'dmgWispAll') for (const f of this.living()) this.strike(p, f, Math.floor((this.wisp?.hp || 0) * n / 100), v);
      else if (op === 'forge') this.forge(n);
      else if (op === 'brew') this.brew(n);
      else if (op === 'relic') this.spoils.relics += n;
      else if (op === 'playAll') for (const card of this[x].filter((k) => PLAY_ALL[n][1](CARDS[k.id])).slice(0, 12)) this.auto(card);
      else if (op === 'blockMissing') this.addBlock(p, Math.floor((p.maxHp - p.hp) * n / 100));
      else if (op === 'doubleMarks') { for (const k of ['burn', 'wet', 'oil', 'chill', 'poison']) if (foe.st[k]) this.addStatus(foe, k, foe.st[k]); }
      else if (op === 'make') for (let i = 0; i < n && this.hand.length < 10; i++) { const c = { uid: this.nextUid++, id: x, up: false }; this.hand.push(c); this.cardCount++; this.emit({ t: 'draw', uid: c.uid }); }
      else if (op === 'dmgAllPerHand') for (const f of this.living()) this.strike(p, f, n * this.hand.length, v);
      else if (op === 'shave') for (const f of this.living()) this.hurt(f, Math.min(30, Math.floor(f.hp * n / 100)), { pierce: true, kind: 'storm' });
      else if (op === 'keepHand') this.keepAll = true;
      else if (op === 'discount') this.discount += n;
      else if (op === 'discard') for (let i = 0; i < n && this.hand.length && !this.over; i++) this.toss(this.rng.pick(this.hand));
      else if (op === 'cycle') { const k = this.hand.length; for (const c of [...this.hand]) if (!this.over) this.toss(c); this.drawCards(k + n); }
      else if (op === 'empowerHand') { for (const c of this.hand) if (CARDS[c.id].type === 'attack') c.plus = (c.plus || 0) + n; this.emit({ t: 'empower', n }); }
      else if (op === 'delay') { this.delayed.push({ turn: this.turn + 1, v, fx: n }); this.emit({ t: 'delayed', id: v.id }); }
      else throw new Error('unknown card op ' + op);
    }
  }

  heal(unit, n) {
    const got = Math.min(n, unit.maxHp - unit.hp);
    if (got <= 0) return;
    unit.hp += got;
    this.emit({ t: 'heal', who: unit.who, n: got, hp: unit.hp });
  }

  tickBurn(unit) {
    if (unit.st.poison > 0) this.hurt(unit, unit.st.poison, { pierce: true, kind: 'poison' }); // poison does not fade
    if (unit.st.burn <= 0 || !this.up(unit)) return;
    this.hurt(unit, unit.st.burn, { pierce: true, kind: 'burn' });
    unit.st.burn--;
    this.emit({ t: 'status', who: unit.who, key: 'burn', n: -1, now: unit.st.burn });
  }

  fade(unit) {
    for (const k of ['weak', 'vuln', 'wet', 'chill']) if (unit.st[k] > 0) { unit.st[k]--; this.emit({ t: 'status', who: unit.who, key: k, n: -1, now: unit.st[k] }); }
  }

  endTurn() {
    if (this.over) return this.take();
    const p = this.player;
    this.emit({ t: 'endTurn' }); this.ending = true;
    this.kept = Math.min(this.energy, (p.pw.capacitor || 0) + (this.has('cell') ? 3 : 0)); // a Capacitor or a Storm Cell keeps unspent Energy
    // Earth holds on: Retain cards, a Take Root turn, and Bedrock's pick of the costliest all stay in hand.
    const held = new Set(this.hand.filter((c) => !cardView(c).ethereal && (this.keepAll || cardView(c).retain)));
    for (const c of [...this.hand].sort((a, b) => cardView(b).cost - cardView(a).cost)) if (held.size < this.hand.length && [...held].filter((h) => !cardView(h).retain).length < (p.pw.keep || 0) && !held.has(c) && !cardView(c).ethereal && !cardView(c).unplayable) held.add(c);
    for (const c of this.hand) {
      if (held.has(c)) { const g = cardView(c).grow; if (g) c.plus = (c.plus || 0) + g; }
      else if (cardView(c).ethereal) this.exhaustCard(c); else this.discard.push(c);
    }
    this.hand = this.hand.filter((c) => held.has(c));
    this.emit({ t: 'discardHand', keep: this.hand.map((c) => c.uid) });
    if (p.pw.granite && this.hand.length) this.addBlock(p, p.pw.granite * this.hand.length);
    for (const s of [...this.sentries]) { // each sentry fires, then is one shot nearer to falling apart
      const [, , el, fx] = SENTRIES[s.key];
      for (let k = 0; k < 1 + (p.pw.overseer || 0) && !this.over && this.living().length; k++) { this.emit({ t: 'fire', key: s.key }); this.run({ id: 'sentry', name: SENTRIES[s.key][0], type: 'sentry', el, cost: 0, target: 'none', fx }, fx, this.living()[0]); }
      if (--s.shots <= 0) { this.sentries.splice(this.sentries.indexOf(s), 1); this.emit({ t: 'sentry', key: s.key, gone: true }); }
    }
    this.tickBurn(p);
    this.fade(p);

    for (const foe of this.foes) {
      if (this.over) break;
      if (!foe.alive) continue;
      foe.block = 0;
      this.tickBurn(foe);
      if (!foe.alive || this.over) continue;
      if (foe.steady) foe.steady--;
      if (foe.st.frozen || foe.st.stun) { // stunned: the turn is lost, and so is what it meant to do
        this.emit({ t: 'foeMove', who: foe.who, name: foe.st.frozen ? 'Frozen' : 'Stunned', atk: false });
        this.clear(foe, 'frozen'); this.clear(foe, 'stun'); this.fade(foe);
        foe.step++; foe.intent = this.moveOf(foe);
        continue;
      }
      const m = foe.intent;
      this.emit({ t: 'foeMove', who: foe.who, name: m.n, atk: !!m.atk });
      if (m.block) this.addBlock(foe, m.block);
      if (m.str) this.addStatus(foe, 'str', m.str);
      if (m.strAll) for (const f of this.living()) this.addStatus(f, 'str', m.strAll);
      if (m.atk) for (let i = 0; i < (m.times || 1) && !this.over && foe.alive; i++) this.strike(foe, p, m.atk, null, m.el || null);
      if (this.over) break;
      if (m.heal && foe.alive) this.heal(foe, m.heal);
      if (m.weak) this.addStatus(p, 'weak', m.weak);
      if (m.vuln) this.addStatus(p, 'vuln', m.vuln);
      if (m.burn) this.addMark(p, 'burn', m.burn);
      if (m.chill) this.addMark(p, 'chill', m.chill);
      if (m.daze) for (let i = 0; i < m.daze; i++) {
        const junk = { uid: this.nextUid++, id: 'soot', up: false };
        this.discard.push(junk); this.cardCount++;
        this.emit({ t: 'junk', uid: junk.uid });
      }
      if (foe.alive) { this.fade(foe); foe.step++; foe.intent = this.moveOf(foe); }
    }
    this.ending = false;
    if (!this.over) this.startTurn();
    return this.take();
  }

  // What a foe's intent will do right now, with modifiers applied (for the intent badge).
  intentView(foe) {
    const m = foe.intent;
    return {
      name: m.n, atk: m.atk ? attackDamage(m.atk, foe, this.player) : 0, times: m.times || 1, el: m.el || null, frozen: foe.st.frozen > 0 || foe.st.stun > 0,
      block: m.block || 0, buff: !!(m.str || m.strAll || m.heal), debuff: !!(m.weak || m.vuln || m.daze || m.burn || m.chill),
    };
  }

  cardsInPlay() { return this.draw.length + this.hand.length + this.discard.length + this.exhaust.length; }
}

// A plain greedy player: put Powers down first, kill what can be killed, block when the incoming hit is
// big, otherwise spend energy on the best-looking card. `rankMoves` lists every play open right now, best first, as
// { i, target, choice, score, card, on }; ending the turn is what is left when the list is empty (or
// when whoever is choosing prefers it). The tests, the auto-player and the Auto button all use it.
const LONG_FIGHT = 80; // foes with this much health between them will outlast the turn: worth setting up for
export function rankMoves(c) {
  const out = [];
  if (c.over) return out;
  {
    const incoming = c.living().reduce((s, f) => { const v = c.intentView(f); return s + (v.frozen ? 0 : v.atk * v.times); }, 0);
    c.hand.forEach((card, i) => {
      if (!c.canPlay(card)) return;
      const v = cardView(card);
      c.foes.forEach((foe, ti) => (v.choose ? v.choose.map((o) => o[1]) : [v.fx]).forEach((fx, ci) => {
        if (!foe.alive) return;
        let s = 0.1;
        for (const [op, n, x] of fx) {
          if (op === 'dmg') { const d = c.previewDamage(v, n, foe) * (x || 1) + ((v.el === 'fire' || v.el === 'storm') ? foe.st.oil * 5 : 0); s += d + (d >= foe.hp + foe.block ? 12 : 0); }
          else if (op === 'dmgUnaware' || op === 'dmgLow' || op === 'dmgPerPlayed') { const d = op === 'dmgPerPlayed' ? c.previewDamage(v, n * c.played, foe) : c.previewDamage(v, n, foe, op === 'dmgLow' ? (foe.hp * 2 <= foe.maxHp ? 3 : 1) : c.unaware(foe) ? 2 : 1); s += d + (d >= foe.hp + foe.block ? 12 : 0); }
          else if (op === 'dmgX' || op === 'dmgGiant') { const d = op === 'dmgX' ? c.previewDamage(v, n * c.energy, foe) : c.previewDamage(v, n, foe, foe.hp > c.player.hp ? 2 : 1); s += d + (d >= foe.hp + foe.block ? 12 : 0); }
          else if (op === 'chain') s += [foe, ...c.living().filter((o) => o !== foe)].reduce((t, f, i) => t + (n - i * x > 0 ? c.previewDamage(v, n - i * x, f) : 0), 0);
          else if (op === 'dmgAllBlock') s += c.living().reduce((t, f) => t + c.previewDamage(v, c.player.block, f), 0);
          else if (op === 'dmgAllFallen') s += c.fallenFoe().maxHp * n / 100 * c.living().length;
          else if (op === 'make') s += 5 * n;
          else if (op === 'sentry') s += 7 * SENTRIES[x][1] * n;
          else if (op === 'summon') s += n * 1.3;
          else if (op === 'forge') s += n * 1.6 + 3;
          else if (op === 'dmgWisp') { const d = c.previewDamage(v, Math.floor((c.wisp?.hp || 0) * n / 100), foe); s += d + (d >= foe.hp + foe.block ? 12 : 0); }
          else if (op === 'dmgWispAll') s += c.living().reduce((t, f) => t + c.previewDamage(v, Math.floor((c.wisp?.hp || 0) * n / 100), f), 0);
          else if (op === 'brew') s += c.potions.length < c.slots ? 9 * n : 0;
          else if (op === 'relic') s += 30;
          else if (op === 'playAll') s += 7 * Math.min(12, c[x].filter((k) => PLAY_ALL[n][1](CARDS[k.id])).length);
          else if (op === 'dmgKill') { const d = c.previewDamage(v, n, foe); s += d + (d >= foe.hp + foe.block ? 20 : 0); }
          else if (op === 'dmgPer') { const d = c.previewDamage(v, n * c[x].length, foe); s += d + (d >= foe.hp + foe.block ? 12 : 0); }
          else if (op === 'dmgIntent') { const it = c.intentView(foe); s += it.frozen ? 0 : c.previewDamage(v, it.atk * it.times, foe); }
          else if (op === 'recall' || op === 'playTop') s += 6 * n;
          else if (op === 'blockMissing') s += Math.min(Math.floor((c.player.maxHp - c.player.hp) * n / 100), Math.max(0, incoming - c.player.block)) * 1.4;
          else if (op === 'doubleMarks') s += (foe.st.burn + foe.st.oil) * 1.6 + foe.st.wet + foe.st.chill;
          else if (op === 'dmgAll' || op === 'leechAll') s += (op === 'dmgAll' ? x || 1 : 1) * c.living().reduce((t, f) => t + c.previewDamage(v, n, f) + ((v.el === 'fire' || v.el === 'storm') ? f.st.oil * 5 : 0), 0);
          else if (op === 'oil') s += n * (foe.st.burn ? 5 : 2.2);
          else if (op === 'oilAll') s += n * 2.2 * c.living().length;
          else if (op === 'wet' || op === 'chill') s += n * 1.5 + ((op === 'wet' ? foe.st.chill : foe.st.wet) && !foe.st.frozen ? 10 : 0)
            + (op === 'wet' && !foe.st.wet && c.hand.some((o) => o !== card && CARDS[o.id].el === 'storm' && CARDS[o.id].type === 'attack' && c.costOf(o) + c.costOf(card) <= c.energy) ? 9 : 0); // wet first, then the lightning
          else if (op === 'wetAll' || op === 'chillAll') s += n * 1.5 * c.living().length;
          else if (op === 'freeze' || op === 'stun') { const it = c.intentView(foe); s += foe.st.frozen || foe.st.stun || foe.steady ? 0 : 6 + it.atk * it.times; }
          else if (op === 'stunAll') s += c.living().reduce((t, f) => { const it = c.intentView(f); return t + (f.st.frozen || f.st.stun || f.steady ? 0 : 4 + it.atk * it.times); }, 0);
          else if (op === 'poison') s += n * 4;
          else if (op === 'poisonAll') s += n * 4 * c.living().length;
          else if (op === 'dmgBlock') s += c.player.block;
          else if (op === 'dmgPerBurn') s += foe.st.burn * n;
          else if (op === 'block') s += Math.min(n + c.mod('block', v), Math.max(0, incoming - c.player.block)) * 1.4;
          else if (op === 'burn') s += n * 1.6 + foe.st.oil * 5;
          else if (op === 'burnAll') s += n * 1.6 * c.living().length;
          else if (op === 'doubleBurn') s += foe.st.burn * 1.6;
          else if (op === 'vuln' || op === 'weak') s += 4 * n;
          else if (op === 'weakAll') s += 3 * n * c.living().length;
          else if (op === 'str') s += 7 * n;
          else if (op === 'draw') s += 3 * n;
          else if (op === 'energy') s += 5 * n;
          else if (op === 'heal') s += Math.min(n, c.player.maxHp - c.player.hp);
          else if (op === 'power') s += 9;
          else if (op === 'shave') s += c.living().reduce((t, f) => t + f.hp * n / 100, 0);
          else if (op === 'dmgRandom') s += n * (x || 1);
          else if (op === 'dmgAllPerHand') s += n * (c.hand.length - 1) * c.living().length;
          else if (op === 'delay') s += 14;
          else if (op === 'empowerHand') s += n * c.hand.filter((h) => CARDS[h.id].type === 'attack').length;
          else if (op === 'discount' || op === 'keepHand') s += 2;
          else if (op === 'selfDmg') s -= n * (c.player.hp < 25 ? 4 : 1.2);
        }
        s /= Math.max(0.5, v.x ? 1 : c.costOf(card));
        // Powers go down first, the cheapest first: a free one always, a paid one in a long fight unless the blow coming would kill.
        if (v.type === 'power' && (c.costOf(card) === 0 || (incoming < c.player.hp + c.player.block && c.living().reduce((t, f) => t + f.hp, 0) >= LONG_FIGHT))) s += 1000 - c.costOf(card) * 100;
        if (s > 0 && (v.target === 'enemy' || ti === c.living()[0].who)) out.push({ i, target: ti, choice: ci, score: s, card: v.name + (v.choose ? `: ${v.choose[ci][0]}` : ''), on: v.target === 'enemy' ? foe.name : '' });
      }));
    });
  }
  return out.sort((a, b) => b.score - a.score);
}
// When the built-in player reaches for the belt: the potion it would use now, or -1. Its rule:
//   a healing potion as soon as it would not be wasted and the hero is at 60% health or less;
//   the others at the start of a fight against a warden, a herald or the King, or whenever the belt is
//   full (a full belt cannot take the next bottle found), or when the hero is at half health or less,
//   or when what the foes are about to do would kill.
export function botPotion(c) {
  if (c.over) return -1;
  const p = c.player, full = c.potions.length >= c.slots;
  const heal = c.potions.findIndex((k) => POTIONS[k].heals && p.maxHp - p.hp >= POTIONS[k].heals);
  if (heal >= 0 && (p.hp <= p.maxHp * 0.6 || full)) return heal;
  const other = c.potions.findIndex((k) => !POTIONS[k].heals && !POTIONS[k].passive);
  if (other < 0) return -1;
  const big = c.foes.some((f) => f.def.elite || f.def.boss), coming = c.living().reduce((s, f) => { const v = c.intentView(f); return s + (v.frozen ? 0 : v.atk * v.times); }, 0);
  return (c.turn === 1 && big) || full || p.hp <= p.maxHp * 0.5 || coming >= p.hp + p.block ? other : -1;
}
export function botTurn(c) {
  for (let guard = 60; !c.over && guard > 0; guard--) { const m = rankMoves(c)[0]; if (!m) break; c.playCard(m.i, m.target, m.choice); }
  if (!c.over) c.endTurn();
}

export const ALL_CARD_IDS = Object.keys(CARDS);
