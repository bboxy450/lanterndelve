// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.

// The loop, the mouse and keys, and everything on screen that is not the land itself.

import { initGfx, gfx } from './gfx.js';
import { View } from './view.js';
import * as Sim from './sim.js';
import { botThink } from './bot.js';
import { KINDS } from './zone.js';
import { HEROES, SKILLS, FOES, ZONES, ORDER, ELEMENTS, MARKS, CHAMPS, SLOTS, RARITY, POTIONS, POTION_MAX, SHRINES, LOOKS, MAX_RANK, PERKS, xpToNext } from './data.js';
import { $, el, icon, art, portrait, toast, banner, modal, showTip, tipOn, itemTip, itemEl, pickHero, showCodex } from './ui.js';
import { sfx, audio, unlockAudio, setMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const G = window.G = { g: null, view: null, mode: 'title', bot: false, sim: Sim, ptr: { x: innerWidth / 2, y: innerHeight / 2, down: false, right: false }, keys: new Set(), hover: null, fadeTo: 1 };
const SAVE = 'lanterndelve-save';
const save = () => { try { if (G.mode === 'play' && !G.g.hero.dead) localStorage.setItem(SAVE, Sim.saveGame(G.g)); } catch { /* storage full or blocked: play on */ } };
const saved = () => { try { const s = localStorage.getItem(SAVE); return s ? Sim.loadGame(s) : null; } catch { return null; } };
const paused = () => G.mode !== 'play' || !!$('#modal');

initGfx($('#gl'));
gfx.fade = 0;
function fade(fn) { return new Promise((res) => { G.fadeTo = 0; G.onDark = () => { fn(); G.fadeTo = 1; res(); }; }); }

function setView() {
  G.view?.dispose();
  G.view = new View(G.g, { onPick: (id) => { if (!paused()) Sim.order(G.g, { kind: 'pick', id }); } });
  G.hover = null;
}
function start(g) {
  G.g = g; G.mode = 'play'; audio.mode = 'map'; setView();
  for (const id of ['title']) $('#' + id).classList.add('hidden');
  for (const id of ['hud', 'bar', 'minimap', 'hint']) $('#' + id).classList.remove('hidden');
  buildBar(); hud(); banner(g.zone.name); save();
}

// --- the bar along the bottom: life, the blow and the skills (which fire by themselves), draughts ---------------------------------------------------
function skillTip(id) {
  const g = G.g, s = SKILLS[id], rank = Sim.rankOf(g, id), E = ELEMENTS[s.el];
  return `<h4 style="color:${E.color}">${s.name}</h4><div class="threat" style="color:#9a93a8">${E.name} · ${rank ? `rank ${rank}` : `learned at level ${s.at}`} · casts itself</div>${s.text}<div class="hint">every ${s.cd}s${s.dmg ? ` · ${Math.round(s.dmg * (1 + 0.15 * (Math.max(1, rank) - 1)) * 100)}% of your weapon` : ''}</div>`;
}
function buildBar() {
  const g = G.g, who = HEROES[g.hero.cls], box = $('#slots'); box.innerHTML = '';
  const slot = (key, img, tip, on) => { const s = el('div', 'panel skill', `<img src="${img}" alt="" draggable="false"><i></i><small>${key}</small><b></b>`); tipOn(s, tip); s.onpointerdown = (e) => { e.stopPropagation(); on?.(); }; box.appendChild(s); return s; };
  const b = who.basic;
  slot('auto', art(g.hero.eq.weapon?.art || 'sword'), () => `<h4>Strike</h4>${who.sig}<div class="hint">Strikes the nearest foe by itself${b.shot ? `, ${b.range} tiles off` : ', and everything in front of you'}.</div>`);
  G.slots = who.skills.map((id) => slot('auto', art(SKILLS[id].art, 0x14121c), () => skillTip(id)));
  G.pots = ['life'].map((k) => slot('Q', art('potion', 0x14121c, POTIONS[k][1]), () => `<h4>${POTIONS[k][0]}</h4>${POTIONS[k][2]}<div class="hint">You carry ${g.hero.potions[k]} of ${POTION_MAX}.</div>`, () => Sim.drink(g, k)));
}
function hud() {
  const g = G.g, h = g.hero, d = h.d, who = HEROES[h.cls];
  $('#life i').style.height = Math.max(0, h.life / d.life * 100) + '%'; $('#life span').textContent = `${Math.ceil(h.life)}/${d.life}`;
  $('#xp i').style.width = Math.min(100, h.xp / xpToNext(h.level) * 100) + '%';
  $('#zone').innerHTML = `${icon('sun', '#ffd98a', 3)}<span>${g.zone.name}</span><small>${g.zone.safe ? 'home' : `foes of level ${g.zone.lvl}`}${g.depth ? ` · depth ${g.depth + 1}` : ''}</small>`;
  $('#level').innerHTML = `${icon('star', '#c08aff', 3)}<span>Lv ${h.level}</span>`;
  $('#gold').innerHTML = `${icon('coin', '#f2c14a', 3)}<span>${h.gold}</span>`;
  $('#pack').innerHTML = `${icon('pouch', '#9ad0ff', 3)}<span>${h.inv.length}/${Sim.INV}</span>`;
  $('#sound').innerHTML = icon(audio.muted ? 'mute' : 'sound', audio.muted ? '#7a7488' : '#e9e2d0', 3);
  $('#codex').innerHTML = icon('book', '#c9a0ff', 3);
  who.skills.forEach((id, i) => {
    const s = G.slots[i], rank = Sim.rankOf(g, id), cd = Math.max(0, h.cds[id] || 0);
    s.classList.toggle('off', !rank || g.zone.safe);
    s.querySelector('i').style.height = (rank ? Math.min(1, cd / SKILLS[id].cd) * 100 : 100) + '%';
    s.querySelector('b').textContent = rank ? (cd > 0.95 ? Math.ceil(cd) : '') : `L${SKILLS[id].at}`;
  });
  ['life'].forEach((k, i) => { const s = G.pots[i]; s.classList.toggle('off', !h.potions[k]); s.querySelector('b').textContent = h.potions[k]; s.querySelector('i').style.height = Math.max(0, (h.cds['potion' + k] || 0) / 1.5 * 100) + '%'; });
  const buffs = $('#buffs'); buffs.innerHTML = '';
  const chip = (ic, col, n, name, text) => { const c = el('div', 'st', icon(ic, col, 2) + `<span style="color:${col}">${n}</span>`); tipOn(c, () => `<h4>${name}</h4>${text}`); buffs.appendChild(c); };
  for (const k of ['atk', 'def', 'lore']) if (h.buffs[k]) chip(SHRINES[k][3], '#' + SHRINES[k][1].toString(16), Math.ceil(h.buffs[k]), SHRINES[k][0], SHRINES[k][2]);
  for (const [k, id] of [['aegis', 'aegis'], ['venom', 'venom'], ['storm', 'thunderhead']]) if (h.buffs[k]) chip(ELEMENTS[SKILLS[id].el].icon, ELEMENTS[SKILLS[id].el].color, Math.ceil(h.buffs[k]), SKILLS[id].name, SKILLS[id].text);
  if (h.buffs.haste) chip('boot', '#e4ecff', Math.ceil(h.buffs.haste), 'Haste', 'You run faster.');
  for (const k of ['burn', 'poison', 'chill', 'wet', 'oil', 'weak']) if (h.st[k] > 0) chip(MARKS[k][3], MARKS[k][2], Math.ceil(h.st[k]), MARKS[k][0], MARKS[k][1]);
}
function targetBar() {
  const m = G.hover?.mob && G.g.mobs.includes(G.hover.mob) ? G.hover.mob : G.g.mobs.find((x) => x.id === G.lastHit && x.hp > 0 && Math.hypot(x.x - G.g.hero.x, x.y - G.g.hero.y) < 13) || (G.g.bossId && G.g.mobs.find((x) => x.id === G.g.bossId && x.awake && Math.hypot(x.x - G.g.hero.x, x.y - G.g.hero.y) < 13)), box = $('#target');
  box.classList.toggle('hidden', !m);
  if (!m) return;
  const name = (m.champ ? CHAMPS[m.champ][0] + ' ' : '') + m.def.name, aff = [m.def.weak && `<span style="color:${ELEMENTS[m.def.weak].color}">weak to ${ELEMENTS[m.def.weak].name}</span>`, m.def.resist && `<span style="color:#9a93a8">shrugs off ${ELEMENTS[m.def.resist].name}</span>`, m.champ && `<span style="color:#ffd24a">${CHAMPS[m.champ][1]}</span>`].filter(Boolean).join(' · ');
  const marks = ['burn', 'poison', 'chill', 'wet', 'oil', 'frozen', 'weak'].filter((k) => m.st[k] > 0).map((k) => `<span class="st">${icon(MARKS[k][3], MARKS[k][2], 2)}</span>`).join('');
  box.innerHTML = `<div class="nm" style="color:${m.boss ? '#ff8a70' : m.champ ? '#ffd24a' : '#e9e2d0'}">${name} <small>level ${m.lvl}</small></div><div class="hpbar"><i style="width:${Math.max(0, m.hp / m.maxHp * 100)}%"></i><span>${Math.ceil(m.hp)}/${m.maxHp}</span></div><div class="aff">${marks}${aff}</div>`;
}
const MARKC = { keep: 0xf2c14a, merchant: 0xffb45a, gate: 0x7fe8ff, exit: 0xc08aff, chest: 0xffe9a0, stone: 0xff8a5a, spring: 0x9fd8ff };
function minimap() {
  const g = G.g, z = g.zone, cv = $('#minimap canvas'), L = LOOKS[z.look];
  if (cv.width !== z.W) { cv.width = z.W; cv.height = z.H; }
  const ctx = cv.getContext('2d'), img = ctx.createImageData(z.W, z.H), px = img.data;
  const put = (i, c, k = 1) => { px[i * 4] = (c >> 16 & 255) * k; px[i * 4 + 1] = (c >> 8 & 255) * k; px[i * 4 + 2] = (c & 255) * k; px[i * 4 + 3] = 255; };
  for (let i = 0; i < z.W * z.H; i++) { const t = z.type[i]; if (!z.seen[i]) put(i, 0x0b0a12); else put(i, t === 3 ? L.water[1] : t === 4 ? L.ground[4][2] : t === 1 ? L.ground[1][1] : L.map, t === 5 ? 0.7 : 1); }
  for (const o of z.objects) if (z.seen[o.y * z.W + o.x] && !o.used && MARKC[o.kind]) put(o.y * z.W + o.x, MARKC[o.kind]);
  for (const m of g.mobs) if ((m.boss || m.champ) && z.seen[Math.floor(m.y) * z.W + Math.floor(m.x)]) put(Math.floor(m.y) * z.W + Math.floor(m.x), m.boss ? 0xff2a3a : 0xffd24a);
  put(Math.floor(g.hero.y) * z.W + Math.floor(g.hero.x), Math.floor(gfx.time * 3) % 2 ? 0xffffff : 0xffb060);
  ctx.putImageData(img, 0, 0);
}

// --- windows: pack, skills, waygate, quartermaster, death ------------------------------------------------------
function packWindow(shop = false) {
  const g = G.g, h = g.hero;
  return modal({
    title: shop ? 'Quartermaster' : HEROES[h.cls].name,
    build(p) {
      const s = el('div', 'sheet2');
      const draw = () => {
        showTip(null); const d = h.d;
        s.innerHTML = `<div class="face"><img src="${portrait(h.cls)}" alt=""><div class="lv">Level ${h.level}</div><div class="worn"></div></div>
<div class="body"><div class="facts"><span>Damage</span><b>${d.dmg[0]} to ${d.dmg[1]}</b><span>Blows a second</span><b>${d.aps.toFixed(2)}</b><span>Life</span><b>${Math.ceil(h.life)}/${d.life}</b><span>Skills sooner</span><b>${d.cdPct}%</b><span>Armour</span><b>${Math.round(d.armor)}</b><span>Double blows</span><b>${d.crit}%</b><span>Gold</span><b>${h.gold}</b><span>Foes slain</span><b>${h.kills}</b></div>
${shop ? `<div class="row shop"></div><p class="hint">Click something in your pack to sell it.</p>` : '<p class="hint">Click to wear or take off. Shift and click to drop.</p>'}<div class="grid"></div></div>`;
        const worn = s.querySelector('.worn'), grid = s.querySelector('.grid');
        for (const key of Sim.slotKeys()) {
          const it = h.eq[key], [name, , ic] = SLOTS[key.replace(/\d$/, '')];
          const e = it ? itemEl(it, () => itemTip(it, undefined, shop ? '' : 'Click to take it off.')) : el('div', 'panel item empty', icon(ic, '#5a5272', 4));
          if (!it) tipOn(e, () => `<h4>${name}</h4>Nothing worn here.`); else if (!shop) e.onclick = () => { if (Sim.unequip(g, key)) { sfx.click(); draw(); hud(); buildBar(); } else toast('Your pack is full.'); };
          worn.appendChild(e);
        }
        for (let i = 0; i < Sim.INV; i++) {
          const it = h.inv[i];
          if (!it) { grid.appendChild(el('div', 'panel item empty')); continue; }
          const keys = Sim.slotKeys().filter((k) => k.startsWith(it.slot)), wornNow = keys.every((k) => h.eq[k]) ? keys.map((k) => h.eq[k]).sort((a, b) => Sim.itemScore(a) - Sim.itemScore(b))[0] : null;
          const e = itemEl(it, () => itemTip(it, wornNow, shop ? `Sell for ${Sim.sellPrice(it)} gold.` : 'Click to wear it.'));
          if (Sim.itemScore(it) > Sim.itemScore(wornNow)) e.classList.add('better');
          e.onclick = (ev) => { if (shop) { const n = Sim.sell(g, i); toast(`Sold for ${n} gold.`); sfx.coin(); } else if (ev.shiftKey) Sim.dropItem(g, i); else { Sim.equip(g, i); sfx.buff(); buildBar(); } draw(); hud(); };
          grid.appendChild(e);
        }
        if (shop) {
          const row = s.querySelector('.shop');
          const btn = (label, off, fn) => { const b = el('button', 'btn stone', label); b.disabled = off; b.onclick = () => { fn(); draw(); hud(); }; row.appendChild(b); };
          for (const k of ['life']) btn(`${POTIONS[k][0]} · ${Sim.potionPrice(g)} gold (${h.potions[k]}/${POTION_MAX})`, h.gold < Sim.potionPrice(g) || h.potions[k] >= POTION_MAX, () => { Sim.buyPotion(g, k); sfx.coin(); });
          btn(`Something from the crate · ${Sim.gamblePrice(g)} gold`, h.gold < Sim.gamblePrice(g) || h.inv.length >= Sim.INV, () => { const it = Sim.gamble(g); if (it) { toast(`<span style="color:${RARITY[it.rarity][1]}">${it.name}</span>`); sfx.buff(); } });
        }
      };
      draw(); p.appendChild(s);
    },
    buttons: [{ label: 'Close', cls: 'stone' }],
  }).then(save);
}
// What the hero has become: skills and perks. Nothing to spend here; levels and chests bring the choices.
function skillWindow() {
  const g = G.g, h = g.hero, who = HEROES[h.cls];
  return modal({
    title: 'Skills and perks',
    build(p) {
      const s = el('div', 'skilllist');
      for (const id of who.skills) {
        const k = SKILLS[id], rank = Sim.rankOf(g, id), E = ELEMENTS[k.el];
        s.appendChild(el('div', 'panel skillrow' + (rank ? '' : ' off'), `<img src="${art(k.art, 0x14121c)}" alt=""><div><h4 style="color:${E.color}">${k.name} <small>${rank ? `rank ${rank} of ${MAX_RANK}` : `offered from level ${k.at}`}</small></h4><span>${k.text}</span><small>casts itself every ${k.cd}s</small></div>`));
      }
      const perks = Object.keys(h.perks);
      s.appendChild(el('p', '', perks.length ? perks.map((k) => `<b>${PERKS[k].name}</b> ${h.perks[k]}/${PERKS[k].max} <small>${PERKS[k].text}</small>`).join('<br>') : 'No perks yet. Every level offers three cards.'));
      p.appendChild(s);
    },
    buttons: [{ label: 'Close', cls: 'stone' }],
  });
}
// A level, a chest, a champion or a warden: three cards, take one. The game waits. Keys 1 to 3 choose too.
function cardHtml(c) {
  const h = G.g.hero, opt = (img, name, color, line, small) => `<span class="ic"><img src="${img}" alt="" width="40" height="40"></span><span class="tx"><b style="color:${color}">${name}</b>${line}<small>${small}</small></span>`;
  if (c.t === 'learn' || c.t === 'rank') { const k = SKILLS[c.id]; return opt(art(k.art, 0x14121c), k.name, ELEMENTS[k.el].color, c.t === 'learn' ? 'New skill' : `Rank ${h.ranks[c.id] + 1}: 15% harder`, k.text); }
  if (c.t === 'perk') { const k = PERKS[c.key]; return opt(art(k.art, 0x14121c), k.name, '#ffd98a', `Perk ${(h.perks[c.key] || 0) + 1} of ${k.max}`, k.text); }
  if (c.t === 'item') { const it = c.item; return opt(art(it.art), it.name, RARITY[it.rarity][1], `Wear it: ${SLOTS[it.slot][0]}`, 'What it replaces goes to your pack.'); }
  const it = h.eq[c.key]; return opt(art(it.art), `Forge your ${it.name}`, '#ff9a3a', `+${(it.plus || 0) + 1}`, 'Everything it gives, a fifth more.');
}
async function offerWindow() {
  const g = G.g, h = g.hero, o = Sim.offer(g);
  if (!o) return;
  G.choosing = true;
  const i = await modal({
    title: o.kind === 'level' ? `Level ${h.level}${h.offers.length > 1 ? ` · ${h.offers.length} choices waiting` : ''}` : o.from ? `${FOES[o.from].name} leaves a hoard` : 'A chest',
    text: 'Choose one.',
    build(p, close) {
      const box = el('div', 'opts cards');
      const keys = (e) => { if (e.key >= '1' && e.key <= String(o.cards.length)) { e.stopPropagation(); removeEventListener('keydown', keys, true); close(+e.key - 1); } };
      addEventListener('keydown', keys, true);
      o.cards.forEach((c, n) => {
        const b = el('button', 'opt', cardHtml(c) + `<i class="key">${n + 1}</i>`);
        b.onclick = () => { removeEventListener('keydown', keys, true); close(n); };
        if (c.t === 'item') { const slot = Sim.slotKeys().filter((k) => k.startsWith(c.item.slot)), worn = slot.every((k) => h.eq[k]) ? slot.map((k) => h.eq[k]).sort((a, b) => Sim.itemScore(a) - Sim.itemScore(b))[0] : null; tipOn(b, () => itemTip(c.item, worn)); }
        if (c.t === 'forge') tipOn(b, () => itemTip(h.eq[c.key], undefined, 'Forging makes all of this a fifth more.'));
        box.appendChild(b);
      });
      p.appendChild(box);
    },
  });
  Sim.choose(g, i); sfx.buff(); buildBar(); hud(); save();
  G.choosing = false;
}
async function gateWindow() {
  const g = G.g, here = g.zoneKey, lands = ['keep', ...ORDER].filter((k) => g.found.includes(k) && k !== here);
  const to = await modal({
    title: 'Waygate', text: 'The arch hums. It opens on every land you have set foot in.',
    build(p, close) {
      const box = el('div', 'opts');
      const opt = (label, detail, value, color = '#7fe8ff') => { const b = el('button', 'opt', `<span class="ic">${icon('star', color, 4)}</span><span class="tx"><b>${label}</b><small>${detail}</small></span>`); b.onclick = () => close(value); box.appendChild(b); };
      if (g.zone.safe && g.back) opt('Back to where you were', ZONES[g.back.key].name, 'back', '#ffd060');
      for (const k of lands) opt(ZONES[k].name, ZONES[k].safe ? 'Home: rest, trade, stock up' : `Foes of level ${ZONES[k].lvl + g.depth * 26}${g.opened.includes(k) ? ' · its warden has fallen' : ''}`, k);
      p.appendChild(box);
    },
    buttons: [{ label: 'Stay', cls: 'stone', value: null }],
  });
  if (to) { sfx.buff(); await fade(() => { if (to === 'back') Sim.recall(g); else Sim.travel(g, to); }); }
}
async function died() {
  const g = G.g;
  sfx.lose();
  await modal({ title: 'Your lantern goes dark', text: 'The Keep finds you by morning and carries you home. A tenth of your gold stays where you fell. The land is as you left it.', buttons: [{ label: 'Rise', value: 1 }] });
  await fade(() => { const lost = Sim.respawn(g); if (lost) toast(`Lost ${lost} gold.`); });
}
// What the rules reported this frame that a window or a word should answer.
function react(events) {
  const g = G.g;
  for (const e of events) {
    if (e.t === 'zone') { setView(); banner(g.zone.name, '#' + LOOKS[g.zone.look].mote[0].toString(16).padStart(6, '0')); buildBar(); save(); }
    else if (e.t === 'gate') gateWindow();
    else if (e.t === 'shop') packWindow(true);
    else if (e.t === 'rest') { toast('You rest by the hearth. Your life is whole.'); sfx.heal(); }
    else if (e.t === 'dead') died();
    else if (e.t === 'hit') G.lastHit = e.id;
    else if (e.t === 'level') sfx.turn();
    else if (e.t === 'full') toast('Your pack is full.');
    else if (e.t === 'noway') toast('There is no way there on foot.');
    else if (e.t === 'spent') toast('Nothing more here.');
    else if (e.t === 'sealed') toast(`The way is sealed while <b>${FOES[e.boss].name}</b> lives.`);
    else if (e.t === 'boss') { banner(FOES[e.key].name, '#ff8a70'); sfx.fight(); audio.mode = 'battle'; }
    else if (e.t === 'sigil') { audio.mode = 'map'; banner(e.king ? 'The Gloom lifts' : 'The way opens', '#7de08a'); sfx.win(); save(); if (e.king) modal({ title: 'The Gloom lifts', text: 'The Gloom King is broken and the vale sees a dawn. But the root of it goes deeper. Step onto the circle behind his throne and every land will be darker, and richer.', buttons: [{ label: 'Onward', value: 1 }] }); }
    else if (e.t === 'deeper') toast(`Depth ${e.depth + 1}: the Gloom is older here.`);
    else if (e.t === 'shrine') toast(`<b>${SHRINES[e.stat][0]}</b>: ${SHRINES[e.stat][2]}`);
    else if (e.t === 'pick' && e.item) toast(`<span style="color:${RARITY[e.item.rarity][1]}">${e.item.name}</span>`);
  }
}

// --- the mouse and the keys -----------------------------------------------------------------------------------------
const gl = $('#gl');
function under() { // what the pointer is on: a foe, a thing, or just ground
  const v = G.view, p = G.ptr, mob = G.g.zone.safe ? null : v.mobAt(p.x, p.y), obj = mob ? null : v.objectAt(p.x, p.y), ground = v.pick(p.x, p.y);
  return { mob, obj: obj && !(obj.kind === 'chest' && obj.used) ? obj : null, ground };
}
function press() { // the left button: use this, or go there. Fighting needs no button.
  const g = G.g, u = under();
  if (u.obj) { Sim.order(g, { kind: 'use', id: u.obj.id }); G.held = 'obj'; }
  else if (u.ground) { Sim.order(g, { kind: 'move', x: u.ground.x, y: u.ground.y }); G.held = null; }
}
gl.addEventListener('pointerdown', (e) => {
  unlockAudio(); G.ptr.x = e.clientX; G.ptr.y = e.clientY;
  if (paused()) return;
  if (e.button === 0) { G.ptr.down = true; G.moveAt = 0; press(); }
});
addEventListener('pointermove', (e) => { G.ptr.x = e.clientX; G.ptr.y = e.clientY; });
addEventListener('pointerup', (e) => { if (e.button === 0) { G.ptr.down = false; G.held = null; } });
addEventListener('contextmenu', (e) => e.preventDefault());
gl.addEventListener('wheel', (e) => { e.preventDefault(); if (G.view) G.view.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
addEventListener('blur', () => { G.keys.clear(); G.ptr.down = false; });
addEventListener('keyup', (e) => G.keys.delete(e.key.toLowerCase()));
addEventListener('keydown', (e) => {
  unlockAudio();
  if (paused() || e.repeat) return;
  const k = e.key.toLowerCase(), g = G.g, h = g.hero;
  G.keys.add(k);
  if (k === 'q') Sim.drink(g);
  else if (k === 'i' || k === 'c') packWindow();
  else if (k === 'k') skillWindow();
  else if (k === 't' || k === 'h') { if (h.dead) return; if (g.zone.safe && !g.back) toast('The lantern knows no place to go back to.'); else { sfx.buff(); fade(() => Sim.recall(g)); } }
  else if (k === '+' || k === '=') G.view.zoom(0.85);
  else if (k === '-') G.view.zoom(1.18);
});
function input(dt) {
  const g = G.g, h = g.hero, K = G.keys;
  // the land is seen from a corner: up the screen is north-west on the ground
  const sx = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0), sy = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0);
  if (!G.bot) h.dir = sx || sy ? { x: sx + sy, y: sy - sx } : null;
  if (G.ptr.down && (G.moveAt -= dt) <= 0) { G.moveAt = 0.09; if (G.held !== 'obj') press(); } // holding the button: keep walking after the pointer
}
for (const [id, fn] of [['pack', () => packWindow()], ['level', () => skillWindow()], ['codex', () => showCodex()], ['sound', () => { setMuted(!audio.muted); hud(); }]]) $('#' + id).onclick = () => { unlockAudio(); if (G.mode === 'play' && !$('#modal')) { sfx.click(); fn(); } };
const tips = { zone: ['Where you are', 'Walk the road to the way on. A warden holds it.'], level: ['Level', 'Kills teach you. Every level offers three cards: a skill, a rank or a perk. K shows what you have.'], gold: ['Gold', 'The quartermaster at the Keep takes it.'], pack: ['Pack', 'What you carry and wear. Click, or press I.'], codex: ['Elements', 'How Fire, Water, Oil, Frost and Storm react.'], life: ['Life', 'At nothing, you wake at the Keep. Q drinks a red draught.'] };
for (const id in tips) tipOn($('#' + id), () => `<h4>${tips[id][0]}</h4>${tips[id][1]}`);
$('#continue').onclick = () => { unlockAudio(); sfx.click(); const g = saved(); if (g) fade(() => start(g)); };
$('#newgame').onclick = async () => { unlockAudio(); sfx.click(); const cls = await pickHero(); if (!cls) return; const seed = +params.get('seed') || (Math.random() * 1e9) | 0; fade(() => start(Sim.newGame(seed, cls))); };

// --- the loop ----------------------------------------------------------------------------------------------------------
const STEP = 1 / 60;
let last = performance.now(), acc = 0, hudAt = 0, saveAt = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  gfx.time += dt;
  if (gfx.fade !== G.fadeTo) gfx.fade += Math.sign(G.fadeTo - gfx.fade) * Math.min(Math.abs(G.fadeTo - gfx.fade), dt * 3.4);
  if (gfx.fade <= 0.001 && G.onDark) { const f = G.onDark; G.onDark = null; f(); }
  const g = G.g, v = G.view;
  if (G.mode === 'play' && !paused() && !G.onDark) {
    input(dt);
    acc = Math.min(acc + dt * (G.fast || 1), 0.25);
    while (acc >= STEP) { acc -= STEP; if (G.bot && (G.botAt = (G.botAt || 0) + 1) % 8 === 0) botThink(g); Sim.step(g, STEP); if (g.ev.some((e) => e.t === 'zone')) break; }
    const ev = g.ev; g.ev = [];
    if (G.view.g === g && G.view.z === g.zone) G.view.apply(ev);
    react(ev);
    const u = G.ptr.down ? null : under();
    G.hover = u && u.mob ? { mob: u.mob, x: u.mob.x, y: u.mob.y, r: u.mob.r + 0.25, color: 0xff5a4a } : u && u.obj ? { obj: u.obj, x: u.obj.x + 0.5, y: u.obj.y + (KINDS[u.obj.kind].big ? 0 : 0.5), r: KINDS[u.obj.kind].big ? 1.9 : 0.8, color: 0xffd060 } : G.hover && G.ptr.down && G.hover.mob && g.mobs.includes(G.hover.mob) ? { ...G.hover, x: G.hover.mob.x, y: G.hover.mob.y } : null;
    if (G.hover?.obj && !G.ptr.down) { const o = G.hover.obj; showTip(`<h4>${o.kind === 'stone' ? SHRINES[o.stat][0] : o.kind === 'exit' ? (Sim.isSealed(g) ? 'The way on, sealed' : `To ${ZONES[o.to].name}`) : KINDS[o.kind].name}</h4>${o.used ? 'Spent.' : o.kind === 'stone' ? SHRINES[o.stat][2] : o.kind === 'exit' && Sim.isSealed(g) ? `${FOES[g.zone.boss.key].name} holds it.` : KINDS[o.kind].tip}`, G.ptr.x, G.ptr.y); G.tipped = true; } else if (G.tipped) { showTip(null); G.tipped = false; }
    G.view.sealed = Sim.isSealed(g);
    if ((hudAt -= dt) <= 0) { hudAt = 0.1; hud(); targetBar(); minimap(); }
    if (!G.bot && !G.choosing && !$('#modal') && g.hero.offers.length && !g.hero.dead) offerWindow(); // the built-in player chooses for itself
    if ((saveAt -= dt) <= 0) { saveAt = 20; save(); }
  } else if (G.mode === 'title' && v) { const t = gfx.time * 0.06; v.follow = false; v.goal.set(v.W / 2 + Math.cos(t) * 10, 0, v.H / 2 + Math.sin(t * 1.3) * 10); }
  if (G.view) { G.view.update(dt, G.mode === 'play' ? G.hover : null); G.view.render(); }
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  // the title screen looks down on a land with its fog lifted
  const g = Sim.newGame((Math.random() * 1e9) | 0, 'ember'); Sim.enterZone(g, 'vale'); g.zone.seen = new Uint8Array(g.zone.W * g.zone.H).fill(1); g.hero.x = -50; g.ev = [];
  G.g = g; G.view = new View(g); G.view.viewH = 17; G.view.hero.visible = false; G.fadeTo = 1;
  if (saved()) $('#continue').classList.remove('hidden');
  if (params.has('play')) { start(Sim.newGame(+params.get('seed') || 3, params.get('hero') || 'ember')); if (params.get('zone')) { const k = params.get('zone'); const h = G.g.hero, to = +params.get('level') || ZONES[k].lvl; G.g.found.push(...ORDER.slice(0, ORDER.indexOf(k) + 1)); while (h.level < to) Sim.gainXp(G.g, xpToNext(h.level) - h.xp); G.g.ev = []; Sim.travel(G.g, k); } }
  if (params.has('bot')) G.bot = true;
  if (params.has('fast')) G.fast = +params.get('fast') || 4;
  requestAnimationFrame(frame);
  window.ready = true;
});
