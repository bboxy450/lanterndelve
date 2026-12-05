// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// Plain DOM helpers: pixel icons, cards, modals, toasts, tooltips. No framework.

import { cardView, cardText, RELICS, SLOTS, LOOKS, FOES, CARDS, ELEMENTS, REACTIONS, HEROES, BOONS, SKILLS, RANKS, xpToNext } from './data.js';
import { renderIcon } from './gfx.js';
import { model, vox, Vox } from './models.js';
import { hash2 } from './util.js';

export const $ = (sel) => document.querySelector(sel);
export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

// 8x8 pixel icons, drawn as SVG so they stay crisp at any size.
const BITS = {
  sword: '.......#......##.....##.#...##..##.##....###.....###....#..##...',
  shield: '################################.######..######...####.....##...',
  heart: '.##..##.########################.######...####.....##...........',
  coin: '..####...######.###..######.#######.#######..###.######...####..',
  flame: '...#......##......###.#..####.#..######.#######.#######..#####..',
  up: '...##.....####...######.########..####....####....####....####..',
  down: '..####....####....####....####..########.######...####.....##...',
  skull: '.######.#########..##..##..##..#########.##..##..######..#.##.#.',
  bolt: '....###....###....###....######....###....###....###.....#......',
  boot: '..###.....###.....###.....###.....####....######.#######.#######',
  sun: '#..##..#.#....#...####..#.####.##.####.#..####...#....#.#..##..#',
  deck: '..######..#....#.######..#....#.######.##....#.##....#########..',
  gem: '...##.....####...######.################.######...####.....##...',
  str: '...##.....####...##..##.##....##...##.....####...##..##.##....##',
  weak: '##....##.##..##...####.....##...##....##.##..##...####.....##...',
  vuln: '###..######.######.########.####.###.##..##.###...#.##.....##...',
  hour: '########.#....#..######...####.....##.....#..#...#.##.#.########',
  sound: '...#..#...##...#####.#.#####.#.#####.#.#####.#.#..##...#...#..#.',
  mute: '...#......##....####.#.#####..#.####..#.####.#.#..##.......#....',
  thorns: '#..##..#.#.##.#...####..################..####...#.##.#.#..##..#',
  star: '...##......##...########.######...####...######..##..##.##....##',
  eye: '..........####...######.##.##.####.##.##.######...####..........',
  x: '##....##.##..##...####.....##.....####...##..##.##....##........',
  drop: '...#.......##.....###....#####...######..######..######...####..',
  oil: '..####.....##......##.....####...######..######..######...####..',
  flake: '...##...#..##..#.#.##.#.################.#.##.#.#..##..#...##...',
  stone: '..####...######.########################.######..##..##.........',
  wind: '.....##.......########.........#################.......##.....##',
  helm: '..####...######.##################.##.####....####....##........',
  pouch: '..#..#.....##.....####...######.################.######...####..',
  book: '.######.##....####.##.####....####.##.####....##########.######.',
};
export function icon(name, color = '#fff', px = 2) {
  const bits = BITS[name] || BITS.gem;
  let d = '';
  for (let i = 0; i < 64; i++) if (bits[i] === '#') d += `M${i % 8} ${i >> 3}h1v1h-1z`;
  return `<svg class="px" width="${8 * px}" height="${8 * px}" viewBox="0 0 8 8" shape-rendering="crispEdges"><path d="${d}" fill="${color}"/></svg>`;
}

// --- card and relic art: tiny 3D models rendered once to pixel pictures -----------------------------
const artCache = new Map();
const ART_BG = { attack: 0x2c151b, skill: 0x12202f, power: 0x241634, status: 0x1c1c22, relic: 0x1d1a14 };
export function art(name, type = 'relic') {
  const key = name + type;
  if (!artCache.has(key)) artCache.set(key, renderIcon(model('i:' + name), 96, 64, { bg: ART_BG[type] }));
  return artCache.get(key);
}

export function cardEl(inst, calc) {
  const v = cardView(inst);
  const e = el('div', `card ${v.type} ${v.rarity}${v.upgraded ? ' up' : ''}`);
  e.innerHTML = `<div class="cost"><span>${v.cost < 0 ? '' : v.x ? 'X' : v.cost}</span></div><div class="name">${v.name}</div>
<div class="art"><img src="${art(v.art, v.type)}" alt="" draggable="false"></div><div class="type">${['starter', 'status', 'token'].includes(v.rarity) ? '' : v.rarity + ' '}${v.type}</div><div class="text"><span>${cardText(v, calc)}</span></div>`;
  if (v.cost < 0) e.querySelector('.cost').classList.add('hidden');
  if (v.el) { const E = ELEMENTS[v.el]; e.insertAdjacentHTML('beforeend', `<div class="elchip" style="--el:${E.color}">${icon(E.icon, '#14121c', 2)}</div>`); e.style.setProperty('--el', E.color); e.classList.add('elemental'); }
  e.dataset.id = inst.id;
  return e;
}

export function relicEl(id, note = '') {
  const r = RELICS[id], e = el('div', 'panel relic');
  e.innerHTML = `<img src="${art(r.art)}" alt="">`;
  tipOn(e, () => `<h4>${r.name}</h4>${r.text}${note}`);
  return e;
}

// --- tooltip ------------------------------------------------------------------------------------
let tipEl = null;
export function showTip(html, x, y) {
  tipEl ||= document.body.appendChild(el('div', 'panel hidden')); tipEl.id = 'tip';
  if (!html) { tipEl.classList.add('hidden'); return; }
  tipEl.innerHTML = html; tipEl.classList.remove('hidden');
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  tipEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 18)) + 'px';
  tipEl.style.top = Math.max(8, Math.min(innerHeight - h - 8, y + 18)) + 'px';
}
export function tipOn(e, fn) {
  e.addEventListener('pointermove', (ev) => showTip(fn(), ev.clientX, ev.clientY));
  e.addEventListener('pointerleave', () => showTip(null));
}

// --- toasts and floating numbers --------------------------------------------------------------------
export function toast(html) {
  const box = $('#toasts'), t = el('div', 'panel toast', html);
  box.appendChild(t);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => t.remove(), 2700);
}
export function floatText(text, x, y, color = '#fff', small = false) {
  const f = el('div', 'float' + (small ? ' small' : ''), text);
  f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.color = color;
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1000);
}
export function banner(text, color) {
  $('#banner')?.remove();
  const b = el('div', '', text); b.id = 'banner'; if (color) b.style.color = color;
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 1150);
}

// --- modal ------------------------------------------------------------------------------------------
// modal({title, text, build(panel, close), buttons:[{label, cls, value}]}) resolves with the chosen value.
export function modal({ title, text, build, buttons = [] }) {
  return new Promise((resolve) => {
    showTip(null);
    $('#modal')?.remove();
    const wrap = el('div'); wrap.id = 'modal';
    const p = el('div', 'panel');
    if (title) p.appendChild(el('h2', '', title));
    if (text) p.appendChild(el('p', '', text));
    const close = (v) => { wrap.remove(); showTip(null); resolve(v); };
    if (build) build(p, close);
    if (buttons.length) {
      const row = el('div', 'row');
      for (const b of buttons) { const btn = el('button', 'btn ' + (b.cls || ''), b.label); btn.onclick = () => close(b.value); if (b.disabled) btn.disabled = true; row.appendChild(btn); }
      p.appendChild(row);
    }
    wrap.appendChild(p);
    document.body.appendChild(wrap);
  });
}

// --- encounters: every place on the map opens as a scene -------------------------------------------
// A small diorama of a place, drawn once: its model on a patch of its region's ground, the region's
// trees behind it and whoever guards it in front. `what` is a model name or [name, arg].
const sceneCache = new Map();
export function sceneArt(what, biome = 'vale', guards = []) {
  const key = JSON.stringify([what, biome, guards]);
  if (sceneCache.has(key)) return sceneCache.get(key);
  const L = LOOKS[biome] || LOOKS.vale, v = new Vox(), [name, arg] = Array.isArray(what) ? what : [what], seed = key.length * 7 + name.charCodeAt(0);
  for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) {
    const n = hash2(x, z, seed), d = Math.hypot(x, z);
    if (d > 4.4 + n * 0.5) continue;
    v.b(x * 4, -2 - n * 0.6, z * 4, 4, 2 + n * 0.6, 4, L.ground[d < 1.6 ? 2 : 0][Math.floor(n * 3)]);
  }
  v.b(0, -5, 0, 26, 3, 26, 0x4a3c30).b(0, -8, 0, 22, 3, 22, 0x3a3038);
  [[-12, -11, 1.1], [11, -12, 1.25], [-2, -14, 1], [14, -3, 0.9], [-14, 0, 0.85]].forEach(([x, z, k], i) => { const t = L.trees[i % L.trees.length]; v.put(vox(t, i), { x, z, s: k }); });
  [[9, 11], [-10, 10], [3, 13]].forEach(([x, z], i) => { const m = L.small[i % L.small.length]; v.put(Array.isArray(m) ? vox(m[0], m[1]) : vox(m, i), { x, z, s: 0.9 }); });
  v.put(vox(name, arg), { z: -2, s: FOES[name] || name === 'rider' ? 1.2 : 1 });
  guards.slice(0, 3).forEach((k, i) => v.put(vox(FOES[k].model), { x: [8, -8, 0][i], z: [7, 8, 10][i], s: 0.62, ry: [-0.5, 0.5, 0][i] }));
  const url = renderIcon(v.build(1 / 16), 176, 176, { bg: 0x14121c, zoom: 1.12 });
  sceneCache.set(key, url);
  return url;
}
// One layout for every encounter: the scene on the left; a title, a few words and the choices on the
// right. Each option is { label, detail, icon, color, value, disabled, cls }; resolves to the chosen value.
export function encounter({ art: picture, where = '', title, text = '', note = '', options }) {
  return modal({
    build(p, close) {
      const s = el('div', 'encounter');
      s.innerHTML = `<div class="scene"><img src="${picture}" alt="" draggable="false">${where ? `<small>${where}</small>` : ''}</div><div class="body"><h2>${title}</h2><p>${text}</p>${note ? `<div class="note">${note}</div>` : ''}<div class="opts"></div></div>`;
      const box = s.querySelector('.opts');
      for (const o of options) {
        const b = el('button', 'opt ' + (o.cls || ''), `<span class="ic">${icon(o.icon || 'gem', o.disabled ? '#5a5468' : o.color || '#f2c14a', 4)}</span><span class="tx"><b>${o.label}</b>${o.detail ? `<small>${o.detail}</small>` : ''}</span>`);
        b.disabled = !!o.disabled; b.onclick = () => close(o.value); box.appendChild(b);
      }
      p.appendChild(s);
    },
  });
}
// Who stands guard, as a line for an encounter's note.
export const foeLine = (group) => group.map((k) => `<b>${FOES[k].name}</b>`).join(', ');

// Pick one card out of a list. Returns its index, or -1 for "skip".
export function pickCard({ title, text, cards, skip = 'Skip', grid = false }) {
  return modal({
    title, text,
    build(p, close) {
      const row = el('div', 'cards' + (grid ? ' grid' : ''));
      cards.forEach((c, i) => { const w = el('div', 'pick'); w.appendChild(cardEl(c)); w.onclick = () => close(i); row.appendChild(w); });
      p.appendChild(row);
    },
    buttons: skip ? [{ label: skip, cls: 'stone', value: -1 }] : [],
  });
}

export function pickRelic({ title, text, relics, skip = null }) {
  return modal({
    title, text,
    build(p, close) {
      const row = el('div', 'row');
      for (const id of relics) {
        const r = RELICS[id], w = el('div', 'panel relicpick');
        w.innerHTML = `<img src="${art(r.art)}" alt=""><h4>${r.name}</h4><div>${r.text}</div>`;
        w.onclick = () => close(id); row.appendChild(w);
      }
      p.appendChild(row);
    },
    buttons: skip ? [{ label: skip, cls: 'stone', value: null }] : [],
  });
}

// The reaction table, readable at any time.
export function showCodex() {
  const gem = (el) => (el ? `<span class="elgem" style="--el:${ELEMENTS[el].color}">${icon(ELEMENTS[el].icon, '#14121c', 2)}</span>` : '');
  return modal({
    title: 'Elements',
    text: 'Cards of an element leave its mark: Fire leaves Burn, Water leaves Wet, Oil leaves Oil, Frost leaves Chill. Storm leaves nothing and sets things off. When an element touches a mark, they react.',
    build(p) {
      const t = el('div', 'codex');
      for (const [a, b, name, text] of REACTIONS) t.insertAdjacentHTML('beforeend', `<div class="pair">${gem(a)}${gem(b)}</div><b>${name}</b><span>${text}</span>`);
      p.appendChild(t);
    },
    buttons: [{ label: 'Close', cls: 'stone' }],
  });
}

const faces = new Map();
export function portrait(cls) { if (!faces.has(cls)) faces.set(cls, renderIcon(model('hero', cls), 120, 150, { bg: 0x1a1626, zoom: 1.15 })); return faces.get(cls); }
const statTile = (key, n) => `<div class="stat">${icon(BOONS[key][2], '#f2c14a', 5)}<b>${n}</b><small>${BOONS[key][0]}</small></div>`;

// The hero screen: who you are, what you have learned, what you wear and what waits in the pack.
// `facts()` is the journey table; `swap(id)` wears or packs a relic (null where that is not allowed).
export function heroScreen(run, facts, swap) {
  const h = run.hero, who = HEROES[h.cls];
  return modal({
    title: who.name,
    build(p) {
      const s = el('div', 'heroscreen');
      const hint = (t) => (swap ? `<div class="hint">${t}</div>` : '');
      const draw = () => {
        showTip(null);
        s.innerHTML = `<div class="face"><div class="doll"><img src="${portrait(h.cls)}" alt=""></div><div class="lv">Level ${h.level}</div><div class="xpbar wide"><i style="width:${Math.min(100, h.xp / xpToNext(h.level) * 100)}%"></i></div><small>${h.xp} / ${xpToNext(h.level)} experience</small></div>
<div class="body"><div class="stats4">${statTile('atk', h.stats.atk)}${statTile('def', h.stats.def)}${statTile('lore', h.stats.lore)}<div class="stat">${icon('heart', '#ff5a4a', 5)}<b>${h.hp}/${h.maxHp}</b><small>Health</small></div></div>
<h4>Skills</h4><div class="skills"></div><h4>Pack</h4><div class="slots"></div><h4>Journey</h4><div class="facts">${facts()}</div></div>`;
        const sk = s.querySelector('.skills'), learned = Object.keys(SKILLS).filter((k) => h.skills[k] > 0);
        for (const k of learned) { const d = el('div', 'panel skillchip', `${icon(SKILLS[k][2], '#9ad0ff', 3)}<span>${RANKS[h.skills[k]]} ${SKILLS[k][0]}</span>`); tipOn(d, () => `<h4>${RANKS[h.skills[k]]} ${SKILLS[k][0]}</h4>${SKILLS[k][1]}`); sk.appendChild(d); }
        if (!learned.length) sk.innerHTML = '<span class="none">None yet. Each level teaches one.</span>';
        // worn: every slot sits at its place around the portrait
        const doll = s.querySelector('.doll');
        for (const [slot, [name, n, ic]] of Object.entries(SLOTS)) {
          const worn = h.relics.filter((id) => RELICS[id].slot === slot);
          for (let i = 0; i < n; i++) {
            const id = worn[i], sig = slot === 'sig';
            const d = id ? relicEl(id, sig ? '<div class="hint">Your signature relic never comes off.</div>' : hint(`${name}. Click to put it in the pack.`)) : el('div', 'panel relic empty', icon(ic, '#5a5272', 3));
            d.classList.add('slot'); d.dataset.slot = slot; d.style.gridArea = slot + i;
            if (sig) d.classList.add('sig');
            if (!id) tipOn(d, () => `<h4>${name}</h4>Nothing worn here.`);
            else if (swap && !sig) { d.classList.add('can'); d.onclick = () => { swap(id); draw(); }; }
            doll.appendChild(d);
          }
        }
        // packed: owned, but doing nothing until worn
        const pack = s.querySelector('.slots');
        for (let i = 0; i < Math.max(6, h.pack.length); i++) {
          const id = h.pack[i];
          if (!id) { pack.appendChild(el('div', 'panel relic slot empty')); continue; }
          const slot = RELICS[id].slot, full = h.relics.filter((x) => RELICS[x].slot === slot), out = full.length >= SLOTS[slot][1] ? ` in place of ${RELICS[full[0]].name}` : '';
          const d = relicEl(id, `<div class="hint">${SLOTS[slot][0]}. Not worn, so it does nothing.${swap ? ` Click to wear it${out}.` : ''}</div>`);
          d.classList.add('slot', 'packed'); d.dataset.relic = id;
          if (swap) { d.classList.add('can'); d.onclick = () => { swap(id); draw(); }; }
          pack.appendChild(d);
        }
        s.querySelectorAll('.stat').forEach((t, i) => { const k = ['atk', 'def', 'lore'][i]; if (k) tipOn(t, () => `<h4>${BOONS[k][0]}</h4>${BOONS[k][1]}`); });
      };
      draw();
      p.appendChild(s);
    },
    buttons: [{ label: 'Close', cls: 'stone' }],
  });
}
// The level-up screen: the stat that rose, and a choice of two skills.
export function levelUpScreen(run, gain, choices) {
  const h = run.hero, who = HEROES[h.cls];
  return modal({
    title: `${who.name} has gained a level`,
    build(p, close) {
      const s = el('div', 'levelup');
      s.innerHTML = `<div class="face"><img src="${portrait(h.cls)}" alt=""></div><div class="body"><p>${who.name} is now a level <b>${gain.level}</b> warden.</p>
<div class="rise">${icon(BOONS[gain.stat][2], '#f2c14a', 6)}<div><b>+1 ${BOONS[gain.stat][0]}</b><small>${BOONS[gain.stat][1]}</small></div></div><p>${choices.length ? 'Choose a skill to learn:' : 'There is nothing left to learn.'}</p><div class="row"></div></div>`;
      const row = s.querySelector('.row');
      for (const k of choices) { const w = el('div', 'panel relicpick', `<div style="margin:4px 0">${icon(SKILLS[k][2], '#9ad0ff', 7)}</div><h4>${RANKS[h.skills[k] + 1]} ${SKILLS[k][0]}</h4><div>${SKILLS[k][1]}</div>`); w.onclick = () => close(k); row.appendChild(w); }
      if (!choices.length) { const b = el('button', 'btn', 'Onward'); b.onclick = () => close(null); row.appendChild(b); }
      p.appendChild(s);
    },
  });
}

// Choose who rides out. Resolves with the hero's key.
export function pickHero() {
  return modal({
    title: 'Who carries the lantern?',
    build(p, close) {
      const row = el('div', 'row heroes');
      for (const [cls, h] of Object.entries(HEROES)) {
        const r = RELICS[h.relic], w = el('div', 'panel heropick');
        w.innerHTML = `<img src="${portrait(cls)}" alt=""><h3>${h.name}</h3>
<div class="els">${h.els.map((e) => `<span class="elgem" style="--el:${ELEMENTS[e].color}">${icon(ELEMENTS[e].icon, '#14121c', 2)}</span><i style="color:${ELEMENTS[e].color}">${ELEMENTS[e].name}</i>`).join(' ')}</div>
<p>${h.blurb}</p><div class="sig">${icon('heart', '#ff5a4a', 2)} <b>${h.hp}</b> health</div><div class="sig"><b>${r.name}.</b> ${r.text}</div>`;
        w.onclick = () => close(cls); row.appendChild(w);
      }
      p.appendChild(row);
    },
    buttons: [{ label: 'Back', cls: 'stone', value: null }],
  });
}

export function showDeck(title, cards) {
  const sorted = [...cards].sort((a, b) => CARDS[a.id].type.localeCompare(CARDS[b.id].type) || a.id.localeCompare(b.id));
  return modal({
    title: `${title} (${cards.length})`,
    build(p) { const row = el('div', 'cards grid'); for (const c of sorted) row.appendChild(cardEl(c)); p.appendChild(row); if (!cards.length) p.appendChild(el('p', '', 'Nothing here.')); },
    buttons: [{ label: 'Close', cls: 'stone' }],
  });
}
