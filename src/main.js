// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// The game loop and everything the player can do on the adventure map.

import { initGfx, gfx } from './gfx.js';
import { WorldView } from './worldview.js';
import { Battle } from './battle.js';
import { newRun, costMap, pathTo, objectAt, removeObject, reveal, endDay, zocOwner, threatName, moveMax, lean, fightGold, fightCards, pileGold, chestGold, chestCards, campHeal, guardTier, afterWin, mineIncome, removalPrice, GLOOM_WEEK, saveRun, loadRun, xpFor, gainXp, boonChoices, applyBoon, build, applyFx, eventFor, transformOf, rivalsTurn, KINDS, T, W, H, idx } from './world.js';
import { CARDS, RELICS, FOES, HEROES, HERALDS, BOONS, BUILDINGS, EVENTS, CARD_PRICE, rollCards, rollRelics, cardView, heraldDef, xpToNext } from './data.js';
import { $, el, icon, toast, modal, pickCard, pickRelic, pickHero, showCodex, showDeck, showTip, relicEl, cardEl, floatText, art } from './ui.js';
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
  G.run = loaded || newRun(seed, cls); G.view = new WorldView(G.run); G.mode = 'map'; G.lock = false; G.won = false;
  G.cm = costMap(G.run);
  $('#title').classList.add('hidden'); $('#hud').classList.remove('hidden'); $('#mapbar').classList.remove('hidden'); $('#hint').classList.remove('hidden');
  hud();
  toast(loaded ? `Day ${G.run.day}. The march goes on.` : 'Break three sigils, then face the Gloom King.');
  save();
}

function hud() {
  const r = G.run, h = r.hero;
  $('#level').innerHTML = `${icon('star', '#c08aff', 3)}<span>Lv ${h.level}</span><div class="xpbar"><i style="width:${Math.min(100, h.xp / xpToNext(h.level) * 100)}%"></i></div>`;
  $('#hp').innerHTML = `${icon('heart', '#ff5a4a', 3)}<span>${h.hp}/${h.maxHp}</span>`;
  $('#gold').innerHTML = `${icon('coin', '#f2c14a', 3)}<span>${h.gold}</span>`;
  $('#day').innerHTML = `${icon('sun', '#ffd98a', 3)}<span>Day ${r.day}</span><small>week ${r.week + 1}</small>`;
  $('#move').innerHTML = `${icon('boot', '#6fb8ff', 3)}<div class="mpbar"><i style="width:${Math.max(0, h.mp / moveMax(r) * 100)}%"></i></div>`;
  $('#sigils').innerHTML = ['colossus', 'broodmother', 'ashdrake'].map((k, i) => `<span class="sigil ${h.sigils.includes(k) ? 'on' : ''}">${icon('gem', ['#8dffb0', '#c070ff', '#ff6a2a'][i], 3)}</span>`).join('');
  $('#deck').innerHTML = `${icon('deck', '#9ad0ff', 3)}<span>${h.deck.length}</span>`;
  $('#codex').innerHTML = icon('book', '#c9a0ff', 3);
  $('#sound').innerHTML = icon(audio.muted ? 'mute' : 'sound', audio.muted ? '#7a7488' : '#e9e2d0', 3);
  const rel = $('#relics'); rel.innerHTML = '';
  for (const id of h.relics) rel.appendChild(relicEl(id));
}

// --- battles ---------------------------------------------------------------------------------------
function fight(o, title) {
  return new Promise((resolve) => {
    const r = G.run, t = r.world.type[idx(r.hero.x, r.hero.y)];
    const arena = o.kind === 'citadel' ? 'throne' : o.kind === 'lair' ? 'lair' : t === T.ROAD ? 'road' : t === T.DIRT ? 'dirt' : 'grass';
    G.lock = true; showTip(null); G.view.showPath(null); sfx.fight();
    fade(() => {
      G.mode = 'battle'; audio.mode = 'battle';
      if (!r.stats.fights) toast('Drag a card onto a foe. Foes show what they will do next.');
      $('#mapbar').classList.add('hidden'); $('#hint').classList.add('hidden');
      G.battle = new Battle({
        hero: r.hero, foes: o.kind === 'rival' ? [heraldDef(o)] : o.group, arena, week: r.week, seed: (r.seed ^ (o.id * 7919) ^ (r.day * 104729)) >>> 0, title,
        onEnd: (result, info) => {
          r.stats.fights++;
          fade(() => {
            G.battle.destroy(); G.battle = null; G.mode = 'map'; audio.mode = 'map'; gfx.flash = 0;
            $('#mapbar').classList.remove('hidden'); $('#hint').classList.remove('hidden');
            if (result === 'win') { r.hero.hp = info.hp; afterWin(r, o); } else r.hero.hp = 0;
            hud();
          }).then(() => resolve(result));
        },
      });
    });
  });
}

async function spoils(tier, { relic = false } = {}) {
  const r = G.run, h = r.hero;
  const gold = fightGold(r, tier);
  h.gold += gold; r.stats.gold += gold; sfx.coin(); hud();
  if (relic) await gainRelic(await pickRelic({ title: 'Spoils of the Warden', text: 'The sigil breaks and its light mends half your wounds. Choose a relic.', relics: rollRelics(r.rng, 3, h.relics, { warden: true }) }));
  const cards = fightCards(r, tier);
  const i = await pickCard({ title: 'Victory', text: `You found ${icon('coin', '#f2c14a', 2)} <b>${gold}</b> gold. Add a card to your deck?`, cards });
  if (i >= 0) { h.deck.push(cards[i]); toast(`${cardView(cards[i]).name} joins your deck.`); }
  hud();
}

async function gainRelic(id) {
  if (!id) return;
  const h = G.run.hero;
  h.relics.push(id);
  if (id === 'heartstone') { h.maxHp += 12; h.hp += 12; }
  if (id === 'boots') h.mp += 5;
  if (id === 'spyglass') { reveal(G.run); G.view.syncVisibility(); }
  toast(`Relic: ${RELICS[id].name}`); sfx.buff(); hud();
}

function gameOver(won) {
  const r = G.run, h = r.hero;
  G.lock = true;
  localStorage.removeItem(SAVE);
  modal({
    title: won ? 'The Gloom lifts' : 'Your lantern goes dark',
    text: won ? 'The Gloom King is broken and the vale sees a dawn again.' : 'The vale stays in shadow. Another warden will take up the lantern.',
    build(p) { p.appendChild(el('div', 'stats', `<span>Hero</span><b>${HEROES[h.cls].name}, level ${h.level}</b><span>Days marched</span><b>${r.day}</b><span>Battles fought</span><b>${r.stats.fights}</b><span>Sigils broken</span><b>${h.sigils.length}/3</b><span>Cards in deck</span><b>${h.deck.length}</b><span>Gold gathered</span><b>${r.stats.gold}</b><span>Map seed</span><b>${r.seed}</b>`)); },
    buttons: [{ label: 'New Journey', value: 1 }],
  }).then(() => location.reload());
}

// Every level gained is a choice of one of three boons.
async function levelUps() {
  const r = G.run, h = r.hero;
  while (h.pending > 0) {
    sfx.win();
    const keys = boonChoices(r);
    const key = await modal({ title: `Level ${h.level - h.pending + 1}`, text: 'The road has taught you something. What do you take from it?',
      build(p, close) { const row = el('div', 'row'); for (const k of keys) { const [name, text, art] = BOONS[k], w = el('div', 'panel relicpick', `<div style="margin:6px 0 2px">${icon(art, '#f2c14a', 7)}</div><h4>${name}${h.stats[k] ? ' ' + (h.stats[k] + 1) : ''}</h4><div>${text}</div>`); w.onclick = () => close(k); row.appendChild(w); } p.appendChild(row); } });
    applyBoon(r, key); h.pending--; hud();
  }
}

function heroSheet() {
  const r = G.run, h = r.hero, s = h.stats, who = HEROES[h.cls];
  return modal({ title: `${who.name}, level ${h.level}`, text: `${h.xp} of ${xpToNext(h.level)} experience to the next level. Fights give experience; so do some houses.`,
    build(p) { p.appendChild(el('div', 'sheet', [['Attack', s.atk, BOONS.atk[1]], ['Defense', s.def, BOONS.def[1]], ['Lore', s.lore, BOONS.lore[1]], ['Stride', s.stride, BOONS.stride[1]], ['Health', `${h.hp}/${h.maxHp}`, 'Fall to zero and the journey ends.'], ['Keep', r.built.length ? r.built.map((b) => BUILDINGS[b].name).join(', ') : 'bare', 'What you have built at home.']].map(([n, v, t]) => `<b>${n} ${v}</b><span>${t}</span>`).join(''))); },
    buttons: [{ label: 'Close', cls: 'stone' }] });
}

// A house: a short scene and a choice. Every option costs or risks something.
async function house(o) {
  const r = G.run, h = r.hero, e = eventFor(r, EVENTS);
  const fx = await modal({ title: e.title, text: e.text,
    build(p, close) { const col = el('div', 'row col'); for (const [label, effects, need] of e.options) { const b = el('button', 'btn stone', label); b.disabled = !!need && h.gold < need.gold; b.onclick = () => close(effects); col.appendChild(b); } p.appendChild(col); } });
  const said = [];
  for (const one of fx) {
    const op = one[0];
    if (op === 'upPick') { if (await upgradeOne(e.title, false)) said.push('a card is upgraded'); }
    else if (op === 'removePick') { const i = await pickCard({ title: e.title, text: 'Which card?', cards: h.deck, skip: null, grid: true }); said.push(`${cardView(h.deck.splice(i, 1)[0]).name} is gone`); }
    else if (op === 'dupPick') { const i = await pickCard({ title: e.title, text: 'Which card is copied?', cards: h.deck, skip: null, grid: true }); h.deck.push({ ...h.deck[i] }); said.push(`a second ${cardView(h.deck[i]).name}`); }
    else if (op === 'transformPick') { const i = await pickCard({ title: e.title, text: 'Which card do you hand over?', cards: h.deck, skip: null, grid: true }); const was = cardView(h.deck[i]).name; h.deck[i] = transformOf(r, h.deck[i]); said.push(`${was} becomes ${cardView(h.deck[i]).name}`); }
    else for (const line of applyFx(r, [one])) { if (line.startsWith('relic:')) { toast(`Relic: ${RELICS[line.slice(6)].name}`); sfx.buff(); } else said.push(line); }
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
async function interact(o) {
  const r = G.run, h = r.hero, k = o.kind, v = G.view;
  G.lock = true; showTip(null); v.showPath(null);
  const done = () => { G.cm = costMap(r); hud(); if (G.mode === 'map' && h.hp > 0 && !G.won) { G.lock = false; save(); } };
  const refresh = () => v.refreshObject(o);
  if (o.used) { toast('Nothing more to find here.'); return done(); }

  if (k === 'rival') {
    const name = HERALDS[o.cls].name, loot = o.relics.filter((id) => !h.relics.includes(id));
    if (!(await clearGuard(o, name))) return;
    if (loot.length) await gainRelic(await pickRelic({ title: `Spoils of the ${name}`, text: 'It carried what it plundered. Take one.', relics: loot }));
    toast(`The ${name} is unhorsed for good.`);
    removeObject(r, o); refresh(); return done();
  }
  if (k === 'house') { await house(o); refresh(); return done(); }
  if (k === 'stack' || k === 'lair') {
    const lead = FOES[o.group.reduce((a, b) => (FOES[b].tier > FOES[a].tier ? b : a))].name;
    if (!(await clearGuard(o, k === 'lair' ? lead : ''))) return;
    if (k === 'lair') { h.sigils.push(o.key); toast(`Sigil broken (${h.sigils.length}/3).`); if (h.sigils.length === 3) toast('The Hollow Throne is unsealed!'); }
    removeObject(r, o); refresh(); return done();
  }
  if (k === 'citadel') {
    if (h.sigils.length < 3) { toast(`Sealed. Break ${3 - h.sigils.length} more sigil${h.sigils.length === 2 ? '' : 's'}.`); return done(); }
    const go = await modal({ title: 'The Hollow Throne', text: 'The Gloom King waits inside with his guard. There is no way back from this fight.', buttons: [{ label: 'Enter', cls: 'red', value: 1 }, { label: 'Not yet', cls: 'stone', value: 0 }] });
    if (!go) return done();
    if (!(await clearGuard(o, 'The Gloom King'))) return;
    G.won = true; sfx.win(); gameOver(true); return;
  }
  if (o.group) { // guarded
    const go = await modal({ title: KINDS[k].name, text: `Guarded. Threat: <b>${threatName(o)}</b>.`, buttons: [{ label: 'Fight', cls: 'red', value: 1 }, { label: 'Leave', cls: 'stone', value: 0 }] });
    if (!go) return done();
    if (!(await clearGuard(o))) return;
    refresh();
  }

  if (k === 'chest') {
    const gold = chestGold(r, o);
    const pick = await modal({ title: o.rich ? 'Warded Chest' : 'Chest', text: 'Coins on top, something wrapped in cloth beneath, and a stoppered draught.', buttons: [{ label: `Take ${gold} gold`, value: 'gold' }, { label: 'Take a card', cls: 'stone', value: 'card' }, { label: 'Drink: +4 max HP', cls: 'stone', value: 'hp' }] });
    if (pick === 'gold') { h.gold += gold; r.stats.gold += gold; sfx.coin(); } else if (pick === 'hp') { h.maxHp += 4; h.hp += 4; sfx.heal(); } else {
      const cards = chestCards(r, o);
      const i = await pickCard({ title: 'Chest', text: 'Choose one.', cards, skip: null });
      h.deck.push(cards[i]);
    }
    removeObject(r, o); refresh();
  } else if (k === 'camp') {
    const heal = campHeal(r);
    const go = await modal({ title: 'Campfire', text: 'The embers will last one night. Rest, or work on your gear by the light?', buttons: [{ label: `Rest: heal ${heal} HP`, value: 'rest', disabled: heal <= 0 }, { label: 'Hone: upgrade a card', cls: 'stone', value: 'hone' }, { label: 'Save it', cls: 'stone', value: 0 }] });
    if (go === 'rest') { h.hp += heal; o.used = true; sfx.heal(); refresh(); }
    else if (go === 'hone' && (await upgradeOne('Campfire'))) { o.used = true; refresh(); }
  } else if (k === 'forge') {
    if (await upgradeOne('Rune Forge')) { o.used = true; refresh(); }
  } else if (k === 'purge') {
    const i = await pickCard({ title: 'Still Pool', text: 'Let one card sink beneath the water, for good.', cards: h.deck, skip: 'Leave', grid: true });
    if (i >= 0) { const [c] = h.deck.splice(i, 1); o.used = true; sfx.debuff(); toast(`${cardView(c).name} removed.`); refresh(); }
  } else if (k === 'mine') {
    if (!o.owned) { o.owned = true; o.seized = false; sfx.coin(); toast(`Mine claimed: +${mineIncome(o)} gold each day.`); refresh(); } else toast('Your miners are hard at work.');
  } else if (k === 'altar') {
    await gainRelic(await pickRelic({ title: 'Relic Altar', text: 'Two relics rest on the stone. One may leave with you.', relics: rollRelics(r.rng, 2, h.relics) }));
    o.used = true; refresh();
  } else if (k === 'tower') {
    reveal(r, o.x, o.y, 9); o.used = true; v.syncVisibility(); sfx.buff(); toast('You see for miles.'); refresh();
  } else if (k === 'merchant') {
    o.shop ||= makeShop(1.0);
    await shop(o.shop, 'Wandering Merchant', 'Everything has a price, warden.');
  } else if (k === 'keep') {
    for (;;) {
      const rested = r.keepRested === r.week;
      const a = await modal({ title: "Wardens' Keep", text: 'Home. The hearth is warm and the quartermaster is awake.', buttons: [
        { label: rested ? 'Rested this week' : 'Rest (heal fully)', value: 'rest', disabled: rested || h.hp >= h.maxHp }, { label: r.mustered === r.week ? 'Mustered this week' : 'Weekly muster', value: 'muster', disabled: r.mustered === r.week },
        { label: 'Quartermaster', cls: 'stone', value: 'shop' }, { label: 'Buildings', cls: 'stone', value: 'works' }, { label: 'Leave', cls: 'stone', value: 0 }] });
      if (a === 'rest') { h.hp = h.maxHp; r.keepRested = r.week; sfx.heal(); hud(); }
      else if (a === 'muster') {
        const m = await modal({ title: 'Weekly muster', text: 'Once a week the Keep can spare you one thing.', buttons: [{ label: 'Train: upgrade a card', value: 'up' }, { label: 'Drill: remove a card', value: 'cut' }, { label: 'Feast: +4 max HP', value: 'hp' }, { label: 'Later', cls: 'stone', value: 0 }] });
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
          const use = { forge: ['Temper (45)', h.gold < 45], library: [r.studied === r.week ? 'Studied this week' : 'Study', r.studied === r.week], exchange: ['Trade (25)', h.gold < 25], stables: ['Standing', true] }[key];
          const btn = el('button', 'btn ' + (has ? 'stone' : ''), has ? use[0] : 'Build'); btn.disabled = has ? use[1] : h.gold < b.cost;
          btn.onclick = () => close([has ? 'use' : 'build', key]); g.appendChild(btn);
        }
        p.appendChild(g);
      }, buttons: [{ label: 'Back', cls: 'stone', value: null }] });
    if (!a) return;
    const [what, key] = a;
    if (what === 'build') { if (build(r, key)) { sfx.buff(); toast(`${BUILDINGS[key].name} built.`); } }
    else if (key === 'forge') { if (await upgradeOne('Forge')) { h.gold -= 45; sfx.coin(); } }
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

function makeShop(mult, relics = 2) {
  const r = G.run;
  return {
    cards: rollCards(r.rng, 5, { rareBoost: 10, lean: lean(r) }).map((c) => ({ c, price: Math.round(CARD_PRICE[CARDS[c.id].rarity] * mult * (0.9 + r.rng.next() * 0.2)) })),
    relics: rollRelics(r.rng, relics, r.hero.relics).map((id) => ({ id, price: Math.round(180 * mult) })),
    removal: Math.round(75 * mult),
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
          if (it.sold || h.relics.includes(it.id)) return;
          const rl = RELICS[it.id], w = el('div', 'panel relicpick', `<img src="${art(rl.art)}" alt=""><h4>${rl.name}</h4><div>${rl.text}</div>${price(it.price)}`);
          w.onclick = () => close(['relic', i]); row2.appendChild(w);
        });
        p.appendChild(row2);
      },
      buttons: [{ label: `Remove a card (${removalPrice(G.run, s.removal)})`, cls: 'stone', value: ['remove'], disabled: h.gold < removalPrice(G.run, s.removal) || s.removed }, { label: 'Leave', cls: 'stone', value: null }],
    });
    if (!pick) return;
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
    if (i % 2) sfx.step();
    const o = objectAt(r, s.x, s.y);
    if (o && o.kind === 'gold') { const g = pileGold(r, o); h.gold += g; r.stats.gold += g; removeObject(r, o); v.refreshObject(o); sfx.coin(); const p = v.tileScreen(s.x, s.y, 0.8); floatText(`+${g}`, p.x, p.y, '#f2c14a'); }
    hud();
    return !zocOwner(r, s.x, s.y); // stepping next to foes ends the walk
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
  if (t.ambush) { toast(`The ${HERALDS[t.ambush.cls].name} falls upon you!`); interact(t.ambush); }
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
  if (o.used) extra += '<div class="threat" style="color:#9a93a8">Already used</div>';
  if (o.kind === 'mine' && o.owned) extra += '<div class="threat" style="color:#6fb8ff">Yours</div>';
  if (o.kind === 'citadel') extra = `<div class="threat" style="color:#c08aff">Sigils ${G.run.hero.sigils.length}/3</div>`;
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

$('#endday').onclick = () => { sfx.click(); nextDay(); };
$('#center').onclick = () => { sfx.click(); G.view.follow = true; };
$('#deck').onclick = () => { sfx.click(); showDeck('Your deck', G.run.hero.deck); };
$('#level').onclick = () => { sfx.click(); heroSheet(); };
$('#sound').onclick = () => { unlockAudio(); setMuted(!audio.muted); hud(); };
$('#continue').onclick = () => { unlockAudio(); sfx.click(); const run = savedRun(); fade(() => startRun(0, run)); };
$('#newgame').onclick = async () => { unlockAudio(); sfx.click(); const cls = await pickHero(); if (!cls) return; const s = +params.get('seed') || (Math.random() * 1e9) | 0; fade(() => startRun(s, null, cls)); };
$('#codex').onclick = () => { sfx.click(); showCodex(); };
const tips = { level: ['Level', 'Fights give experience. Each level lets you raise Attack, Defense, Lore, Vigor or Stride. Click for your hero.'], hp: ['Health', 'Fall to zero and the journey ends. Each victory restores a little; camps and the Keep restore more. Days alone do not.'], gold: ['Gold', 'Spend it at the Keep and with merchants.'], day: ['Day', 'Each week foes grow hardier and the Keep offers a new muster. From the seventh week the Gloom drains you each dawn.'], move: ['Movement', 'How far you can still travel today. Roads are faster.'], sigils: ['Sigils', 'Defeat the three sigil wardens to unseal the Hollow Throne.'], deck: ['Deck', 'Click to look through your cards.'], codex: ['Elements', 'How Fire, Water, Oil, Frost and Storm react.'] };
for (const id in tips) { const e = $('#' + id); e.addEventListener('pointermove', (ev) => showTip(`<h4>${tips[id][0]}</h4>${tips[id][1]}`, ev.clientX, ev.clientY)); e.addEventListener('pointerleave', () => showTip(null)); }

// --- main loop ---------------------------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  gfx.time += dt;
  // fades: gfx.fade eases toward G.fadeTo; at black, run the pending switch
  if (gfx.fade !== G.fadeTo) { gfx.fade += Math.sign(G.fadeTo - gfx.fade) * Math.min(Math.abs(G.fadeTo - gfx.fade), dt * 3.4); }
  if (gfx.fade <= 0.001 && G.onDark) { const f = G.onDark; G.onDark = null; f(); }
  if (G.mode === 'battle' && G.battle) { G.battle.update(dt); G.battle.render(); }
  else if (G.view) {
    if (G.mode === 'title') { const t = gfx.time * 0.05; G.view.goal.set(W / 2 + Math.cos(t) * 6, 0, H / 2 + Math.sin(t * 1.3) * 5); }
    else if (!$('#modal')) {
      const sp = dt * G.view.viewH * 60, kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0), ky = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
      if (kx || ky) G.view.pan(-kx * sp, -ky * sp);
    }
    G.view.update(dt); G.view.render();
  }
  requestAnimationFrame(frame);
}

G.interact = (o) => interact(o); // test hook: visit a map object directly
// Test hook (tools/e2e.mjs): play the current battle with the first playable card until it ends.
G.autoBattle = async () => {
  const tick = () => new Promise((r) => setTimeout(r, 30));
  while (G.battle && !G.battle.combat.over) {
    const b = G.battle, c = b.combat;
    if (b.busy) { await tick(); continue; }
    const card = c.hand.find((h) => c.canPlay(h));
    if (card) b.playCard(card.uid, c.living()[0].who); else b.endTurn();
    await tick();
  }
  return G.battle ? G.battle.combat.over : 'gone';
};

document.fonts.ready.then(() => {
  backdrop();
  G.fadeTo = 1;
  if (savedRun()) $('#continue').classList.remove('hidden');
  if (params.has('battle')) { // straight into a fight, for screenshots and tests
    startRun(+params.get('seed') || 3, null, params.get('hero') || 'ember');
    const o = { id: 1, kind: params.get('arena') || 'stack', tier: 2, group: params.get('battle').split(','), x: 0, y: 0 };
    if (params.get('herald')) Object.assign(o, { kind: 'rival', cls: params.get('herald'), level: +params.get('level') || 3, relics: ['tinshield'], tier: 4 });
    G.run.hero.relics.push(...(params.get('relics') || '').split(',').filter(Boolean));
    if (params.get('deck')) G.run.hero.deck = params.get('deck').split(',').map((id) => ({ id, up: false }));
    clearGuard(o, '').then((won) => { if (won) toast('Test battle won.'); });
  } else if (params.has('play')) startRun(+params.get('seed') || 3, null, params.get('hero') || 'ember');
  requestAnimationFrame(frame);
  window.ready = true;
});
