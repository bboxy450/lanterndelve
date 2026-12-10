// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.
// Adapted from Lanternmarch's ui.js (https://github.com/bboxy450/lanternmarch).

// Plain DOM helpers: pixel icons, item pictures, modals, toasts, tooltips. No framework.

import { RARITY, SLOTS, STAT_TEXT, ELEMENTS, REACTIONS, HEROES, SKILLS, WEAPON_EL } from './data.js';
import { renderIcon } from './gfx.js';
import { model } from './models.js';
import { itemScore } from './sim.js';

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

// --- pictures: tiny 3D models rendered once to pixel art -------------------------------------------------
const artCache = new Map();
export function art(name, bg = 0x1d1a14, arg) {
  const key = name + bg + (arg ?? '');
  if (!artCache.has(key)) artCache.set(key, renderIcon(model('i:' + name, arg), 96, 64, { bg }));
  return artCache.get(key);
}
const faces = new Map();
export function portrait(cls) { if (!faces.has(cls)) faces.set(cls, renderIcon(model('hero', cls), 120, 150, { bg: 0x1a1626, zoom: 1.15 })); return faces.get(cls); }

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
// Escape takes the last button.
export function modal({ title, text, build, buttons = [] }) {
  return new Promise((resolve) => {
    showTip(null);
    $('#modal')?.remove();
    const wrap = el('div'); wrap.id = 'modal';
    const p = el('div', 'panel');
    if (title) p.appendChild(el('h2', '', title));
    if (text) p.appendChild(el('p', '', text));
    const onKey = (e) => { if (e.key === 'Escape' && buttons.length) { e.stopPropagation(); close(buttons[buttons.length - 1].value); } };
    const close = (v) => { removeEventListener('keydown', onKey, true); wrap.remove(); showTip(null); resolve(v); };
    addEventListener('keydown', onKey, true);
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

// --- items ------------------------------------------------------------------------------------------------
const line = (k, v) => (STAT_TEXT[k] || k).replace('{n}', v);
// What an item is, in words. `worn` is what it would replace: the tip then says which is better.
export function itemTip(it, worn = undefined, note = '') {
  const [rname, color] = RARITY[it.rarity], out = [`<h4 style="color:${color}">${it.name}</h4><div class="threat" style="color:#9a93a8">${rname ? rname + ' ' : ''}${it.kind && it.kind !== 'x' && it.rarity !== 'plain' ? it.kind : SLOTS[it.slot][0]} · level ${it.ilvl}</div>`];
  if (it.base.dmg) out.push(`<div><b>${it.base.dmg[0]} to ${it.base.dmg[1]}</b> damage · <b>${it.base.aps}</b> blows a second</div>`);
  for (const k in it.base) if (k !== 'dmg' && k !== 'aps') out.push(`<div>${line(k, it.base[k])}</div>`);
  if (it.el) out.push(`<div style="color:${ELEMENTS[it.el].color}"><b>${ELEMENTS[it.el].name}</b> · +15% ${ELEMENTS[it.el].name} damage. ${WEAPON_EL[it.el][1]}</div>`);
  for (const k in it.stats) out.push(`<div style="color:#7fb4ff">${line(k, it.stats[k])}</div>`);
  if (it.text) out.push(`<div style="color:#ff9a3a">${it.text}</div>`);
  if (worn !== undefined) { const d = itemScore(it) - itemScore(worn); out.push(worn ? `<div class="threat" style="color:${d > 0 ? '#7de08a' : '#ff8a70'}">${d > 0 ? 'Better' : 'No better'} than your ${worn.name}</div>` : '<div class="threat" style="color:#7de08a">Nothing worn there yet</div>'); }
  return out.join('') + (note ? `<div class="hint">${note}</div>` : '');
}
export function itemEl(it, tip) {
  const e = el('div', 'panel item ' + it.rarity, `<img src="${art(it.art)}" alt="" draggable="false">`);
  e.style.setProperty('--rc', RARITY[it.rarity][1]);
  tipOn(e, tip);
  return e;
}

// The reaction table, readable at any time.
export function showCodex() {
  const gem = (k) => (k ? `<span class="elgem" style="--el:${ELEMENTS[k].color}">${icon(ELEMENTS[k].icon, '#14121c', 2)}</span>` : '');
  return modal({
    title: 'Elements',
    text: 'Skills of an element leave its mark: Fire leaves Burn, Water leaves Wet, Oil leaves Oil, Frost leaves Chill. Storm leaves nothing and sets things off. When an element touches a mark, they react. Foes are weak to some elements and shrug off others.',
    build(p) {
      const t = el('div', 'codex');
      for (const [a, b, name, text] of REACTIONS) t.insertAdjacentHTML('beforeend', `<div class="pair">${gem(a)}${gem(b)}</div><b>${name}</b><span>${text}</span>`);
      p.appendChild(t);
    },
    buttons: [{ label: 'Close', cls: 'stone' }],
  });
}

// Choose who goes down. Resolves with the hero's key.
export function pickHero() {
  return modal({
    title: 'Who carries the lantern?',
    build(p, close) {
      const row = el('div', 'row heroes');
      for (const [cls, h] of Object.entries(HEROES)) {
        const w = el('div', 'panel heropick');
        w.innerHTML = `<img src="${portrait(cls)}" alt=""><h3>${h.name}</h3>
<div class="els">${h.els.map((e) => `<span class="elgem" style="--el:${ELEMENTS[e].color}">${icon(ELEMENTS[e].icon, '#14121c', 2)}</span><i style="color:${ELEMENTS[e].color}">${ELEMENTS[e].name}</i>`).join(' ')}</div>
<p>${h.blurb}</p><div class="sig">${icon('heart', '#ff5a4a', 2)} <b>${h.life}</b> life</div><div class="sig">${h.sig}</div><div class="sig"><b>${h.skills.map((s) => SKILLS[s].name).join(', ')}</b></div>`;
        w.onclick = () => close(cls); row.appendChild(w);
      }
      p.appendChild(row);
    },
    buttons: [{ label: 'Back', cls: 'stone', value: null }],
  });
}
