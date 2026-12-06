// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// The auto-player: a whole journey, or one battle, played without a person. It shares every rule with
// the game (world.js, combat.js); only the choices are its own, and those can be handed to a `policy`:
//   policy.move(combat, moves)          -> one of `moves` (rankMoves, best first), or null to end the turn
//   policy.pickCard(cards, run, plain)  -> index of the reward card to take, or -1 (plain is the built-in answer)
// Every decision and its result goes to `log(event)`, so a run can be read back and counted:
//   fight, turn, play { card, on, cost, dmg, block, drew, killed }, fought, offer, visit, end.
// tools/autoplay.mjs runs many of these and reports on heroes, cards and foes; test/sim.mjs uses it as a check.

import { Rng } from './util.js';
import { CARDS, HEROES, EVENTS, STARTER_DECK, cardView, rollCards, rollRelics, heraldDef } from './data.js';
import { Combat, rankMoves, botPotion } from './combat.js';
import * as World from './world.js';

const { W, H, idx } = World;
export const cardKey = (c) => c.id + (c.up ? '+' : '') + (c.ench ? '~' + c.ench : '');
const ownedRelicsOf = (h) => [...h.relics, ...h.pack];

// Play one battle to its end. Each play is measured by what changed while it resolved.
export async function fightOut(c, policy = {}, log = () => {}) {
  const sum = () => c.foes.reduce((s, f) => s + (f.alive ? f.hp + f.block : 0), 0);
  for (let turns = 0; !c.over && turns < 200; turns++) {
    log({ t: 'turn', n: c.turn, hp: c.player.hp, block: c.player.block, energy: c.energy, hand: c.hand.map(cardKey), foes: c.living().map((f) => `${f.key} ${f.hp}`) });
    for (let guard = 60; !c.over && guard > 0; guard--) {
      const k = botPotion(c);
      if (k >= 0) { log({ t: 'potion', key: c.potions[k] }); c.usePotion(k); continue; }
      const moves = rankMoves(c), m = policy.move ? await policy.move(c, moves) : moves[0];
      if (!m) break;
      const card = c.hand[m.i], before = { foes: sum(), block: c.player.block, hand: c.hand.length, energy: c.energy, alive: c.living().length };
      c.playCard(m.i, m.target, m.choice);
      log({ t: 'play', card: cardKey(card), on: m.on, cost: Math.max(0, before.energy - c.energy), dmg: Math.max(0, before.foes - sum()), block: Math.max(0, c.player.block - before.block), drew: Math.max(0, c.hand.length - before.hand + 1), killed: before.alive - c.living().length });
    }
    if (!c.over) c.endTurn();
  }
}

// A whole journey. Returns how it ended and what the hero had become.
export async function journey(seed, cls = 'ember', { policy = {}, log = () => {}, tally = null, maxDays = 400 } = {}) {
  const run = World.newRun(seed, cls), h = run.hero, rng = new Rng(seed + 99), START = HEROES[cls].deck;
  let killer = '';
  const power = () => Math.max(0, h.deck.length - 10) + h.deck.filter((c) => c.up).length * 1.5 + (h.relics.length - 1) * 2.5;
  // dare a guard when healthy enough and strong enough for its tier and for the rank of its land
  const ready = (o, slack) => { const tier = World.guardTier(o), rank = World.rankOf(run, o); return h.hp >= h.maxHp * [0, 0.3, 0.5, 0.6, 0.75, 0.85][tier] - slack * 8 && power() + slack * 4 >= [0, 0, 5, 12, 17, 24][tier] + rank * 8 + (tier >= 4 && o.kind !== 'rival' ? 45 : 0); }; // wardens, heralds and the King last: they are a hundred times the fight
  const fight = async (o) => {
    const c = new Combat({ hero: h, foes: o.kind === 'rival' ? [heraldDef(o)] : o.group, rng: new Rng(seed ^ (o.id * 7919) ^ (run.day * 104729)), week: run.week, rank: World.rankOf(run, o) });
    const hp0 = h.hp, where = World.biomeAt(run.world, o.x, o.y);
    log({ t: 'fight', day: run.day, kind: o.kind, where, foes: c.foes.map((f) => f.key), rank: World.rankOf(run, o), hp: h.hp, maxHp: h.maxHp, deck: h.deck.length });
    await fightOut(c, policy, log);
    log({ t: 'fought', result: c.over, turns: c.turn, lost: hp0 - c.player.hp, kind: o.kind, where, tier: World.guardTier(o) });
    run.stats.fights++;
    if (tally) { const t = (tally[World.guardTier(o)] ||= { n: 0, lost: 0, died: 0, week: 0 }); t.n++; t.week += run.week; if (c.over === 'lose') t.died++; else t.lost += h.hp - c.player.hp; }
    if (c.over !== 'win') { h.hp = 0; killer = // lost, or still fighting after 200 turns: the hero is worn down
      `${o.kind}${o.kind === 'rival' ? ' L' + o.level : ''} in ${World.biomeAt(run.world, o.x, o.y)}`; return false; }
    h.hp = c.player.hp; h.gold += c.bounty; World.afterWin(run, o); World.takeSpoils(run, c); World.drinkIfHurt(run); World.potionDrop(run);
    World.gainXp(run, World.xpFor(o));
    while (h.pending > 0) { const k = World.skillChoices(run)[0]; if (k) World.applySkill(run, k); h.pending--; }
    h.gains.length = 0;
    const tier = World.guardTier(o);
    o.group = null;
    if (o.kind === 'citadel') return true;
    h.gold += World.fightGold(run, tier);
    if (o.kind === 'lair') gain(rollRelics(run.rng, 3, World.ownedRelics(h), { warden: true })[0]);
    const cards = World.fightCards(run, tier).sort((a, b) => 'cur'.indexOf(CARDS[b.id].rarity[0]) - 'cur'.indexOf(CARDS[a.id].rarity[0]));
    const plain = h.deck.length < 14 || (h.deck.length < 20 && CARDS[cards[0].id].rarity !== 'common') ? 0 : -1;
    const pick = policy.pickCard ? await policy.pickCard(cards, run, plain) : plain;
    log({ t: 'offer', offered: cards.map(cardKey), took: pick >= 0 ? cardKey(cards[pick]) : null });
    if (pick >= 0) h.deck.push(cards[pick]);
    return true;
  };
  const upgrade = () => { const c = h.deck.find((x) => !x.up && CARDS[x.id].up && !STARTER_DECK.includes(x.id)) || h.deck.find((x) => !x.up && CARDS[x.id].up); if (c) c.up = true; };
  const gain = (id) => { if (id) World.gainRelic(run, id); };
  const visit = async (o) => { // mirrors main.js interact(), without the dialogs
    jumped = false;
    if (o.group && !(await fight(o))) return;
    log({ t: 'visit', day: run.day, kind: o.kind });
    const k = o.kind;
    if (k === 'stack') World.removeObject(run, o);
    else if (k === 'rival') { gain(o.relics.find((id) => !World.ownedRelics(h).includes(id))); World.removeObject(run, o); }
    else if (k === 'house') { const e = World.eventFor(run, EVENTS), opt = e.options.find(([, fx, need]) => (!need || h.gold >= need.gold) && !fx.some(([op]) => op.endsWith('Pick'))); if (opt) World.applyFx(run, opt[1]); o.used = true; }
    else if (k === 'lair') { World.enchantRandom(run, 1); h.sigils.push(o.key); World.removeObject(run, o); }
    else if (k === 'citadel') run.won = true;
    else if (k === 'chest') { if (h.deck.length < 16) h.deck.push(World.chestCards(run, o)[0]); else if (o.id % 2) { h.maxHp += 3; h.hp += 3; } else h.gold += World.chestGold(run, o); World.removeObject(run, o); }
    else if (k === 'camp') { if (h.hp < h.maxHp * 0.6) h.hp += World.campHeal(run); else upgrade(); o.used = true; }
    else if (k === 'forge') { upgrade(); o.used = true; }
    else if (k === 'purge') { const i = h.deck.findIndex((x) => x.id === 'slash' && !x.up); if (i >= 0) h.deck.splice(i, 1); o.used = true; }
    else if (k === 'mine') { o.owned = true; o.seized = false; }
    else if (k === 'altar') { gain(rollRelics(run.rng, 2, World.ownedRelics(h))[0]); o.used = true; }
    else if (k === 'tower') { World.reveal(run, o.x, o.y, 10); o.used = true; }
    else if (k === 'stone') { World.applyBoon(run, o.stat); o.used = true; }
    else if (k === 'circle') { World.enchantRandom(run, 1); o.used = true; }
    else if (k === 'archive') { h.deck.push(rollCards(run.rng, 1, { only: 'rare' })[0]); o.used = true; }
    else if (k === 'spring') { h.hp = Math.min(h.maxHp, h.hp + 10); h.mp = World.moveMax(run); o.at = run.week; }
    else if (k === 'keep') { if (run.keepRested !== run.week && h.hp < h.maxHp * 0.7) { h.hp = h.maxHp; run.keepRested = run.week; } if (run.mustered !== run.week) { upgrade(); run.mustered = run.week; } }
  };
  const wants = (o, slack) => {
    const k = o.kind;
    if (o.gone || o.used || !run.seen[idx(o.x, o.y)] || k === 'merchant') return false;
    if (o.group && !ready(o, slack)) return false;
    if (k === 'citadel') return h.sigils.length === World.SIGILS;
    if (k === 'gate') return false; // the bot walks
    if (k === 'spring') return o.at !== run.week && h.hp < h.maxHp * 0.8;
    if (k === 'keep') return (h.hp < h.maxHp * 0.5 && run.keepRested !== run.week) || (run.mustered !== run.week && run.week > 0 && Math.hypot(h.x - o.x, h.y - o.y) < 12);
    if (k === 'camp') return h.hp < h.maxHp * 0.6 || h.hp === h.maxHp;
    if (k === 'mine') return !o.owned;
    if (k === 'purge') return h.deck.some((x) => x.id === 'slash' && !x.up) && h.deck.length > 9;
    return true;
  };
  // a herald has a hundred times its health: caught by one, the plain player breaks away while it can afford the cut
  const dawn = async () => { World.endDay(run); const t = World.rivalsTurn(run); if (t.ambush && h.hp > 0) { if (h.hp > World.BREAK_AWAY + 10) { h.hp -= World.BREAK_AWAY; log({ t: 'fled', day: run.day }); } else await visit(t.ambush); } };
  let slack = 0, idle = 0, gated = 0, jumped = false;
  for (let step = 0; step < 9000 && h.hp > 0 && !run.won && run.day < maxDays; step++) {
    const cm = World.costMap(run);
    let best = null, bc = Infinity;
    for (const o of run.world.objects) {
      if (!wants(o, slack)) continue;
      const p = World.pathTo(run, cm, o.x, o.y);
      if (!p) continue;
      const end = p.steps[p.steps.length - 1], warden = World.zocOwner(run, end.x, end.y);
      if (warden && warden !== o && !ready(warden, slack)) continue; // do not blunder into a fight
      const c = end.cost + (o.group ? World.guardTier(o) * 6 : 0);
      if (c < bc) { bc = c; best = p; best.goal = o; }
    }
    if (best && bc > 30 && !jumped) { // a long ride: is there a waygate near here that opens on one near there?
      const gates = run.world.objects.filter((g) => g.kind === 'gate' && !g.gone && run.seen[idx(g.x, g.y)]), goal = best.goal;
      for (const g1 of gates) for (const g2 of gates) {
        if (g1 === g2 || !World.gateExit(run, g2)) continue;
        const p = World.pathTo(run, cm, g1.x, g1.y);
        if (!p) continue;
        const end = p.steps[p.steps.length - 1], w = World.zocOwner(run, end.x, end.y), c = end.cost + Math.hypot(g2.x - goal.x, g2.y - goal.y) * 1.3 + 4;
        if (!w && c < bc * 0.7) { bc = c / 0.7; best = p; best.tele = g2; }
      }
    }
    if (!best) { // nothing wanted in reach: explore the nearest edge of the fog
      for (let i = 0; i < W * H; i++) {
        if (cm.dist[i] === Infinity || cm.dist[i] >= bc || cm.dist[i] === 0) continue;
        const x = i % W, y = (i / W) | 0;
        const w = World.zocOwner(run, x, y);
        if (w && !ready(w, slack)) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => World.inside(x + dx, y + dy) && !run.seen[idx(x + dx, y + dy)])) { bc = cm.dist[i]; best = World.pathTo(run, cm, x, y); }
      }
    }
    if (!best) { await dawn(); if (++idle > 3) { slack++; idle = 0; } continue; } // rest, then dare more
    idle = 0;
    // walk as far as today allows, exactly as travel() does
    const mp0 = h.mp, steps = best.steps.filter((s) => s.cost <= mp0 + 1e-6);
    if (best.steps.length > 1 && steps.length < 2) { await dawn(); continue; }
    let stopped = null;
    for (let i = 1; i < steps.length; i++) {
      h.x = steps[i].x; h.y = steps[i].y; h.mp = mp0 - steps[i].cost; World.reveal(run);
      const o = World.objectAt(run, h.x, h.y);
      if (o && o.kind === 'gold') { h.gold += World.pileGold(run, o); World.removeObject(run, o); }
      stopped = World.zocOwner(run, h.x, h.y);
      if (stopped) break;
    }
    const here = World.objectAt(run, h.x, h.y);
    if (stopped) { if (ready(stopped, slack + 1)) await visit(stopped); else { await visit(stopped); } }
    else if (here && here.kind === 'chest') await visit(here);
    else if (steps.length === best.steps.length && best.tele) { const out = World.gateExit(run, best.tele); h.x = out.x; h.y = out.y; World.reveal(run); gated++; jumped = true; } // and no second gate until something has been visited
    else if (steps.length === best.steps.length && best.target) await visit(best.target);
    if (h.gold >= 140 && h.deck.length < 18) { h.gold -= 70; h.deck.push(rollCards(run.rng, 1, { rareBoost: 10 })[0]); } // stand-in for shopping
  }
  log({ t: 'end', won: !!run.won, dead: h.hp <= 0, day: run.day, killer });
  return { seed, cls, won: !!run.won, dead: h.hp <= 0, day: run.day, fights: run.stats.fights, sigils: h.sigils.length, gated, killer, level: h.level, hp: h.maxHp, stats: h.stats, power: power(), deck: h.deck.map(cardKey), relics: ownedRelicsOf(h) };
}

