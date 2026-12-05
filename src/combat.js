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

import { CARDS, FOES, cardView } from './data.js';

const newStatus = () => ({ str: 0, weak: 0, vuln: 0, burn: 0 });

export function attackDamage(base, src, dst) {
  let d = base + src.st.str;
  if (src.st.weak > 0) d *= 0.75;
  if (dst && dst.st.vuln > 0) d *= 1.5;
  return Math.max(0, Math.floor(d));
}

export class Combat {
  constructor({ hero, foes, rng, week = 0 }) {
    this.rng = rng;
    this.ev = [];
    this.turn = 0;
    this.over = null;
    this.energy = 0;
    this.relics = hero.relics || [];
    this.player = { who: 'player', hp: hero.hp, maxHp: hero.maxHp, block: 0, st: newStatus(), pw: {} };
    this.foes = foes.map((key, i) => {
      const f = FOES[key];
      const hp = Math.round(rng.range(f.hp[0], f.hp[1]) * (1 + 0.1 * week));
      const foe = { who: i, key, name: f.name, model: f.model, hp, maxHp: hp, block: 0, st: newStatus(), alive: true, step: f.fixedStart ? 0 : rng.int(f.pattern.length), enraged: false };
      foe.st.str = this.has('crown') ? 1 : 0;
      foe.intent = this.moveOf(foe);
      return foe;
    });
    let uid = 1;
    this.draw = rng.shuffle(hero.deck.map((c) => ({ uid: uid++, id: c.id, up: !!c.up })));
    this.nextUid = uid;
    this.hand = []; this.discard = []; this.exhaust = [];
    this.cardCount = this.draw.length;

    if (this.has('whetstone')) this.player.st.str += 1;
    if (this.has('tinshield')) this.player.block += 9;
    if (this.has('charm')) this.player.pw.thorns = 3;
    if (this.has('emberbag')) for (const f of this.foes) this.addStatus(f, 'burn', 3);
    this.startTurn();
  }

  has(relic) { return this.relics.includes(relic); }
  moveOf(foe) { const f = FOES[foe.key]; return f.moves[f.pattern[foe.step % f.pattern.length]]; }
  living() { return this.foes.filter((f) => f.alive); }
  emit(e) { this.ev.push(e); }
  take() { const e = this.ev; this.ev = []; return e; }

  // --- primitives -----------------------------------------------------------------------------
  addStatus(unit, key, n) {
    if (unit !== this.player && !unit.alive) return;
    unit.st[key] += n;
    this.emit({ t: 'status', who: unit.who, key, n, now: unit.st[key] });
  }

  addBlock(unit, n) {
    if (n <= 0) return;
    unit.block += n;
    this.emit({ t: 'block', who: unit.who, n, now: unit.block });
  }

  // Raw damage: block soaks it unless `pierce`. Returns HP actually lost.
  hurt(unit, amount, { pierce = false, src = null, kind = 'hit' } = {}) {
    if (this.over || amount <= 0 || (unit !== this.player && !unit.alive)) return 0;
    const soaked = pierce ? 0 : Math.min(unit.block, amount);
    unit.block -= soaked;
    const lost = Math.min(unit.hp, amount - soaked);
    unit.hp -= lost;
    this.emit({ t: 'dmg', who: unit.who, src, n: lost, soaked, hp: unit.hp, block: unit.block, kind });
    if (unit === this.player) {
      if (unit.hp <= 0) { this.over = 'lose'; this.emit({ t: 'lose' }); }
    } else {
      const def = FOES[unit.key];
      if (unit.hp <= 0) {
        unit.alive = false; unit.block = 0;
        this.emit({ t: 'die', who: unit.who });
        if (!this.living().length) { this.over = 'win'; this.emit({ t: 'win' }); }
      } else if (def.enrage && !unit.enraged && unit.hp <= unit.maxHp * def.enrage.at) {
        unit.enraged = true;
        this.emit({ t: 'enrage', who: unit.who });
        this.addStatus(unit, 'str', def.enrage.str);
      }
    }
    return lost;
  }

  // An attack: Strength, Weak and Vulnerable apply, Thorns answers.
  strike(src, dst, base) {
    if (this.over || (dst !== this.player && !dst.alive) || (src !== this.player && !src.alive)) return 0;
    this.emit({ t: 'swing', src: src.who, who: dst.who });
    const lost = this.hurt(dst, attackDamage(base, src, dst), { src: src.who });
    if (dst === this.player && this.player.pw.thorns && !this.over) this.hurt(src, this.player.pw.thorns, { src: 'player', kind: 'thorns' });
    if (src === this.player && this.player.pw.kindle && dst.alive) this.addStatus(dst, 'burn', this.player.pw.kindle);
    return lost;
  }

  drawCards(n) {
    for (let i = 0; i < n; i++) {
      if (!this.draw.length) {
        if (!this.discard.length) return;
        this.draw = this.rng.shuffle(this.discard); this.discard = [];
        this.emit({ t: 'shuffle' });
      }
      if (this.hand.length >= 10) return;
      const c = this.draw.pop();
      this.hand.push(c);
      this.emit({ t: 'draw', uid: c.uid });
    }
  }

  exhaustCard(card) {
    this.exhaust.push(card);
    this.emit({ t: 'exhaust', uid: card.uid });
    if (this.has('censer')) this.addBlock(this.player, 3);
  }

  // --- turns ----------------------------------------------------------------------------------
  startTurn() {
    const p = this.player;
    this.turn++;
    this.emit({ t: 'turn', n: this.turn });
    if (this.turn > 1 && !p.pw.stalwart) p.block = 0;
    this.energy = 3 + (this.has('crown') ? 1 : 0) + (this.turn === 1 && this.has('sunshard') ? 1 : 0);
    if (p.pw.fury) this.addStatus(p, 'str', p.pw.fury);
    if (p.pw.vigil) this.addBlock(p, p.pw.vigil);
    if (p.pw.ember) for (const f of this.living()) this.addStatus(f, 'burn', p.pw.ember);
    this.drawCards(5 + (p.pw.clarity || 0) + (this.turn === 1 && this.has('map') ? 2 : 0));
  }

  canPlay(card) {
    const v = cardView(card);
    return !this.over && !v.unplayable && v.cost <= this.energy;
  }

  playCard(handIndex, target = 0) {
    const card = this.hand[handIndex];
    if (!card || !this.canPlay(card)) return this.take();
    const v = cardView(card), p = this.player;
    let foe = this.foes[target];
    if (v.target === 'enemy' && (!foe || !foe.alive)) foe = this.living()[0];
    this.energy -= v.cost;
    this.hand.splice(handIndex, 1);
    this.emit({ t: 'play', uid: card.uid, id: card.id, type: v.type, target: foe ? foe.who : null });

    for (const [op, n, x] of v.fx) {
      if (this.over) break;
      if (op === 'dmg') for (let i = 0; i < (x || 1); i++) this.strike(p, foe, n);
      else if (op === 'dmgAll') for (const f of this.living()) this.strike(p, f, n);
      else if (op === 'dmgBlock') this.strike(p, foe, p.block);
      else if (op === 'dmgPerBurn') this.strike(p, foe, foe.st.burn * n);
      else if (op === 'leechAll') { let got = 0; for (const f of this.living()) got += this.strike(p, f, n); this.heal(p, got); }
      else if (op === 'selfDmg') this.hurt(p, n, { pierce: true, kind: 'self' });
      else if (op === 'block') this.addBlock(p, n);
      else if (op === 'burn') this.addStatus(foe, 'burn', n);
      else if (op === 'burnAll') for (const f of this.living()) this.addStatus(f, 'burn', n);
      else if (op === 'doubleBurn') { if (foe.st.burn) this.addStatus(foe, 'burn', foe.st.burn); }
      else if (op === 'vuln') this.addStatus(foe, 'vuln', n);
      else if (op === 'weak') this.addStatus(foe, 'weak', n);
      else if (op === 'weakAll') for (const f of this.living()) this.addStatus(f, 'weak', n);
      else if (op === 'str') this.addStatus(p, 'str', n);
      else if (op === 'draw') this.drawCards(n);
      else if (op === 'energy') { this.energy += n; this.emit({ t: 'energy', n }); }
      else if (op === 'heal') this.heal(p, n);
      else if (op === 'power') { p.pw[x] = (p.pw[x] || 0) + n; this.emit({ t: 'power', key: x, now: p.pw[x] }); }
      else throw new Error('unknown card op ' + op);
    }

    if (v.type === 'power') { this.cardCount--; this.emit({ t: 'consumed', uid: card.uid }); }
    else if (v.exhaust) this.exhaustCard(card);
    else this.discard.push(card);
    return this.take();
  }

  heal(unit, n) {
    const got = Math.min(n, unit.maxHp - unit.hp);
    if (got <= 0) return;
    unit.hp += got;
    this.emit({ t: 'heal', who: unit.who, n: got, hp: unit.hp });
  }

  tickBurn(unit) {
    if (unit.st.burn <= 0) return;
    this.hurt(unit, unit.st.burn, { pierce: true, kind: 'burn' });
    unit.st.burn--;
    this.emit({ t: 'status', who: unit.who, key: 'burn', n: -1, now: unit.st.burn });
  }

  fade(unit) {
    for (const k of ['weak', 'vuln']) if (unit.st[k] > 0) { unit.st[k]--; this.emit({ t: 'status', who: unit.who, key: k, n: -1, now: unit.st[k] }); }
  }

  endTurn() {
    if (this.over) return this.take();
    const p = this.player;
    this.emit({ t: 'endTurn' });
    for (const c of this.hand) { if (cardView(c).ethereal) this.exhaustCard(c); else this.discard.push(c); }
    this.hand = [];
    this.emit({ t: 'discardHand' });
    this.tickBurn(p);
    this.fade(p);

    for (const foe of this.foes) {
      if (this.over) break;
      if (!foe.alive) continue;
      foe.block = 0;
      this.tickBurn(foe);
      if (!foe.alive || this.over) continue;
      const m = foe.intent;
      this.emit({ t: 'foeMove', who: foe.who, name: m.n, atk: !!m.atk });
      if (m.block) this.addBlock(foe, m.block);
      if (m.str) this.addStatus(foe, 'str', m.str);
      if (m.strAll) for (const f of this.living()) this.addStatus(f, 'str', m.strAll);
      if (m.atk) for (let i = 0; i < (m.times || 1) && !this.over && foe.alive; i++) this.strike(foe, p, m.atk);
      if (this.over) break;
      if (m.heal && foe.alive) this.heal(foe, m.heal);
      if (m.weak) this.addStatus(p, 'weak', m.weak);
      if (m.vuln) this.addStatus(p, 'vuln', m.vuln);
      if (m.daze) for (let i = 0; i < m.daze; i++) {
        const junk = { uid: this.nextUid++, id: 'soot', up: false };
        this.discard.push(junk); this.cardCount++;
        this.emit({ t: 'junk', uid: junk.uid });
      }
      if (foe.alive) { this.fade(foe); foe.step++; foe.intent = this.moveOf(foe); }
    }
    if (!this.over) this.startTurn();
    return this.take();
  }

  // What a foe's intent will do right now, with modifiers applied (for the intent badge).
  intentView(foe) {
    const m = foe.intent;
    return {
      name: m.n, atk: m.atk ? attackDamage(m.atk, foe, this.player) : 0, times: m.times || 1,
      block: m.block || 0, buff: !!(m.str || m.strAll || m.heal), debuff: !!(m.weak || m.vuln || m.daze),
    };
  }

  cardsInPlay() { return this.draw.length + this.hand.length + this.discard.length + this.exhaust.length; }
}

// A plain greedy player, used by the tests and by nothing else: kill what can be killed,
// block when the incoming hit is big, otherwise spend energy on the best-looking card.
export function botTurn(c) {
  let guard = 60;
  while (!c.over && guard-- > 0) {
    const incoming = c.living().reduce((s, f) => { const v = c.intentView(f); return s + v.atk * v.times; }, 0);
    let best = -1, bestScore = 0, bestTarget = 0;
    c.hand.forEach((card, i) => {
      if (!c.canPlay(card)) return;
      const v = cardView(card);
      c.foes.forEach((foe, ti) => {
        if (!foe.alive) return;
        let s = 0.1;
        for (const [op, n, x] of v.fx) {
          if (op === 'dmg') { const d = attackDamage(n, c.player, foe) * (x || 1); s += d + (d >= foe.hp + foe.block ? 12 : 0); }
          else if (op === 'dmgAll' || op === 'leechAll') s += c.living().length * attackDamage(n, c.player, null);
          else if (op === 'dmgBlock') s += c.player.block;
          else if (op === 'dmgPerBurn') s += foe.st.burn * n;
          else if (op === 'block') s += Math.min(n, Math.max(0, incoming - c.player.block)) * 1.4;
          else if (op === 'burn') s += n * 1.6;
          else if (op === 'burnAll') s += n * 1.6 * c.living().length;
          else if (op === 'doubleBurn') s += foe.st.burn * 1.6;
          else if (op === 'vuln' || op === 'weak') s += 4 * n;
          else if (op === 'weakAll') s += 3 * n * c.living().length;
          else if (op === 'str') s += 7 * n;
          else if (op === 'draw') s += 3 * n;
          else if (op === 'energy') s += 5 * n;
          else if (op === 'heal') s += Math.min(n, c.player.maxHp - c.player.hp);
          else if (op === 'power') s += 9;
          else if (op === 'selfDmg') s -= n * (c.player.hp < 25 ? 4 : 1.2);
        }
        s /= Math.max(0.5, v.cost);
        if (s > bestScore) { bestScore = s; best = i; bestTarget = ti; }
      });
    });
    if (best < 0) break;
    c.playCard(best, bestTarget);
  }
  if (!c.over) c.endTurn();
}

export const ALL_CARD_IDS = Object.keys(CARDS);
