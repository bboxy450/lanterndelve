// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// The game loop and everything the player can do on the adventure map.

import { initGfx, gfx } from './gfx.js';
import { WorldView, SIGIL, STONE } from './worldview.js';
import { clamp } from './util.js';
import * as World from './world.js';
import { Battle } from './battle.js';
import { newRun, costMap, pathTo, objectAt, removeObject, reveal, endDay, zocOwner, threatName, moveMax, lean, fightGold, fightCards, pileGold, chestGold, chestCards, campHeal, guardTier, afterWin, mineIncome, removalPrice, GLOOM_WEEK, saveRun, loadRun, xpFor, gainXp, skillChoices, applySkill, build, applyFx, eventFor, transformOf, rivalsTurn, biomeAt, applyBoon, SIGILS, BIOME_KEYS, ownedRelics, swapRelic, gainRelic as takeRelic, KINDS, T, W, H, idx } from './world.js';
import { CARDS, RELICS, SLOTS, BIOMES, LOOKS, LAIRS, ELEMENTS, ENCHANTS, POTIONS, rollPotions, enchantsFor, rollEnchants, FOES, HEROES, HERALDS, BOONS, BUILDINGS, EVENTS, CARD_PRICE, rollCards, rollRelics, cardView, heraldDef, xpToNext } from './data.js';
import { $, el, icon, toast, modal, banner, encounter, sceneArt, foeLine, pickEnchant, potionEl, pickCard, pickRelic, pickHero, heroScreen, levelUpScreen, showCodex, showDeck, showTip, relicEl, cardEl, floatText, art } from './ui.js';
import { sfx, audio, unlockAudio, setMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const G = window.G = { run: null, view: null, battle: null, mode: 'title', lock: false, cm: null, fadeTo: 1, hoverKey: '' };

// Phones: lay the page out as if it were wider and let the browser scale it down, so the same
// interface fits. (Not tried on a real phone yet.)
function fitViewport() {
  const small = Math.min(screen.width, screen.height) < 700;
  document.querySelector('meta[name=viewport]').content = small ? `width=${screen.width > screen.height ? 1180 : 820}` : 'width=device-width,initial-scale=1';
}
fitViewport(); addEventListener('orientationchange', fitViewport);

initGfx($('#gl'));
gfx.fade = 0;

// --- screens ---------------------------------------------------------------------------------------
function fade(fn) { // dip to black, run fn, come back
  return new Promise((res) => { G.fadeTo = 0; G.onDark = () => { fn(); G.fadeTo = 1; res(); }; });
}

function backdrop() { // the title screen shows a whole lit map
  const run = newRun((Math.random() * 1e9) | 0);
  run.seen.fill(1);
  G.run = run; G.view = new WorldView(run);
  G.view.viewH = 21; G.view.follow = false; G.view.goal.set(W / 2, 0, H / 2); G.view.target.copy(G.view.goal);
}

const SAVE = 'lanternmarch-save';
const save = () => { try { if (G.mode === 'map' && G.run.hero.hp > 0 && !G.won) localStorage.setItem(SAVE, saveRun(G.run)); } catch { /* storage full or blocked: play on */ } };
const savedRun = () => { try { const s = localStorage.getItem(SAVE); return s ? loadRun(s) : null; } catch { return null; } };

function startRun(seed, loaded = null, cls = 'ember') {
  G.run = loaded || newRun(seed, cls); G.view = new WorldView(G.run); G.mode = 'map'; audio.mode = 'map'; G.lock = false; G.won = false;
  G.cm = costMap(G.run); entered(true);
  $('#title').classList.add('hidden'); $('#hud').classList.remove('hidden'); $('#mapbar').classList.remove('hidden'); $('#hint').classList.remove('hidden'); $('#minimap').classList.remove('hidden');
  hud();
  toast(loaded ? `Day ${G.run.day}. The march goes on.` : `Break the ${SIGILS} sigils, then face the Gloom King.`);
  save();
}

function hud() {
  const r = G.run, h = r.hero;
  $('#level').innerHTML = `${icon('star', '#c08aff', 3)}<span>Lv ${h.level}</span><div class="xpbar"><i style="width:${Math.min(100, h.xp / xpToNext(h.level) * 100)}%"></i></div>`;
  $('#hp').innerHTML = `${icon('heart', '#ff5a4a', 3)}<span>${h.hp}/${h.maxHp}</span>`;
  $('#gold').innerHTML = `${icon('coin', '#f2c14a', 3)}<span>${h.gold}</span>`;
  $('#day').innerHTML = `${icon('sun', '#ffd98a', 3)}<span>Day ${r.day}</span><small>week ${r.week + 1}</small>`;
  $('#move').innerHTML = `${icon('boot', '#6fb8ff', 3)}<div class="mpbar"><i style="width:${Math.max(0, h.mp / moveMax(r) * 100)}%"></i></div>`;
  $('#sigils').innerHTML = LAIRS.map((k) => `<span class="sigil ${h.sigils.includes(k) ? 'on' : ''}">${icon('gem', '#' + SIGIL[k].toString(16), 3)}</span>`).join('');
  minimap();
  $('#deck').innerHTML = `${icon('deck', '#9ad0ff', 3)}<span>${h.deck.length}</span>`;
  $('#codex').innerHTML = icon('book', '#c9a0ff', 3);
  $('#sound').innerHTML = icon(audio.muted ? 'mute' : 'sound', audio.muted ? '#7a7488' : '#e9e2d0', 3);
  const rel = $('#relics'); rel.innerHTML = '';
  for (const id of h.relics) rel.appendChild(relicEl(id));
  h.potions.forEach((key, i) => { const e = potionEl(key, POTIONS[key].anywhere ? '<div class="hint">Click to drink it now.</div>' : '<div class="hint">For a fight.</div>'); e.onclick = () => drink(i); rel.appendChild(e); });
}

// --- battles ---------------------------------------------------------------------------------------
function fight(o, title) {
  return new Promise((resolve) => {
    const r = G.run;
    const arena = o.kind === 'citadel' ? 'throne' : o.kind === 'lair' ? 'lair' : biomeAt(r.world, r.hero.x, r.hero.y);
    G.lock = true; showTip(null); G.view.showPath(null); sfx.fight();
    fade(() => {
      G.mode = 'battle'; audio.mode = 'battle';
      if (!r.stats.fights) toast('Drag a card onto a foe. Foes show what they will do next.');
      $('#mapbar').classList.add('hidden'); $('#hint').classList.add('hidden'); $('#minimap').classList.add('hidden');
      G.battle = new Battle({
        hero: r.hero, foes: o.kind === 'rival' ? [heraldDef(o)] : o.group, arena, week: r.week, rank: World.rankOf(r, o), seed: (r.seed ^ (o.id * 7919) ^ (r.day * 104729)) >>> 0, title,
        onEnd: (result, info) => {
          r.stats.fights++;
          fade(() => {
            G.battle.destroy(); G.battle = null; G.mode = 'map'; if (gfx.speed <= 8) gfx.speed = 1; audio.mode = 'map'; gfx.flash = 0;
            $('#mapbar').classList.remove('hidden'); $('#hint').classList.remove('hidden'); $('#minimap').classList.remove('hidden');
            if (result === 'win') {
              r.hero.hp = info.hp; r.hero.gold += info.gold; r.stats.gold += info.gold; afterWin(r, o);
              for (const id of World.takeSpoils(r, info.combat)) { toast(`Unearthed: ${RELICS[id].name}`); sfx.buff(); }
              if (G.auto) for (const k of World.drinkIfHurt(r)) { toast(`Drank a ${POTIONS[k].name}: +${POTIONS[k].heals} HP`); sfx.heal(); } // with Auto fights on, the belt is the player's to manage too
              const drop = World.potionDrop(r); if (drop) toast(`Found a potion: ${POTIONS[drop].name}`);
              G.view.syncVisibility();
            } else r.hero.hp = 0;
            hud();
          }).then(() => resolve(result));
        },
      });
      if (G.auto) G.battle.setAuto(true);
      G.battle.onAuto = setAutoFights; // the Auto button in a fight and the switch on the map are one setting
    });
  });
}

async function spoils(tier, { relic = false } = {}) {
  const r = G.run, h = r.hero;
  const gold = fightGold(r, tier);
  h.gold += gold; r.stats.gold += gold; sfx.coin(); hud();
  if (relic) await gainRelic(await pickRelic({ title: 'Spoils of the Warden', text: 'The sigil breaks and its light mends half your wounds. Choose a relic.', relics: rollRelics(r.rng, 3, ownedRelics(h), { warden: true }) }));
  const cards = fightCards(r, tier);
  const i = await pickCard({ title: 'Victory', text: `You found ${icon('coin', '#f2c14a', 2)} <b>${gold}</b> gold. Add a card to your deck?`, cards });
  if (i >= 0) { h.deck.push(cards[i]); toast(`${cardView(cards[i]).name} joins your deck.`); }
  hud();
}

async function gainRelic(id) {
  if (!id) return;
  const worn = takeRelic(G.run, id);
  G.view.syncVisibility();
  toast(worn ? `Relic: ${RELICS[id].name}` : `${RELICS[id].name} goes in your pack: the ${SLOTS[RELICS[id].slot][0].toLowerCase()} slot is full.`); sfx.buff(); hud();
}

function gameOver(won) {
  const r = G.run, h = r.hero;
  G.lock = true;
  localStorage.removeItem(SAVE);
  modal({
    title: won ? 'The Gloom lifts' : 'Your lantern goes dark',
    text: won ? 'The Gloom King is broken and the vale sees a dawn again.' : 'The vale stays in shadow. Another warden will take up the lantern.',
    build(p) { p.appendChild(el('div', 'stats', `<span>Hero</span><b>${HEROES[h.cls].name}, level ${h.level}</b><span>Days marched</span><b>${r.day}</b><span>Battles fought</span><b>${r.stats.fights}</b><span>Sigils broken</span><b>${h.sigils.length}/${SIGILS}</b><span>Cards in deck</span><b>${h.deck.length}</b><span>Gold gathered</span><b>${r.stats.gold}</b><span>Map seed</span><b>${r.seed}</b>`)); },
    buttons: [{ label: 'New Journey', value: 1 }],
  }).then(() => location.reload());
}

// Every level: a primary stat has already risen by itself; now choose one of two skills.
async function levelUps() {
  const r = G.run, h = r.hero;
  while (h.pending > 0) {
    sfx.win();
    const gain = h.gains.shift() || { level: h.level, stat: 'atk' };
    const key = await levelUpScreen(r, gain, skillChoices(r));
    if (key) applySkill(r, key);
    h.pending--; hud();
  }
}

function heroSheet() {
  const r = G.run, h = r.hero, by = {};
  for (const c of h.deck) { const e = CARDS[c.id].el || 'none'; by[e] = (by[e] || 0) + 1; }
  const mines = r.world.objects.filter((o) => o.kind === 'mine' && o.owned);
  const facts = () => `<span>Movement</span><b>${moveMax(r)} a day</b><span>Income</span><b>${mines.reduce((t, o) => t + mineIncome(o), 0) + 6 * h.skills.estates} gold a day</b><span>Deck</span><b>${h.deck.length} cards</b><span>Keep</span><b>${r.built.length ? r.built.map((b) => BUILDINGS[b].name).join(', ') : 'bare walls'}</b><span>Sigils</span><b>${h.sigils.length} of ${SIGILS}</b><span>Day</span><b>${r.day}, week ${r.week + 1}</b>`;
  // relics change hands only on the road, never in the middle of a fight
  return heroScreen(r, facts, G.mode === 'map' && !G.lock ? (id) => { swapRelic(r, id); G.view.syncVisibility(); sfx.click(); hud(); save(); } : null);
}

// A house: a short scene and a choice. Every option costs or risks something.
const FX_ICON = { gold: ['coin', '#f2c14a'], hp: ['heart', '#ff5a4a'], maxHp: ['heart', '#ff8ad0'], healHalf: ['heart', '#7de08a'], upRandom: ['up', '#7de08a'], upPick: ['up', '#7de08a'], relic: ['gem', '#c08aff'], xp: ['star', '#c08aff'], boon: ['star', '#f2c14a'],
  addCard: ['deck', '#9ad0ff'], addRarity: ['deck', '#9ad0ff'], dupPick: ['deck', '#9ad0ff'], transformPick: ['deck', '#c08aff'], removePick: ['x', '#9ad0ff'], gamble: ['coin', '#ff9a3a'], gambleHp: ['skull', '#ff5a4a'], gambleBoon: ['sword', '#ff9a3a'], endMove: ['hour', '#9a93a8'], reveal: ['eye', '#9ad0ff'], rivalLevel: ['skull', '#ff5a4a'] };
async function house(o, art, where) {
  const r = G.run, h = r.hero, e = eventFor(r, EVENTS);
  const fx = await encounter({ art, where, title: e.title, text: e.text, options: e.options.map(([label, effects, need]) => {
    const [head, ...rest] = label.split(': '), [ic, color] = FX_ICON[effects[effects.length - 1][0]] || ['gem', '#f2c14a'];
    const tail = rest.join(': ');
    return { label: head, detail: tail && tail[0].toUpperCase() + tail.slice(1), icon: ic, color, value: effects, disabled: !!need && h.gold < need.gold };
  }) });
  const said = [];
  for (const one of fx) {
    const op = one[0];
    if (op === 'upPick') { if (await upgradeOne(e.title, false)) said.push('a card is upgraded'); }
    else if (op === 'enchantPick') { if (await enchantOne(e.title, 'The work is quick.', false)) said.push('a card is enchanted'); }
    else if (op === 'removePick') { const i = await pickCard({ title: e.title, text: 'Which card?', cards: h.deck, skip: null, grid: true }); said.push(`${cardView(h.deck.splice(i, 1)[0]).name} is gone`); }
    else if (op === 'dupPick') { const i = await pickCard({ title: e.title, text: 'Which card is copied?', cards: h.deck, skip: null, grid: true }); h.deck.push({ ...h.deck[i] }); said.push(`a second ${cardView(h.deck[i]).name}`); }
    else if (op === 'transformPick') { const i = await pickCard({ title: e.title, text: 'Which card do you hand over?', cards: h.deck, skip: null, grid: true }); const was = cardView(h.deck[i]).name; h.deck[i] = transformOf(r, h.deck[i]); said.push(`${was} becomes ${cardView(h.deck[i]).name}`); }
    else for (const line of applyFx(r, [one])) { if (line.startsWith('relic:')) { G.view.syncVisibility(); toast(`Relic: ${RELICS[line.slice(6)].name}${r.hero.pack.includes(line.slice(6)) ? ' (in your pack)' : ''}`); sfx.buff(); } else said.push(line); }
  }
  if (said.length) toast(said.join(' · '));
  sfx.coin(); o.used = true; hud();
  await levelUps();
}

// Fight whatever guards `o`. Resolves true if the way is clear.
async function clearGuard(o, title) {
  if (!o.group) return true;
  const tier = guardTier(o);
  const result = await fight(o, title);
  if (result !== 'win') { gameOver(false); return false; }
  o.group = null;
  if (o.kind !== 'citadel') {
    const xp = xpFor(o); gainXp(G.run, xp); toast(`+${xp} experience`); hud();
    await spoils(tier, { relic: o.kind === 'lair' });
    await levelUps();
  }
  return true;
}

// --- visiting things ---------------------------------------------------------------------------------
const ROADSIDE = {
  vale: 'They have come down out of the dark to the edge of the lantern light, and they are not moving off the road.',
  mire: 'The water is still, and then it is not. Something has been waiting under the reeds.',
  barrow: 'The mounds are open. What was buried here did not stay buried, and it holds the path between the stones.',
  ash: 'Heat shimmers over the black ground. Shapes stand in it, and the ash does not settle on them.',
  frost: 'Tracks in the snow, circling. Whatever made them has stopped circling.',
  storm: 'The air tastes of metal. They wait on the open rock as if the lightning were on their side.',
  hollow: 'This close to the throne the Gloom does not send scouts. It sends what it trusts.',
};
const WARDENS = {
  broodmother: 'Webs hang between the drowned trees like sails. Something vast shifts its weight above them, and the sigil pulses in its nest.',
  colossus: 'A hill of old bones stands up. The sigil burns green behind its ribs where a heart would be.',
  ashdrake: 'The ground is glass here. A long shape uncoils from the smoke, and the sigil glows at its throat.',
  rimewyrm: 'The snow has a spine. It lifts a head rimed white, and the sigil is frozen into its brow.',
  tempest: 'She stands where the lightning lands and does not flinch. The sigil turns slowly over her open hand.',
};
async function interact(o, ambush = false) {
  const r = G.run, h = r.hero, k = o.kind, v = G.view;
  G.lock = true; showTip(null); v.showPath(null);
  const done = () => { G.cm = costMap(r); hud(); if (G.mode === 'map' && h.hp > 0 && !G.won) { G.lock = false; save(); } };
  const refresh = () => v.refreshObject(o);
  const land = biomeAt(r.world, o.x, o.y), where = BIOMES[land].name;
  // every place opens as a scene: `ask` shows it with its choices and resolves to the one taken
  const ask = (title, text, options, { what = k === 'stone' ? ['stone', STONE[o.stat]] : k, guards = [], note = '' } = {}) => encounter({ art: sceneArt(what, land, guards), where, title, text, note, options });
  const LEAVE = { label: 'Leave', icon: 'x', color: '#9a93a8', cls: 'stone', value: 0 };
  // Foes: who they are and what hurts them, then fight or give ground. Falling back puts you on the
  // tile you came from, so nobody slips past a guard by refusing the fight.
  const back = !ambush && G.back && World.canStand(r, G.back.x, G.back.y) && !zocOwner(r, G.back.x, G.back.y) ? G.back : null;
  const traits = (f) => `<b>${f.name}</b>${f.weak ? `, weak to ${ELEMENTS[f.weak].name}` : ''}${f.resist ? `, shrugs off ${ELEMENTS[f.resist].name}` : ''}`;
  const meet = async (title, text, foes, what, extra = '') => {
    const go = await ask(title, text, [{ label: ambush ? 'Stand and fight' : 'Fight', detail: `Threat: ${threatName(o)}`, icon: 'sword', color: '#ff8a70', cls: 'red', value: 1 },
      ...(back ? [{ ...LEAVE, label: 'Fall back', detail: 'Return to where you rode in from' }] : []),
      // a herald that catches you can be shaken off, at a price: it has a hundred times a hero's health, and it will come again
      ...(ambush ? [{ ...LEAVE, label: 'Break away', detail: `Lose ${World.BREAK_AWAY} HP and ride on. It will find you again.`, value: 'flee', disabled: h.hp <= World.BREAK_AWAY }] : [])], { what, note: foes.map(traits).join('<br>') + extra });
    if (go === 'flee') { h.hp -= World.BREAK_AWAY; sfx.hurt(); toast('You cut your way clear.'); return 0; }
    if (!go) { h.x = back.x; h.y = back.y; G.back = null; v.placeHero(h.x, h.y); entered(true); }
    return go;
  };
  if (o.used) { toast('Nothing more to find here.'); return done(); }

  if (k === 'rival') {
    const name = HERALDS[o.cls].name, loot = o.relics.filter((id) => !ownedRelics(h).includes(id)), def = heraldDef(o);
    if (!(await meet(name, ambush ? 'Hooves in the dark, then a lantern that burns the wrong colour. It has found you.' : 'A rider of the Gloom, with a lantern that burns the wrong colour. It has been gathering what you have not.', [def], ['rider', HERALDS[o.cls].look], `<br>Level <b>${o.level}</b>${o.relics.length ? ` · carries ${o.relics.map((id) => RELICS[id].name).join(', ')}` : ''}`))) return done();
    if (!(await clearGuard(o, name))) return;
    if (loot.length) await gainRelic(await pickRelic({ title: `Spoils of the ${name}`, text: 'It carried what it plundered. Take one.', relics: loot }));
    toast(`The ${name} is unhorsed for good.`);
    removeObject(r, o); refresh(); return done();
  }
  if (k === 'house') { await house(o, sceneArt('house', land), where); refresh(); return done(); }
  if (k === 'stack' || k === 'lair') {
    const lead = FOES[o.group.reduce((a, b) => (FOES[b].tier > FOES[a].tier ? b : a))];
    const pack = [...new Set(o.group)].map((f) => FOES[f]);
    if (!(await meet(k === 'lair' ? lead.name : pack.length > 1 ? `${lead.name} and company` : o.group.length > 1 ? `${lead.name}s` : lead.name, k === 'lair' ? WARDENS[o.key] : ROADSIDE[land], pack, lead.model, k === 'lair' ? `<br>Sigils broken: <b>${h.sigils.length} of ${SIGILS}</b>` : ''))) return done();
    if (!(await clearGuard(o, k === 'lair' ? lead.name : ''))) return;
    if (k === 'lair') { await enchantOne('The sigil breaks', 'Its light has nowhere to go, and settles on your deck.'); h.sigils.push(o.key); toast(`Sigil broken (${h.sigils.length}/${SIGILS}).`); if (h.sigils.length === SIGILS) toast('The Hollow Throne is unsealed!'); }
    removeObject(r, o); refresh(); return done();
  }
  if (k === 'citadel') {
    const left = SIGILS - h.sigils.length;
    const go = await ask('The Hollow Throne', left ? 'The gate is one slab of black glass. Sigil-light crawls across it and holds it shut.' : 'The seal is broken and the gate stands open. The Gloom King waits inside with his guard. There is no way back from this fight.',
      left ? [LEAVE] : [{ label: 'Enter', detail: 'Face the Gloom King', icon: 'skull', color: '#ff8a70', cls: 'red', value: 1 }, { ...LEAVE, label: 'Not yet' }], { what: 'king', note: left ? `Sealed. Break <b>${left}</b> more sigil${left > 1 ? 's' : ''}.` : '' });
    if (!go) return done();
    if (!(await clearGuard(o, 'The Gloom King'))) return;
    G.won = true; sfx.win(); gameOver(true); return;
  }
  if (o.group) { // guarded
    const go = await ask(KINDS[k].name, KINDS[k].tip, [{ label: 'Fight', detail: `Threat: ${threatName(o)}`, icon: 'sword', color: '#ff8a70', cls: 'red', value: 1 }, LEAVE], { guards: o.group, note: `Guarded by ${foeLine(o.group)}.` });
    if (!go) return done();
    if (!(await clearGuard(o))) return;
    refresh();
  }

  if (k === 'chest') {
    const gold = chestGold(r, o);
    const pick = await ask(o.rich ? 'Warded Chest' : 'Chest', 'Coins on top, something wrapped in cloth beneath, and a stoppered draught. Only one will survive the lid closing.', [
      { label: 'Take the gold', detail: `+${gold} gold`, icon: 'coin', value: 'gold' }, { label: 'Take the bundle', detail: 'Choose one of three cards', icon: 'deck', color: '#9ad0ff', value: 'card' }, { label: 'Drink the draught', detail: '+3 max HP', icon: 'heart', color: '#ff8ad0', value: 'hp' }]);
    if (pick === 'gold') { h.gold += gold; r.stats.gold += gold; sfx.coin(); } else if (pick === 'hp') { h.maxHp += 3; h.hp += 3; sfx.heal(); } else {
      const cards = chestCards(r, o);
      const i = await pickCard({ title: 'Chest', text: 'Choose one.', cards, skip: null });
      h.deck.push(cards[i]);
    }
    removeObject(r, o); refresh();
  } else if (k === 'camp') {
    const heal = campHeal(r);
    const go = await ask('Campfire', 'The embers will last one night. Rest, or work on your gear by the light?', [
      { label: 'Rest', detail: `Heal ${heal} HP`, icon: 'heart', color: '#7de08a', value: 'rest', disabled: heal <= 0 }, { label: 'Hone', detail: 'Upgrade a card', icon: 'up', color: '#7de08a', value: 'hone' }, { ...LEAVE, label: 'Save it' }]);
    if (go === 'rest') { h.hp += heal; o.used = true; sfx.heal(); refresh(); }
    else if (go === 'hone' && (await upgradeOne('Campfire'))) { o.used = true; refresh(); }
  } else if (k === 'forge') {
    if ((await ask('Rune Forge', 'The coals never went out. One working is left in it.', [{ label: 'Work the forge', detail: 'Upgrade a card', icon: 'up', color: '#ff9a3a', value: 1 }, LEAVE])) && (await upgradeOne('Rune Forge'))) { o.used = true; refresh(); }
  } else if (k === 'purge') {
    if (await ask('Still Pool', 'The water is clear to the bottom, and the bottom is a long way down. What sinks here stays sunk.', [{ label: 'Let a card sink', detail: 'Remove a card from your deck, for good', icon: 'drop', color: '#50d8ff', value: 1 }, LEAVE])) {
      const i = await pickCard({ title: 'Still Pool', text: 'Let one card sink beneath the water, for good.', cards: h.deck, skip: 'Leave', grid: true });
      if (i >= 0) { const [c] = h.deck.splice(i, 1); o.used = true; sfx.debuff(); toast(`${cardView(c).name} removed.`); refresh(); }
    }
  } else if (k === 'mine') {
    const pay = mineIncome(o);
    if (await ask('Gold Mine', o.owned ? 'Picks ring in the dark below. Your miners are hard at work.' : o.seized ? 'A herald drove your miners off. The shaft is quiet and the lamps are out.' : 'A shaft, a winch and a cold lamp. Whoever worked it left in a hurry.',
      o.owned ? [LEAVE] : [{ label: o.seized ? 'Take it back' : 'Claim the mine', detail: `+${pay} gold each dawn`, icon: 'coin', value: 1 }, LEAVE], { what: ['mine', o.owned ? 1 : undefined], note: o.owned ? `It pays <b>${pay}</b> gold each dawn.` : '' })) { o.owned = true; o.seized = false; sfx.coin(); toast(`Mine claimed: +${pay} gold each day.`); refresh(); }
  } else if (k === 'altar') {
    if (await ask('Relic Altar', 'Two things rest on the stone, lit from nowhere. The air says plainly that only one of them will let itself be lifted.', [{ label: 'Approach the altar', detail: 'Choose one of two relics', icon: 'gem', color: '#c08aff', value: 1 }, LEAVE])) {
      await gainRelic(await pickRelic({ title: 'Relic Altar', text: 'Two relics rest on the stone. One may leave with you.', relics: rollRelics(r.rng, 2, ownedRelics(h)) }));
      o.used = true; refresh();
    }
  } else if (k === 'circle') {
    if ((await ask('Rune Circle', 'Six stones lean in over a slab worn smooth. Lay a card on it and the stones remember a word, and write it there for good.', [{ label: 'Lay a card on the slab', detail: 'Enchant a card: choose one of three enchantments', icon: 'star', color: '#c08aff', value: 1 }, LEAVE])) && (await enchantOne('Rune Circle', 'The stones are listening.'))) { o.used = true; refresh(); }
  } else if (k === 'archive') {
    const cards = rollCards(r.rng, 3, { lean: lean(r), only: 'rare', enchChance: 0.5 }), i = await pickCard({ title: 'Sunken Archive', text: 'Three pages survived the damp. You can carry one out.', cards, skip: 'Leave them' });
    if (i >= 0) { h.deck.push(cards[i]); o.used = true; sfx.buff(); refresh(); }
  } else if (k === 'stone') {
    const [name, text] = BOONS[o.stat];
    if (await ask('Standing Stone', `Wardens long dead cut their craft into this stone. The runes are still warm. ${text}`, [{ label: 'Trace the runes', detail: `+1 ${name}, for good`, icon: BOONS[o.stat][2], value: 1 }, LEAVE])) { applyBoon(r, o.stat); o.used = true; sfx.buff(); toast(`+1 ${name}`); refresh(); }
  } else if (k === 'spring') {
    const dry = o.at === r.week, heal = Math.min(10, h.maxHp - h.hp);
    if (await ask('Moonwell', 'The water holds a moon that is not in the sky. It fills again each week.', [{ label: dry ? 'Dry until next week' : 'Drink', detail: `Heal ${heal} HP and ride on as if the day had just begun`, icon: 'drop', color: '#9fd8ff', value: 1, disabled: dry }, LEAVE])) { h.hp += heal; h.mp = moveMax(r); o.at = r.week; sfx.heal(); toast('The day starts over.'); }
  } else if (k === 'gate') {
    const others = r.world.objects.filter((g) => g.kind === 'gate' && g !== o && !g.gone && r.seen[idx(g.x, g.y)]);
    const to = await ask('Waygate', 'The arch hums. Through it, other skies. A gate only opens on gates you have already found.', [
      ...others.map((g) => ({ label: BIOMES[biomeAt(r.world, g.x, g.y)].name, detail: `Step through: ${Math.round(Math.hypot(g.x - o.x, g.y - o.y))} tiles away`, icon: 'star', color: '#7fe8ff', value: g })), LEAVE], { note: others.length ? '' : 'No other waygate found yet.' });
    if (to) { // arrive on the nearest open tile beside the far gate
      const spot = World.gateExit(r, to);
      if (spot) { sfx.buff(); await fade(() => { h.x = spot.x; h.y = spot.y; reveal(r); v.placeHero(h.x, h.y); v.syncVisibility(); v.follow = true; }); entered(); } else toast('The far side is blocked.');
    }
  } else if (k === 'tower') {
    if (await ask('Watchtower', 'The stair is sound and the brazier at the top still has oil. From up there the fog has edges.', [{ label: 'Climb the tower', detail: 'See the land for 9 tiles around', icon: 'eye', color: '#9ad0ff', value: 1 }, LEAVE])) { reveal(r, o.x, o.y, 9); o.used = true; v.syncVisibility(); sfx.buff(); toast('You see for miles.'); refresh(); }
  } else if (k === 'merchant') {
    if (await ask('Wandering Merchant', 'A cart with one good wheel and a lantern hung where a horse should be. "Everything has a price, warden. Some of it is even gold."', [{ label: 'See the wares', detail: 'Cards, relics, and a card removed for a fee', icon: 'coin', value: 1 }, LEAVE])) {
      o.shop ||= makeShop(1.0);
      await shop(o.shop, 'Wandering Merchant', 'Everything has a price, warden.');
    }
  } else if (k === 'keep') {
    for (;;) {
      const rested = r.keepRested === r.week;
      const a = await ask("Wardens' Keep", 'Home. The hearth is warm and the quartermaster is awake.', [
        { label: 'Rest', detail: rested ? 'Rested this week' : 'Heal fully, once a week', icon: 'heart', color: '#7de08a', value: 'rest', disabled: rested || h.hp >= h.maxHp },
        { label: 'Weekly muster', detail: r.mustered === r.week ? 'Mustered this week' : 'Upgrade a card, remove a card, or +4 max HP', icon: 'up', color: '#7de08a', value: 'muster', disabled: r.mustered === r.week },
        { label: 'Quartermaster', detail: 'Cards and relics, new stock every week', icon: 'coin', value: 'shop' }, { label: 'Buildings', detail: r.built.length ? r.built.map((x) => BUILDINGS[x].name).join(', ') : 'Raise a forge, a library, stables, an exchange', icon: 'stone', color: '#a8c070', value: 'works' }, LEAVE]);
      if (a === 'rest') { h.hp = h.maxHp; r.keepRested = r.week; sfx.heal(); hud(); }
      else if (a === 'muster') {
        const m = await ask('Weekly muster', 'Once a week the Keep can spare you one thing.', [{ label: 'Train', detail: 'Upgrade a card', icon: 'up', color: '#7de08a', value: 'up' }, { label: 'Drill', detail: 'Remove a card', icon: 'x', color: '#9ad0ff', value: 'cut' }, { label: 'Feast', detail: '+4 max HP', icon: 'heart', color: '#ff8ad0', value: 'hp' }, { ...LEAVE, label: 'Later' }]);
        let took = m === 'hp';
        if (m === 'hp') { h.maxHp += 4; h.hp += 4; sfx.heal(); }
        else if (m === 'up') took = await upgradeOne('Weekly muster');
        else if (m === 'cut') { const j = await pickCard({ title: 'Weekly muster', text: 'Choose a card to leave behind.', cards: h.deck, skip: 'Cancel', grid: true }); if (j >= 0) { h.deck.splice(j, 1); took = true; } }
        if (took) r.mustered = r.week;
        hud();
      } else if (a === 'shop') { r.shop ||= makeShop(0.9, 1); await shop(r.shop, 'Quartermaster', 'New stock arrives every week.'); }
      else if (a === 'works') await works();
      else break;
    }
  }
  done();
}

// Which region the hero stands in. Crossing a border is announced once.
function entered(quiet) {
  const land = biomeAt(G.run.world, G.run.hero.x, G.run.hero.y);
  if (land !== G.land && !quiet) { banner(BIOMES[land].name, '#' + LOOKS[land].mote[0].toString(16).padStart(6, '0')); sfx.buff(); }
  G.land = land;
}

// The minimap: what you have seen, by region, with what still matters marked on it.
const MARK = { keep: 0xf2c14a, citadel: 0xb264ff, stack: 0xff5a4a, rival: 0xff2a3a, gate: 0x7fe8ff, lair: 0xffffff };
function minimap() {
  const r = G.run, w = r.world, cv = $('#minimap canvas'), ctx = cv.getContext('2d'), img = ctx.createImageData(W, H), px = img.data;
  const put = (i, hex, k = 1) => { px[i * 4] = (hex >> 16 & 255) * k; px[i * 4 + 1] = (hex >> 8 & 255) * k; px[i * 4 + 2] = (hex & 255) * k; px[i * 4 + 3] = 255; };
  for (let i = 0; i < W * H; i++) {
    if (!r.seen[i]) { put(i, 0x0b0a12); continue; }
    const L = LOOKS[BIOME_KEYS[w.biome[i]]], t = w.type[i];
    put(i, t === T.WATER ? L.water[1] : t === T.ROCK ? L.ground[4][2] : t === T.ROAD ? L.ground[1][1] : L.map, t === T.TREES ? 0.7 : 1);
  }
  for (const o of w.objects) if (!o.gone && !o.used && r.seen[idx(o.x, o.y)] && o.kind !== 'gold') put(idx(o.x, o.y), o.kind === 'lair' ? SIGIL[o.key] : MARK[o.kind] ?? 0xffe9a0);
  if (Math.floor(gfx.time * 2) % 2) put(idx(r.hero.x, r.hero.y), 0xffffff); else put(idx(r.hero.x, r.hero.y), 0xffb060);
  ctx.putImageData(img, 0, 0);
  $('#minimap small').textContent = BIOMES[biomeAt(w, r.hero.x, r.hero.y)].name;
}

// The Keep's buildings: raise them with gold, then use what they offer.
async function works() {
  const r = G.run, h = r.hero;
  for (;;) {
    const a = await modal({ title: 'Buildings', text: `What the Keep can become. You have ${icon('coin', '#f2c14a', 2)} <b>${h.gold}</b>.`,
      build(p, close) {
        const g = el('div', 'build');
        for (const [key, b] of Object.entries(BUILDINGS)) {
          const has = r.built.includes(key);
          g.insertAdjacentHTML('beforeend', `<div><h4>${b.name}${has ? '' : ` · ${b.cost} gold`}</h4><span>${b.text}</span></div>`);
          const use = { forge: ['Temper (45)', h.gold < 45], library: [r.studied === r.week ? 'Studied this week' : 'Study', r.studied === r.week], exchange: ['Trade (25)', h.gold < 25], stables: ['Standing', true], scriptorium: ['Enchant (70)', h.gold < 70], apothecary: ['Buy potions', false] }[key];
          const btn = el('button', 'btn ' + (has ? 'stone' : ''), has ? use[0] : 'Build'); btn.disabled = has ? use[1] : h.gold < b.cost;
          btn.onclick = () => close([has ? 'use' : 'build', key]); g.appendChild(btn);
        }
        p.appendChild(g);
      }, buttons: [{ label: 'Back', cls: 'stone', value: null }] });
    if (!a) return;
    const [what, key] = a;
    if (what === 'build') { if (build(r, key)) { sfx.buff(); toast(`${BUILDINGS[key].name} built.`); } }
    else if (key === 'forge') { if (await upgradeOne('Forge')) { h.gold -= 45; sfx.coin(); } }
    else if (key === 'apothecary') { const keys = World.apothecary(r); r.brews.shelf ||= keys.map((k) => ({ key: k, price: POTIONS[k].price })); await potionShop('Apothecary', 'Three bottles on the shelf this week.', r.brews.shelf); }
    else if (key === 'scriptorium') { if (await enchantOne('Scriptorium', 'Seventy gold for the ink.')) { h.gold -= 70; sfx.coin(); } }
    else if (key === 'library') {
      const cards = rollCards(r.rng, 3, { lean: lean(r), rareBoost: 20 }), i = await pickCard({ title: 'Library', text: 'A week of reading. Keep one.', cards, skip: 'Not now' });
      if (i >= 0) { h.deck.push(cards[i]); r.studied = r.week; }
    } else if (key === 'exchange') {
      const i = await pickCard({ title: 'Exchange', text: 'Which card do you trade away?', cards: h.deck, skip: 'Cancel', grid: true });
      if (i >= 0) { const cards = rollCards(r.rng, 3, { lean: lean(r), only: CARDS[h.deck[i].id].rarity === 'starter' ? 'common' : CARDS[h.deck[i].id].rarity }), j = await pickCard({ title: 'Exchange', text: 'Take one in its place.', cards, skip: null }); h.deck[i] = cards[j]; h.gold -= 25; sfx.coin(); }
    }
    hud();
  }
}

// Pick one card of the deck and upgrade it. Resolves true if one was upgraded.
async function upgradeOne(title, canLeave = true) {
  const h = G.run.hero, list = h.deck.filter((c) => !c.up && CARDS[c.id].up);
  if (!list.length) { toast('Every card is already upgraded.'); return false; }
  const i = await pickCard({ title, text: 'Choose a card to upgrade.', cards: list.map((c) => ({ ...c, up: true })), skip: canLeave ? 'Leave' : null, grid: true });
  if (i < 0) return false;
  list[i].up = true; sfx.buff(); toast(`${cardView(list[i]).name} forged.`);
  return true;
}

// Enchant one card: choose the card, then one of three enchantments that fit it. Resolves true if done.
async function enchantOne(title, text, canLeave = true) {
  const r = G.run, list = r.hero.deck.filter((c) => enchantsFor(c).length);
  if (!list.length) { toast('Every card that can be enchanted already is.'); return false; }
  const i = await pickCard({ title, text: `${text} Choose a card to enchant.`, cards: list, skip: canLeave ? 'Leave' : null, grid: true });
  if (i < 0) return false;
  const k = await pickEnchant({ title, text: 'Three ways it could be written. Choose one: it is for good.', card: list[i], options: rollEnchants(r.rng, list[i], 3) });
  list[i].ench = k; sfx.buff(); toast(`${cardView(list[i]).name}: ${ENCHANTS[k].text}`);
  return true;
}

// Drinking on the map: only what works outside a fight.
function drink(i) {
  const h = G.run.hero, P = POTIONS[h.potions[i]];
  if (G.mode !== 'map' || G.lock) return;
  if (!P.anywhere) { toast(`${P.name} is for a fight.`); return; }
  if (h.hp >= h.maxHp) { toast('You are not hurt.'); return; }
  h.potions.splice(i, 1); h.hp = Math.min(h.maxHp, h.hp + P.heals); sfx.heal(); toast(`${P.name}: +${P.heals} HP`); hud(); save();
}
// Buy potions from a shelf of them: [{ key, price, sold }].
async function potionShop(title, text, shelf) {
  const h = G.run.hero;
  for (;;) {
    const room = World.potionRoom(h);
    const i = await modal({ title, text: `${text} You have ${icon('coin', '#f2c14a', 2)} <b>${h.gold}</b> and room for <b>${room}</b> more.`,
      build(p, close) { const row = el('div', 'row'); shelf.forEach((it, k) => { if (it.sold) return; const P = POTIONS[it.key], w = el('div', 'panel potionpick'); w.appendChild(potionEl(it.key).querySelector('img')); w.insertAdjacentHTML('beforeend', `<h4>${P.name}</h4><div>${P.text}</div><div class="price ${it.price > h.gold ? 'poor' : ''}">${icon('coin', it.price > h.gold ? '#ff5a4a' : '#f2c14a', 2)}${it.price}</div>`); w.onclick = () => close(k); row.appendChild(w); }); p.appendChild(row); },
      buttons: [{ label: 'Leave', cls: 'stone', value: -1 }] });
    if (i < 0) return;
    const it = shelf[i];
    if (it.price > h.gold) { toast('Not enough gold.'); continue; }
    if (room <= 0) { toast('Your belt is full.'); continue; }
    h.gold -= it.price; h.potions.push(it.key); it.sold = true; sfx.coin(); hud();
  }
}

function makeShop(mult, relics = 2) {
  const r = G.run;
  return {
    cards: rollCards(r.rng, 5, { rareBoost: 10, lean: lean(r), enchChance: 0.2 }).map((c) => ({ c, price: Math.round(CARD_PRICE[CARDS[c.id].rarity] * mult * (0.9 + r.rng.next() * 0.2) * (c.ench ? 1.4 : 1)) })),
    relics: rollRelics(r.rng, relics, ownedRelics(r.hero)).map((id) => ({ id, price: Math.round(180 * mult) })),
    removal: Math.round(75 * mult),
    potions: rollPotions(r.rng, 2).map((key) => ({ key, price: Math.round(POTIONS[key].price * mult) })),
  };
}

async function shop(s, title, text) {
  const h = G.run.hero;
  for (;;) {
    const pick = await modal({
      title, text: `${text} You have ${icon('coin', '#f2c14a', 2)} <b>${h.gold}</b>.`,
      build(p, close) {
        const row = el('div', 'cards'); row.style.setProperty('--cs', '0.9');
        const price = (n) => `<div class="price ${n > h.gold ? 'poor' : ''}">${icon('coin', n > h.gold ? '#ff5a4a' : '#f2c14a', 2)}${n}</div>`;
        s.cards.forEach((it, i) => { const w = el('div', 'pick' + (it.sold ? ' sold' : '')); w.appendChild(cardEl(it.c)); w.insertAdjacentHTML('beforeend', price(it.price)); w.onclick = () => close(['card', i]); row.appendChild(w); });
        p.appendChild(row);
        const row2 = el('div', 'row');
        s.relics.forEach((it, i) => {
          if (it.sold || ownedRelics(h).includes(it.id)) return;
          const rl = RELICS[it.id], w = el('div', 'panel relicpick', `<img src="${art(rl.art)}" alt=""><h4>${rl.name}</h4><div>${rl.text}</div>${price(it.price)}`);
          w.onclick = () => close(['relic', i]); row2.appendChild(w);
        });
        p.appendChild(row2);
      },
      buttons: [{ label: `Remove a card (${removalPrice(G.run, s.removal)})`, cls: 'stone', value: ['remove'], disabled: h.gold < removalPrice(G.run, s.removal) || s.removed }, ...((s.potions || []).some((x) => !x.sold) ? [{ label: 'Potions', cls: 'stone', value: ['potions'] }] : []), { label: 'Leave', cls: 'stone', value: null }],
    });
    if (!pick) return;
    if (pick[0] === 'potions') { await potionShop(title, 'Stoppered, labelled, and probably what the label says.', s.potions); continue; }
    const [what, i] = pick, it = what === 'card' ? s.cards[i] : what === 'relic' ? s.relics[i] : { price: removalPrice(G.run, s.removal) };
    if (it.price > h.gold) { toast('Not enough gold.'); continue; }
    if (what === 'card') { h.deck.push({ ...it.c }); it.sold = true; }
    else if (what === 'relic') { it.sold = true; await gainRelic(it.id); }
    else {
      const j = await pickCard({ title: 'Remove a card', cards: h.deck, skip: 'Cancel', grid: true });
      if (j < 0) continue;
      h.deck.splice(j, 1); s.removed = true; h.gold -= it.price; h.removals++; sfx.coin(); hud(); continue;
    }
    h.gold -= it.price; sfx.coin(); hud();
  }
}

// --- moving ------------------------------------------------------------------------------------------
function travel(path) {
  const r = G.run, h = r.hero, v = G.view;
  if (!path) return;
  if (path.steps.length === 1) { if (path.target) interact(path.target); return; }
  const mp0 = h.mp;
  const steps = path.steps.filter((s) => s.cost <= mp0 + 1e-6);
  if (steps.length < 2) { toast('No movement left. End the day.'); return; }
  const whole = steps.length === path.steps.length;
  G.lock = true; showTip(null);
  v.walkPath(steps, (i) => {
    const s = steps[i];
    h.x = s.x; h.y = s.y; h.mp = mp0 - s.cost;
    if (reveal(r)) v.syncVisibility();
    entered();
    if (i % 2) sfx.step();
    const o = objectAt(r, s.x, s.y);
    if (o && o.kind === 'gold') { const g = pileGold(r, o); h.gold += g; r.stats.gold += g; removeObject(r, o); v.refreshObject(o); sfx.coin(); const p = v.tileScreen(s.x, s.y, 0.8); floatText(`+${g}`, p.x, p.y, '#f2c14a'); }
    hud();
    G.back = zocOwner(r, s.x, s.y) ? steps[i - 1] : null; // where to fall back to, if this step ends beside foes
    return !G.back; // stepping next to foes ends the walk
  }, () => {
    v.showPath(null);
    const here = objectAt(r, h.x, h.y), foe = zocOwner(r, h.x, h.y);
    if (foe) return interact(foe);
    if (here && here.kind === 'chest') return interact(here);
    if (whole && path.target) return interact(path.target);
    G.cm = costMap(r); G.lock = false; hud(); save();
  });
}

function nextDay() {
  if (G.lock || G.mode !== 'map') return;
  const r = G.run, res = endDay(r);
  sfx.day(); gfx.fade = 0.25;
  toast(`Day ${r.day}${res.income ? ` · +${res.income} gold from mines` : ''}${res.drained ? ` · the Gloom takes ${res.drained} HP` : ''}`);
  if (res.newWeek) toast(r.week >= GLOOM_WEEK ? `Week ${r.week + 1}: the Gloom gnaws at you each dawn. End this.` : `Week ${r.week + 1}: the Gloom deepens and foes grow hardier. The Keep musters anew.`);
  // the heralds take their turn at dawn
  const t = rivalsTurn(r);
  for (const o of new Set(t.moved)) G.view.refreshObject(o);
  for (const line of t.news) toast(line);
  G.cm = costMap(r); hud(); save();
  if (t.ambush) { toast(`The ${HERALDS[t.ambush.cls].name} falls upon you!`); interact(t.ambush, true); }
}

// --- map input ---------------------------------------------------------------------------------------
function describe(o) {
  const k = KINDS[o.kind];
  let name = k.name, tip = k.tip, extra = '';
  if (o.kind === 'rival') { name = HERALDS[o.cls].name; extra = `<div class="threat" style="color:#ff5a4a">Level ${o.level}${o.relics.length ? ` · carries ${o.relics.length} relic${o.relics.length > 1 ? 's' : ''}` : ''}</div>`; return `<h4>${name}</h4>${tip}${extra}`; }
  if (o.kind === 'mine' && o.seized) extra += '<div class="threat" style="color:#ff5a4a">Seized by a herald. Ride back to reclaim it.</div>';
  if (o.kind === 'stack' || o.kind === 'lair') {
    const counts = {}; for (const f of o.group) counts[FOES[f].name] = (counts[FOES[f].name] || 0) + 1;
    name = o.kind === 'lair' ? FOES[o.key].name : Object.entries(counts).map(([n, c]) => (c > 1 ? `${c} ${n}s` : n)).join(' + ');
    extra = `<div class="threat" style="color:${['', '#7de08a', '#f2c14a', '#ff8a4a', '#c08aff', '#ff5a4a'][o.tier]}">Threat: ${threatName(o)}</div>`;
  } else if (o.group) extra = `<div class="threat" style="color:#ff8a4a">Guarded · ${threatName(o)}</div>`;
  if (o.kind === 'circle' && !o.used) extra += '<div class="threat" style="color:#c08aff">Enchants a card</div>';
  if (o.kind === 'stone') extra += `<div class="threat" style="color:#f2c14a">Teaches ${BOONS[o.stat][0]}</div>`;
  if (o.used) extra += '<div class="threat" style="color:#9a93a8">Already used</div>';
  if (o.kind === 'mine' && o.owned) extra += '<div class="threat" style="color:#6fb8ff">Yours</div>';
  if (o.kind === 'citadel') extra = `<div class="threat" style="color:#c08aff">Sigils ${G.run.hero.sigils.length}/${SIGILS}</div>`;
  return `<h4>${name}</h4>${tip}${extra}`;
}

function hoverAt(mx, my) {
  if (G.mode !== 'map' || G.lock || !G.cm) return null;
  const r = G.run, v = G.view;
  let o = v.pickObject(mx, my);
  const tile = o ? { x: o.x, y: o.y } : v.pick(mx, my);
  if (!tile || !r.seen[idx(tile.x, tile.y)]) { v.showPath(null); showTip(null); G.hoverPath = null; return null; }
  o ||= objectAt(r, tile.x, tile.y);
  const path = pathTo(r, G.cm, tile.x, tile.y);
  v.showPath(path, r.hero.mp); G.hoverPath = path;
  if (o && !o.gone) {
    let html = describe(o);
    if (path) { const c = path.steps[path.steps.length - 1].cost, days = Math.max(0, Math.ceil((c - r.hero.mp) / moveMax(r))); if (days > 0) html += `<div class="threat" style="color:#6fb8ff">${days + 1} days away</div>`; }
    else html += '<div class="threat" style="color:#9a93a8">No known way there</div>';
    showTip(html, mx, my);
  } else showTip(null);
  return path;
}

const gl = $('#gl');
let drag = null;
gl.addEventListener('pointerdown', (e) => { unlockAudio(); drag = { x: e.clientX, y: e.clientY, moved: false }; try { gl.setPointerCapture(e.pointerId); } catch { /* synthetic pointers cannot be captured */ } });
gl.addEventListener('pointermove', (e) => {
  if (G.mode !== 'map') return;
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.moved || Math.hypot(dx, dy) > 6) { G.view.pan(e.movementX, e.movementY); drag.moved = true; showTip(null); return; }
  }
  hoverAt(e.clientX, e.clientY);
});
gl.addEventListener('pointerup', (e) => {
  const d = drag; drag = null;
  if (G.mode !== 'map' || !d || d.moved || G.lock) return;
  const path = hoverAt(e.clientX, e.clientY);
  if (path) travel(path); else if (G.view.pick(e.clientX, e.clientY)) sfx.click();
});
gl.addEventListener('wheel', (e) => { e.preventDefault(); if (G.mode === 'map') G.view.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
gl.addEventListener('pointerleave', () => { showTip(null); });

const keys = new Set();
addEventListener('keydown', (e) => {
  unlockAudio();
  if (G.mode !== 'map' || $('#modal')) return;
  keys.add(e.key.toLowerCase());
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); nextDay(); }
  else if (e.key === 'c' || e.key === 'C') G.view.follow = true;
  else if (e.key === 'd' && e.shiftKey) showDeck('Your deck', G.run.hero.deck);
  else if (e.key === '+' || e.key === '=') G.view.zoom(0.85);
  else if (e.key === '-') G.view.zoom(1.18);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'wheel']) $('#minimap').addEventListener(ev, (e) => e.stopPropagation());
$('#minimap').onclick = (e) => { const c = $('#minimap canvas').getBoundingClientRect(); G.view.follow = false; G.view.centerOn(clamp(Math.floor((e.clientX - c.left) / c.width * W), 0, W - 1), clamp(Math.floor((e.clientY - c.top) / c.height * H), 0, H - 1)); };
// Auto fights: the same switch as the Auto button inside a battle, kept between visits.
function setAutoFights(on) { G.auto = on; try { localStorage.setItem('lanternmarch-auto', on ? '1' : '0'); } catch { /* play on */ } const b = $('#autofights'); b.textContent = `Auto fights: ${on ? 'on' : 'off'}`; b.classList.toggle('on', on); }
try { setAutoFights(localStorage.getItem('lanternmarch-auto') !== '0'); } catch { setAutoFights(true); } // on unless you have switched it off: the game is a deck you build and then watch fight
$('#autofights').onclick = () => { sfx.click(); setAutoFights(!G.auto); };
// A way to hand a journey to someone else: the whole state as one string (see the README).
G.dump = () => JSON.stringify({ version: 1, url: location.href, save: saveRun(G.run), auto: G.auto });
$('#endday').onclick = () => { sfx.click(); nextDay(); };
$('#center').onclick = () => { sfx.click(); G.view.follow = true; };
$('#deck').onclick = () => { sfx.click(); showDeck('Your deck', G.run.hero.deck); };
$('#level').onclick = () => { sfx.click(); heroSheet(); };
$('#sound').onclick = () => { unlockAudio(); setMuted(!audio.muted); hud(); };
$('#continue').onclick = () => { unlockAudio(); sfx.click(); const run = savedRun(); fade(() => startRun(0, run)); };
$('#newgame').onclick = async () => { unlockAudio(); sfx.click(); const cls = await pickHero(); if (!cls) return; const s = +params.get('seed') || (Math.random() * 1e9) | 0; fade(() => startRun(s, null, cls)); };
$('#codex').onclick = () => { sfx.click(); showCodex(); };
const tips = { level: ['Hero', 'Fights give experience. Each level raises a stat and teaches a skill. Click for your hero.'], hp: ['Health', 'Fall to zero and the journey ends. Each victory restores a little; camps and the Keep restore more. Days alone do not.'], gold: ['Gold', 'Spend it at the Keep and with merchants.'], day: ['Day', 'Each week foes grow hardier and the Keep offers a new muster. From the seventh week the Gloom drains you each dawn.'], move: ['Movement', 'How far you can still travel today. Roads are faster.'], sigils: ['Sigils', 'Defeat the three sigil wardens to unseal the Hollow Throne.'], deck: ['Deck', 'Click to look through your cards.'], codex: ['Elements', 'How Fire, Water, Oil, Frost and Storm react.'] };
for (const id in tips) { const e = $('#' + id); e.addEventListener('pointermove', (ev) => showTip(`<h4>${tips[id][0]}</h4>${tips[id][1]}`, ev.clientX, ev.clientY)); e.addEventListener('pointerleave', () => showTip(null)); }

// --- main loop ---------------------------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  gfx.time += dt;
  // fades: gfx.fade eases toward G.fadeTo; at black, run the pending switch
  if (gfx.fade !== G.fadeTo) { gfx.fade += Math.sign(G.fadeTo - gfx.fade) * Math.min(Math.abs(G.fadeTo - gfx.fade), dt * 3.4 * gfx.speed); }
  if (gfx.fade <= 0.001 && G.onDark) { const f = G.onDark; G.onDark = null; f(); }
  if (G.mode === 'battle' && G.battle) { G.battle.update(dt); G.battle.render(); }
  else if (G.view) {
    if (G.mode === 'title') { const t = gfx.time * 0.05; G.view.goal.set(W / 2 + Math.cos(t) * 6, 0, H / 2 + Math.sin(t * 1.3) * 5); }
    else if (!$('#modal')) {
      const sp = dt * G.view.viewH * 60, kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0), ky = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
      if (kx || ky) G.view.pan(-kx * sp, -ky * sp);
    }
    G.view.update(dt); G.view.render();
    if (G.mode === 'map' && (G.mapTick = (G.mapTick || 0) + dt) > 0.5) { G.mapTick = 0; minimap(); }
  }
  requestAnimationFrame(frame);
}

G.interact = (o) => interact(o); // test hook: visit a map object directly
// Test hook (tools/e2e.mjs): play the current battle with the first playable card until it ends.
G.takeRelic = gainRelic; // for the browser test
G.autoBattle = async () => {
  const tick = () => new Promise((r) => setTimeout(r, 30));
  while (G.battle && !G.battle.combat.over) {
    const b = G.battle, c = b.combat;
    if (b.busy) { await tick(); continue; }
    const card = c.hand.find((h) => c.canPlay(h));
    if (card) b.playCard(card.uid, c.living()[0].who, 0); else b.endTurn();
    await tick();
  }
  return G.battle ? G.battle.combat.over : 'gone';
};

document.fonts.ready.then(() => {
  backdrop();
  G.fadeTo = 1;
  if (savedRun()) $('#continue').classList.remove('hidden');
  if (params.has('fast')) gfx.speed = 12; // tests play whole journeys: do not make them wait for the animations
  if (params.has('battle')) { // straight into a fight, for screenshots and tests
    startRun(+params.get('seed') || 3, null, params.get('hero') || 'ember');
    const o = { id: 1, kind: params.get('arena') || 'stack', tier: 2, group: params.get('battle').split(','), x: 0, y: 0 };
    if (params.get('herald')) Object.assign(o, { kind: 'rival', cls: params.get('herald'), level: +params.get('level') || 3, relics: ['tinshield'], tier: 4 });
    G.run.hero.relics.push(...(params.get('relics') || '').split(',').filter(Boolean));
    if (G.run.world.sites[params.get('land')]) { const at = G.run.world.sites[params.get('land')]; o.x = G.run.hero.x = at.x; o.y = G.run.hero.y = at.y + 1; } // fight in that region
    if (params.get('deck')) G.run.hero.deck = params.get('deck').split(',').map((id) => ({ id, up: false }));
    clearGuard(o, '').then((won) => { if (won) toast('Test battle won.'); });
  } else if (params.has('play')) startRun(+params.get('seed') || 3, null, params.get('hero') || 'ember');
  requestAnimationFrame(frame);
  window.ready = true;
});
