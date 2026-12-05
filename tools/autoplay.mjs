#!/usr/bin/env node
// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
//
// Auto-play: run journeys (or single battles) without a person, keep a log of every action the AI
// took, and report how heroes, cards, enchantments, relics and foes performed. For balancing.
//
//   node tools/autoplay.mjs                      40 journeys by the built-in player, a report on stdout
//   node tools/autoplay.mjs --runs 120 --hero dusk --seed 7
//   node tools/autoplay.mjs --log                also write every action to out/autoplay/<name>.jsonl
//   node tools/autoplay.mjs --arena --fights 80  battles only: mid-journey decks against every region's foes
//   node tools/autoplay.mjs --jev cards          a hosted choice model picks the reward cards
//   node tools/autoplay.mjs --arena --jev moves  ... or plays the battles, card by card
//
// --jev needs a decision-model file: { "url", "model", "api_key" | "api_key_env" } where api_key may be
// "!command" (its output is the key). Default: $LANTERN_DECISION_MODEL or
// ~/.bboxy450-harness/decision-model.json. The key is read at run time and never written anywhere.
// --calls N caps how many questions are asked (default 600); past it the built-in player answers.

import { mkdirSync, writeFileSync, readFileSync, appendFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Rng } from '../src/util.js';
import { CARDS, HEROES, BIOMES, RELICS, ENCHANTS, FOES, cardView, cardText, rollCards, rollEnchants } from '../src/data.js';
import { Combat } from '../src/combat.js';
import { journey, fightOut, cardKey } from '../src/auto.js';

const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const runs = +arg('runs', 40), seed0 = +arg('seed', 1), only = arg('hero', null), arena = !!arg('arena', false), fights = +arg('fights', 60), jevMode = arg('jev', null), cap = +arg('calls', 600);
const name = arg('name', `${arena ? 'arena' : 'journeys'}-${jevMode ? 'jev-' + jevMode : 'plain'}`), outDir = join(import.meta.dirname, '..', 'out', 'autoplay');
const plainText = (html) => html.replace(/<[^>]+>/g, '');
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '-'), f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-');

// --- the hosted choice model -------------------------------------------------------------------------
const jev = { calls: 0, failed: 0, ms: 0, tokens: 0, agreed: 0 };
let ask = null;
if (jevMode) {
  const file = process.env.LANTERN_DECISION_MODEL || join(homedir(), '.bboxy450-harness', 'decision-model.json'), cfg = JSON.parse(readFileSync(file, 'utf8'));
  const key = cfg.api_key_env ? process.env[cfg.api_key_env] : cfg.api_key?.startsWith('!') ? execSync(cfg.api_key.slice(1), { shell: '/bin/sh', encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() : cfg.api_key;
  if (!key) throw new Error(`${file}: no key`);
  // One question, a few named options, the state it is asked in. Resolves to the option's key, or null on any doubt.
  ask = async (instructions, state, criteria) => {
    if (jev.calls >= cap) return null;
    jev.calls++;
    const t = Date.now();
    try {
      const r = await fetch(cfg.url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ model: cfg.model || 'jev-1.14.0', state, questions: { q: { type: 'choice', instructions, criteria } } }) });
      const reply = await r.json(); jev.ms += Date.now() - t; jev.tokens += (reply.usage?.input_tokens || 0) + (reply.usage?.output_tokens || 0);
      const choice = reply.answers?.q?.choice;
      if (!r.ok || !(choice in criteria)) { jev.failed++; return null; }
      return choice;
    } catch { jev.failed++; return null; }
  };
}
const describe = (c) => { const v = cardView(c); return `${v.name} (${v.type}, ${v.x ? 'X' : v.cost} Energy${v.el ? ', ' + v.el : ''}): ${plainText(cardText(v))}`; };
const battleState = (c) => ({ turn: c.turn, energy: c.energy, hero: { hp: c.player.hp, maxHp: c.player.maxHp, block: c.player.block, ...Object.fromEntries(Object.entries(c.player.st).filter(([, n]) => n)) },
  foes: c.living().map((f) => { const it = c.intentView(f); return { name: f.name, hp: f.hp, block: f.block, next: it.frozen ? 'stunned, will do nothing' : [it.atk ? `attacks for ${it.atk}${it.times > 1 ? ' x' + it.times : ''}` : '', it.block ? `gains ${it.block} Block` : '', it.buff ? 'strengthens' : '', it.debuff ? 'hexes you' : ''].filter(Boolean).join(', '), ...Object.fromEntries(Object.entries(f.st).filter(([, n]) => n)) }; }),
  hand: c.hand.map((x) => cardView(x).name), drawPile: c.draw.length });
const policy = {};
if (jevMode === 'moves' || jevMode === 'both') policy.move = async (c, moves) => {
  if (!moves.length) return null;
  const seen = new Set(), top = moves.filter((m) => !seen.has(m.card + m.on) && seen.add(m.card + m.on)).slice(0, 5), criteria = {};
  top.forEach((m, k) => { const card = c.hand[m.i]; criteria['play' + k] = `Play ${m.card}${m.on ? ' on ' + m.on : ''} for ${c.costOf(card)} Energy. ${plainText(cardText(cardView(card)))}`; });
  criteria.end = 'End the turn now. Unspent Energy is lost; the foes then act.';
  const pick = await ask('You are playing a turn-based deck-building card battle. Win it and lose as little health as you can. Choose the single best next play. A dead foe does not attack. Block only helps against attacks coming this turn and is gone next turn.', battleState(c), criteria);
  if (pick === 'play0') jev.agreed++;
  return pick === 'end' ? null : pick ? top[+pick.slice(4)] : moves[0];
};
if (jevMode === 'cards' || jevMode === 'both') policy.pickCard = async (cards, run, plain) => {
  const h = run.hero, criteria = Object.fromEntries(cards.map((c, k) => ['take' + k, 'Add to the deck: ' + describe(c)]));
  criteria.skip = 'Take none of them: a small deck draws its best cards more often';
  const counts = {}; for (const c of h.deck) counts[cardView(c).name] = (counts[cardView(c).name] || 0) + 1;
  const pick = await ask('You are building a deck in a card-battle game over a long journey of about ninety fights that get harder. After a won fight you may add one card to your deck. Choose what makes the deck strongest for the fights ahead.', { hero: HEROES[h.cls].name, heroFavours: HEROES[h.cls].els, health: `${h.hp}/${h.maxHp}`, day: run.day, deckSize: h.deck.length, deck: counts, relics: h.relics.map((id) => RELICS[id].name + ': ' + RELICS[id].text) }, criteria);
  const mine = pick === 'skip' ? -1 : pick ? +pick.slice(4) : plain;
  if (mine === plain) jev.agreed++;
  return mine;
};

// --- counting what happened ----------------------------------------------------------------------------
const S = { cards: {}, heroes: {}, places: {}, kills: {}, ench: {}, relics: {}, results: [] };
const card = (id) => (S.cards[id] ||= { plays: 0, cost: 0, free: 0, dmg: 0, block: 0, drew: 0, kills: 0, offered: 0, taken: 0, decks: 0, wins: 0, by: {} });
const base = (key) => key.split('~')[0].replace('+', '');
let logFile = null;
if (arg('log', false)) { mkdirSync(outDir, { recursive: true }); logFile = join(outDir, name + '.jsonl'); writeFileSync(logFile, ''); }
const logger = (tag) => { let buf = []; return { log(e) {
  if (e.t === 'play') { const k = card(base(e.card)); k.plays++; k.cost += e.cost; if (!e.cost) k.free++; k.dmg += e.dmg; k.block += e.block; k.drew += e.drew; k.kills += e.killed; }
  else if (e.t === 'offer') { for (const o of e.offered) card(base(o)).offered++; if (e.took) card(base(e.took)).taken++; }
  else if (e.t === 'fought') { const p = (S.places[`${e.where} ${e.kind === 'lair' ? 'warden' : e.kind === 'citadel' ? 'King' : e.kind === 'rival' ? 'herald' : 'foes'}`] ||= { n: 0, lost: 0, died: 0, turns: 0 }); p.n++; p.turns += e.turns; if (e.result === 'lose') p.died++; else p.lost += e.lost; }
  if (logFile) { buf.push(JSON.stringify({ run: tag, ...e })); if (buf.length > 400 || e.t === 'end') { appendFileSync(logFile, buf.join('\n') + '\n'); buf = []; } }
} }; };
const finish = (r) => {
  S.results.push(r);
  const h = (S.heroes[r.cls] ||= { n: 0, won: 0, days: 0, fights: 0, sigils: 0 }); h.n++; h.sigils += r.sigils; if (r.won) { h.won++; h.days += r.day; h.fights += r.fights; }
  if (r.killer) S.kills[r.killer] = (S.kills[r.killer] || 0) + 1;
  for (const id of new Set(r.deck.map(base))) { const k = card(id); k.decks++; k.by[r.cls] = (k.by[r.cls] || 0) + 1; if (r.won) k.wins++; }
  for (const e of new Set(r.deck.filter((k) => k.includes('~')).map((k) => k.split('~')[1]))) { const x = (S.ench[e] ||= { decks: 0, wins: 0 }); x.decks++; if (r.won) x.wins++; }
  for (const id of r.relics) { const x = (S.relics[id] ||= { decks: 0, wins: 0 }); x.decks++; if (r.won) x.wins++; }
};

// --- running -------------------------------------------------------------------------------------------
const classes = only ? [only] : Object.keys(HEROES), t0 = Date.now();
if (arena) { // one battle at a time: a deck a hero might hold mid-journey, against a region's foes at that region's rank
  for (let k = 0; k < fights; k++) {
    const rng = new Rng(seed0 * 7919 + k), cls = classes[k % classes.length], who = HEROES[cls], land = rng.pick(Object.keys(BIOMES).filter((b) => b !== 'vale')), B = BIOMES[land];
    const deck = [...who.deck.map((id) => ({ id, up: rng.chance(0.4) })), ...rollCards(rng, 9, { lean: who.els, rareBoost: 8, upChance: 0.4 })];
    for (const c of deck) if (rng.chance(0.25)) { const e = rollEnchants(rng, c, 1)[0]; if (e) c.ench = e; }
    const hero = { cls, hp: who.hp + 30, maxHp: who.hp + 30, relics: [who.relic], deck, stats: { atk: 2 + B.rank, def: 2 + B.rank, lore: 1 + B.rank }, skills: {} };
    const c = new Combat({ hero, foes: rng.pick(B.groups), rng: new Rng(seed0 * 104729 + k), week: 2 + B.rank, rank: B.rank }), { log } = logger(`${cls}#${k}`);
    log({ t: 'fight', kind: 'stack', where: land, foes: c.foes.map((f) => f.key), hp: hero.hp, deck: deck.length });
    await fightOut(c, policy, log);
    log({ t: 'fought', result: c.over, turns: c.turn, lost: hero.hp - c.player.hp, kind: 'stack', where: land }); log({ t: 'end' });
    finish({ cls, won: c.over === 'win', dead: c.over !== 'win', day: 0, fights: 1, sigils: 0, killer: c.over === 'win' ? '' : `foes in ${land}`, deck: deck.map(cardKey), relics: hero.relics, left: c.player.hp / hero.maxHp });
    process.stderr.write(`\r${k + 1}/${fights} fights`);
  }
} else {
  for (let k = 0; k < runs; k++) {
    const cls = classes[k % classes.length], seed = (seed0 + k) * 101;
    finish(await journey(seed, cls, { policy, log: logger(`${cls}#${seed}`).log }));
    process.stderr.write(`\r${k + 1}/${runs} journeys`);
  }
}
process.stderr.write('\r' + ' '.repeat(30) + '\r');

// --- the report ------------------------------------------------------------------------------------------
const R = S.results, wins = R.filter((r) => r.won).length, rate = wins / R.length, out = [];
const table = (head, rows) => { out.push('', '| ' + head.join(' | ') + ' |', '|' + head.map(() => ' --- ').join('|') + '|', ...rows.map((r) => '| ' + r.join(' | ') + ' |')); };
out.push(`# Auto-play: ${name}`, '', `${R.length} ${arena ? 'battles' : 'journeys'}, seeds from ${seed0}, ${((Date.now() - t0) / 1000).toFixed(0)} s. Won **${wins}** (${pct(wins, R.length)}).`);
if (jevMode) out.push('', `Choice model: ${jev.calls} questions asked (cap ${cap}), ${jev.failed} unanswered, ${jev.calls ? Math.round(jev.ms / jev.calls) : 0} ms each, ${jev.tokens} tokens in all. It chose what the built-in player would have ${pct(jev.agreed, jev.calls - jev.failed)} of the time.`);
out.push('', '## Heroes');
table(['Hero', arena ? 'Battles' : 'Journeys', 'Won', 'Rate', ...(arena ? ['Health left after a win'] : ['Days to win', 'Fights to win', 'Sigils broken'])], Object.entries(S.heroes).map(([k, h]) => [HEROES[k].name, h.n, h.won, pct(h.won, h.n),
  ...(arena ? [pct(R.filter((r) => r.cls === k && r.won).reduce((s, r) => s + r.left, 0), h.won)] : [f1(h.days / h.won), f1(h.fights / h.won), f1(h.sigils / h.n)])]));
if (Object.keys(S.kills).length) { out.push('', '## What ends a run'); table(['Killed by', 'Runs'], Object.entries(S.kills).sort((a, b) => b[1] - a[1]).slice(0, 12)); }
out.push('', '## Fights, by land');
table(['Where', 'Fights', 'Lost', 'Health lost in a win', 'Turns'], Object.entries(S.places).sort((a, b) => b[1].n - a[1].n).map(([k, p]) => [k, p.n, `${p.died} (${pct(p.died, p.n)})`, f1(p.lost / Math.max(1, p.n - p.died)), f1(p.turns / p.n)]));
const heroRate = Object.fromEntries(Object.entries(S.heroes).map(([k, h]) => [k, h.won / h.n]));
// `fair` is what the heroes who held the card win on average: a Storm card sits mostly in the Tidecaller's decks, and should be judged against her.
// A free play still uses a card of the hand, so it counts as half an Energy.
const rows = Object.entries(S.cards).filter(([id]) => CARDS[id] && CARDS[id].rarity !== 'status').map(([id, k]) => ({ id, ...k, value: (k.dmg + k.block) / Math.max(1, k.cost + k.free * 0.5), with: k.decks ? k.wins / k.decks : NaN, fair: k.decks ? Object.entries(k.by).reduce((s, [cls, n]) => s + n * heroRate[cls], 0) / k.decks : NaN }));
const line = (k) => [`${CARDS[k.id].name} (${CARDS[k.id].rarity[0].toUpperCase()}${CARDS[k.id].el ? ', ' + CARDS[k.id].el : ''})`, k.decks, pct(k.wins, k.decks), `${k.with >= k.fair ? '+' : ''}${Math.round((k.with - k.fair) * 100)}`, k.offered ? pct(k.taken, k.offered) : '-', k.plays, f1(k.dmg / k.plays), f1(k.block / k.plays), f1(k.value)];
const cols = ['Card', 'In decks', 'Won with', 'vs its heroes', 'Taken when offered', 'Plays', 'Damage a play', 'Block a play', 'Damage+Block per Energy'];
const enough = rows.filter((k) => k.decks >= Math.max(4, R.length / 12)).sort((a, b) => (b.with - b.fair) - (a.with - a.fair));
out.push('', '## Cards that win more than average', '', `"vs its heroes" is how much more often a deck holding the card won than the heroes who held it win on average (overall ${pct(wins, R.length)}). Cards found late sit in winning decks for that reason alone, and a power's worth does not show in damage or Block a play, so read the columns together.`);
table(cols, enough.slice(0, 15).map(line));
out.push('', '## Cards that win less than average'); table(cols, enough.slice(-15).reverse().map(line));
const played = rows.filter((k) => k.plays >= 20).sort((a, b) => b.value - a.value);
out.push('', '## Most and least done per Energy (cards played 20 times or more)'); table(cols, [...played.slice(0, 10), ...played.slice(-10)].map(line));
const never = Object.values(CARDS).filter((c) => !['status', 'starter', 'token'].includes(c.rarity) && !(S.cards[c.id]?.plays));
out.push('', `**Never played:** ${never.length ? never.map((c) => c.name).join(', ') : 'none'}.`);
const passed = rows.filter((k) => k.offered >= 8 && k.taken / k.offered < 0.1).map((k) => CARDS[k.id].name);
if (passed.length && policy.pickCard) // only a player that weighs the cards says anything by passing one over
  out.push('', `**Offered 8 times or more and almost never taken:** ${passed.join(', ')}.`);
const side = (title, data, nameOf) => { const e = Object.entries(data).filter(([, x]) => x.decks >= 3).sort((a, b) => b[1].wins / b[1].decks - a[1].wins / a[1].decks); if (e.length) { out.push('', `## ${title}`); table([title.split(' ')[0], 'In runs', 'Won', 'Rate'], e.map(([k, x]) => [nameOf(k), x.decks, x.wins, pct(x.wins, x.decks)])); } };
side('Enchantments carried', S.ench, (k) => ENCHANTS[k]?.name || k); if (!arena) side('Relics held', S.relics, (k) => RELICS[k]?.name || k);
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, name + '.md'), out.join('\n') + '\n');
writeFileSync(join(outDir, name + '.json'), JSON.stringify({ name, runs: R.length, wins, jev, heroes: S.heroes, kills: S.kills, places: S.places, cards: S.cards, ench: S.ench, relics: S.relics, results: R }));
console.log(out.join('\n'));
console.error(`\nwritten: out/autoplay/${name}.md, .json${logFile ? ' and the action log .jsonl' : ''}`);
