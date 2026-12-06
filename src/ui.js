// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// Plain DOM helpers: pixel icons, cards, modals, toasts, tooltips. No framework.

import { cardView, cardText, cardKeys, RELICS, SLOTS, LOOKS, FOES, ENCHANTS, POTIONS, CARDS, ELEMENTS, REACTIONS, HEROES, BOONS, SKILLS, RANKS, xpToNext } from './data.js';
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

// --- card art: a painted backdrop in the card's element, and its model set on top ---------------------
// Each card gets its own picture: the backdrop is seeded by the card, the model is turned a little
// differently for each, and a card that strikes more than once shows more than one.
const PAINT = { // [deep, mid, bright]
  fire: [0x2a0c08, 0x8a2a10, 0xffb040], water: [0x081830, 0x1c4a80, 0x7fd0ff], frost: [0x0c1c30, 0x3a6a98, 0xdff4ff], storm: [0x140c2a, 0x3a2a70, 0xffe08a], earth: [0x141a0c, 0x4a5a2c, 0xc8dc9a],
  air: [0x101828, 0x4a5a80, 0xe4ecff], oil: [0x120c04, 0x4a3410, 0xd9a92c], attack: [0x200a10, 0x6a1c24, 0xff8a70], skill: [0x08141f, 0x1c3a5a, 0x9ad0ff], power: [0x140a22, 0x40246a, 0xc08aff], status: [0x121216, 0x2a2a32, 0x8a8a98],
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function backdrop(ctx, w, h, key, seed) {
  const [deep, mid, bright] = PAINT[key], rnd = (i) => hash2(i, seed, 91), css = (hex, a = 1) => `rgba(${hex >> 16 & 255},${hex >> 8 & 255},${hex & 255},${a})`;
  const dot = (x, y, hex, a = 1, s = 1) => { ctx.fillStyle = css(hex, a); ctx.fillRect(Math.round(x), Math.round(y), s, s); };
  // a banded, dithered sky: deep at the top, the element's colour low down, a glow behind the subject
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = Math.min(1, (y / h) * 0.75 + Math.max(0, 0.5 - Math.hypot((x - w / 2) / w, (y - h * 0.55) / h) * 1.6) * 0.9), q = Math.min(4, Math.floor(t * 4 + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16)) / 4;
    const ch = (s) => Math.round((deep >> s & 255) * (1 - q) + (mid >> s & 255) * q);
    ctx.fillStyle = `rgb(${ch(16)},${ch(8)},${ch(0)})`; ctx.fillRect(x, y, 1, 1);
  }
  if (key === 'fire') { for (let x = 0; x < w; x++) { const f = 5 + (Math.sin(x * 0.31 + seed) + Math.sin(x * 0.13 + seed * 2)) * 4 + rnd(x) * 5; for (let y = 0; y < f; y++) dot(x, h - 1 - y, y > f * 0.6 ? bright : 0xff6a1a, 0.55); } for (let i = 0; i < 16; i++) dot(rnd(i) * w, rnd(i + 50) * h * 0.8, bright, 0.5 + rnd(i + 9) * 0.5); }
  else if (key === 'water') { for (let k = 0; k < 5; k++) for (let x = 0; x < w; x++) dot(x, h * (0.45 + k * 0.12) + Math.sin(x * 0.2 + k * 2 + seed) * 2, bright, 0.16 + k * 0.06); for (let i = 0; i < 8; i++) dot(rnd(i) * w, rnd(i + 30) * h, bright, 0.5, 1 + (i & 1)); }
  else if (key === 'frost') { for (let x = 0; x < w; x++) { const f = 8 + Math.abs(Math.sin(x * 0.11 + seed)) * 12; for (let y = 0; y < f; y++) dot(x, h - 1 - y, bright, y > f - 2 ? 0.8 : 0.28); } for (let i = 0; i < 22; i++) dot(rnd(i) * w, rnd(i + 70) * h * 0.7, 0xffffff, 0.4 + rnd(i + 3) * 0.6); }
  else if (key === 'storm') { for (let i = 0; i < 9; i++) { ctx.fillStyle = css(0x0c081c, 0.55); ctx.fillRect(Math.round(rnd(i) * w - 12), Math.round(rnd(i + 20) * 10 - 3), 26, 9); } for (let b = 0; b < 2; b++) { let x = (0.15 + rnd(b + 5) * 0.7) * w; for (let y = 6; y < h; y++) { if (y % 7 === 0) x += (rnd(b * 40 + y) - 0.5) * 16; dot(x + (y % 7) * (rnd(b + y) - 0.5) * 0.8, y, bright, b ? 0.45 : 0.9, b ? 1 : 2); } } }
  else if (key === 'earth') { [[0x2f3a1c, 20, 0.07], [0x4a3a22, 13, 0.12], [0x6a5a36, 7, 0.19]].forEach(([hex, base, f], k) => { for (let x = 0; x < w; x++) { const top = base + Math.sin(x * f + seed + k * 2) * 4; for (let y = 0; y < top; y++) dot(x, h - 1 - y, hex, 0.9); } }); for (let i = 0; i < 12; i++) dot(rnd(i) * w, h - 2 - rnd(i + 40) * 16, bright, 0.6); }
  else if (key === 'air') { for (let k = 0; k < 7; k++) { const y0 = rnd(k) * h, len = 30 + rnd(k + 7) * 50, x0 = rnd(k + 14) * (w - 20); for (let x = 0; x < len; x++) dot(x0 + x, y0 + Math.sin(x * 0.12 + k) * 3, bright, 0.5 * Math.sin(x / len * Math.PI)); } }
  else if (key === 'oil') { for (let i = 0; i < 9; i++) { const x = rnd(i) * w, len = 8 + rnd(i + 11) * 30; for (let y = 0; y < len; y++) dot(x, y, 0x0a0602, 0.8, 2); dot(x, len, bright, 0.9, 2); } for (let x = 0; x < w; x++) dot(x, h - 3 + Math.sin(x * 0.2 + seed), bright, 0.35, 1); }
  else if (key === 'attack') { for (let k = 0; k < 4; k++) { const x0 = rnd(k) * w, y0 = rnd(k + 5) * h * 0.5; for (let i = 0; i < 46; i++) dot(x0 + i - 23, y0 + i * 0.7, bright, 0.3 * Math.sin(i / 46 * Math.PI)); } }
  else if (key === 'skill') { for (let r = 10; r < 60; r += 12) for (let a = 0; a < 200; a++) { const t = a / 200 * 4, s = Math.floor(t), f = t - s, p = [[0, -1], [1, 0], [0, 1], [-1, 0], [0, -1]]; dot(w / 2 + (p[s][0] * (1 - f) + p[s + 1][0] * f) * r * 1.5, h * 0.55 + (p[s][1] * (1 - f) + p[s + 1][1] * f) * r * 0.8, bright, 0.16); } }
  else if (key === 'power') { for (let k = 0; k < 12; k++) { const a = k * 0.5236 + seed; for (let i = 8; i < 70; i++) dot(w / 2 + Math.cos(a) * i, h * 0.55 + Math.sin(a) * i * 0.6, bright, 0.22 * (1 - i / 70)); } for (let i = 0; i < 10; i++) dot(rnd(i) * w, rnd(i + 60) * h, bright, 0.7); }
  else for (let i = 0; i < 14; i++) { ctx.fillStyle = css(bright, 0.08); ctx.fillRect(Math.round(rnd(i) * w - 10), Math.round(rnd(i + 20) * h), 24, 5); }
}
const cardArts = new Map();
export function cardArt(v) {
  const key = v.id + (v.upgraded ? '+' : '') + (v.el || '');
  if (cardArts.has(key)) return cardArts.get(key);
  const w = 120, h = 64, cv = document.createElement('canvas'), ctx = cv.getContext('2d'), seed = [...v.id].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 9973;
  cv.width = w; cv.height = h;
  backdrop(ctx, w, h, v.el && PAINT[v.el] ? v.el : PAINT[v.type] ? v.type : 'status', seed);
  // a card that strikes or makes several shows several, fanned
  const many = Math.min(3, Math.max(1, ...v.fx.map(([op, , x]) => ((op === 'dmg' || op === 'dmgRandom' || op === 'dmgAll') && x > 1 ? x : op === 'make' ? 2 : 1))));
  const pic = renderIcon(model('i:' + v.art), 80, 64, { bg: null, zoom: many > 1 ? 0.9 : 1.08, spin: (hash2(seed, 3, 5) - 0.5) * 0.9, canvas: true });
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < many; i++) { const off = (i - (many - 1) / 2) * 22; ctx.globalAlpha = i === Math.floor(many / 2) || many === 2 ? 1 : 0.85; ctx.drawImage(pic, 20 + off, many > 1 && i !== Math.floor((many - 1) / 2) ? 3 : 0); }
  ctx.globalAlpha = 1;
  if (v.rarity === 'rare') for (let i = 0; i < 7; i++) { const x = Math.round(4 + hash2(i, seed, 2) * (w - 8)), y = Math.round(3 + hash2(i, seed, 4) * (h - 6)); ctx.fillStyle = '#fff3cf'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
  cardArts.set(key, cv.toDataURL());
  return cardArts.get(key);
}

// --- beside a card: what its words mean ----------------------------------------------------------------
// Point at any card, anywhere, and its enchantment, element and every keyword on it are spelled out in
// a column next to it (to the left when there is no room on the right).
let keysFor = null;
export function showKeys(card) {
  let box = $('#keys');
  if (!card) { keysFor = null; box?.remove(); return; }
  const keys = cardKeys(cardView(card.inst));
  if (!keys.length) { showKeys(null); return; }
  if (!box) { box = el('div'); box.id = 'keys'; document.body.appendChild(box); }
  keysFor = card;
  box.innerHTML = keys.map(([name, what, color]) => `<div class="panel key"><b style="color:${color}">${name}</b>${what}</div>`).join('');
  const place = () => { // after the card has settled: a hovered card in the hand grows and lifts
    if (keysFor !== card || !card.isConnected) return;
    const r = card.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, right = r.right + 12 + w <= innerWidth;
    box.style.left = `${Math.max(6, right ? r.right + 12 : r.left - 12 - w)}px`; box.style.top = `${Math.max(6, Math.min(innerHeight - h - 6, r.top))}px`; box.style.visibility = 'visible';
  };
  box.style.visibility = 'hidden'; setTimeout(place, 110); setTimeout(place, 260);
}
addEventListener('pointermove', () => { if (keysFor && (!keysFor.isConnected || !keysFor.matches(':hover'))) showKeys(null); });
addEventListener('pointerdown', () => showKeys(null));

export function cardEl(inst, calc) {
  const v = cardView(inst);
  const e = el('div', `card ${v.type} ${v.rarity}${v.upgraded ? ' up' : ''}`);
  e.innerHTML = `<div class="cost"><span>${v.cost < 0 ? '' : v.x ? 'X' : v.cost}</span></div><div class="name">${v.name}</div>
<div class="art"><img src="${cardArt(v)}" alt="" draggable="false"></div><div class="type">${['starter', 'status', 'token'].includes(v.rarity) ? '' : v.rarity + ' '}${v.type}</div><div class="text"><span>${cardText(v, calc)}</span></div>`;
  if (v.cost < 0) e.querySelector('.cost').classList.add('hidden');
  if (v.el) { const E = ELEMENTS[v.el]; e.insertAdjacentHTML('beforeend', `<div class="elchip" style="--el:${E.color}">${icon(E.icon, '#14121c', 2)}</div>`); e.style.setProperty('--el', E.color); e.classList.add('elemental'); }
  if (v.ench) { const E = ENCHANTS[v.ench]; e.classList.add('ench'); e.style.setProperty('--ec', E.color); e.insertAdjacentHTML('beforeend', `<div class="rune">${icon('star', '#14121c', 2)}</div>`); tipOn(e.querySelector('.rune'), () => `<h4>${E.name}</h4>${E.text}`); }
  e.dataset.id = inst.id; e.inst ||= inst;
  e.addEventListener('pointerenter', () => showKeys(e));
  return e;
}

// A potion on the belt: a small bottle in its colour, explained when you point at it.
const bottles = new Map();
export function potionEl(key, note = '') {
  const P = POTIONS[key], e = el('div', 'panel relic potion');
  if (!bottles.has(key)) bottles.set(key, renderIcon(model('i:potion', P.color), 96, 64, { bg: 0x1d1a14 }));
  e.innerHTML = `<img src="${bottles.get(key)}" alt="">`; e.dataset.potion = key;
  tipOn(e, () => `<h4>${P.name}</h4>${P.text}${note}`);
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
        b.disabled = !!o.disabled; b.onclick = () => done(o.value); box.appendChild(b);
      }
      // Enter takes the first choice that is open, Escape the last (which is the way out)
      const open = options.filter((o) => !o.disabled);
      const onKey = (e) => { if (e.key === 'Enter') done(open[0].value); else if (e.key === 'Escape') done(open[open.length - 1].value); };
      const done = (v) => { removeEventListener('keydown', onKey); close(v); };
      if (open.length) addEventListener('keydown', onKey);
      p.appendChild(s);
    },
  });
}
// Who stands guard, as a line for an encounter's note.
export const foeLine = (group) => group.map((k) => `<b>${FOES[k].name}</b>`).join(', ');

// Choose one of a few enchantments for a card: the card is shown as it would be with each. Resolves to the key.
export function pickEnchant({ title, text, card, options }) {
  return modal({
    title, text,
    build(p, close) {
      const row = el('div', 'cards');
      for (const k of options) {
        const w = el('div', 'pick enchpick'), E = ENCHANTS[k];
        w.appendChild(cardEl({ ...card, ench: k }));
        w.insertAdjacentHTML('beforeend', `<div class="what" style="--ec:${E.color}"><b>${E.name}</b>${E.text}</div>`);
        w.onclick = () => close(k); row.appendChild(w);
      }
      p.appendChild(row);
    },
  });
}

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
