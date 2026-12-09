// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.

// A plain player with no hands: it only moves, as a person does (sim.js fights by itself), a few times a second.
// The tests ride whole journeys with it, and the page test uses it to play the real page.
// Its rule: step back from what is too close and from what flies at it, close in on what is in reach of its own
// blows, pick up what falls, wear what scores higher, open what can be opened, then walk to the way on. At home
// it sells, stocks up on draughts and goes back to the deepest land it is strong enough for.

import { HEROES, ZONES, ORDER, SKILLS } from './data.js';
import { order, drink, equip, sell, buyPotion, gamble, gamblePrice, potionPrice, offer, choose, travel, respawn, itemScore, isSealed, slotKeys, INV } from './sim.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Which card: a due skill first, then the newest skill, then perks in a fixed liking; from a chest, whatever adds
// most to what is worn (an item against the worst worn in its slot, forging as a fifth of what is forged).
const LIKE = ['edge', 'reach', 'volley', 'haste', 'focus', 'heart', 'guard', 'mend', 'luck', 'stride', 'lore', 'magnet'];
function worth(g, c) {
  const h = g.hero, slot = (s) => slotKeys().filter((k) => k.startsWith(s));
  if (c.t === 'learn') return 1000;
  if (c.t === 'rank') return 40 + SKILLS[c.id].at;
  if (c.t === 'perk') return 39 - LIKE.indexOf(c.key) * 3 - (h.perks[c.key] || 0) * 2;
  if (c.t === 'item') return itemScore(c.item) - Math.min(...slot(c.item.slot).map((k) => itemScore(h.eq[k])));
  return itemScore(h.eq[c.key]) * 0.2;
}
export function botThink(g) {
  const h = g.hero, z = g.zone, who = HEROES[h.cls];
  if (h.dead) { respawn(g); return 'respawn'; }
  h.dir = null;
  if (h.life < h.d.life * 0.45) drink(g);
  // wear anything better, spend skill points on the newest skill that can still grow
  for (let i = h.inv.length - 1; i >= 0; i--) { const it = h.inv[i], keys = Object.keys(h.eq).filter((k) => k.startsWith(it.slot)), worn = keys.map((k) => itemScore(h.eq[k])); if (keys.length < (it.slot === 'charm' ? 2 : 1) || itemScore(it) > Math.min(...worn)) equip(g, i); }
  for (let o = offer(g); o; o = offer(g)) { const w = o.cards.map((c) => worth(g, c)); if (!choose(g, w.indexOf(Math.max(...w)))) break; }
  if (z.safe) {
    while (h.inv.length) sell(g, 0);
    while (h.potions.life < 5 && h.gold >= potionPrice(g)) buyPotion(g, 'life');
    while (h.gold >= gamblePrice(g) * 2 && h.inv.length < INV - 2) gamble(g);
    const ok = ORDER.filter((k) => g.found.includes(k) && ZONES[k].lvl + g.depth * 26 <= h.level + 2);
    if (ok.length) { travel(g, ok[ok.length - 1]); return 'travel'; }
    const out = z.objects.find((o) => o.kind === 'exit'); order(g, { kind: 'use', id: out.id }); return 'leave';
  }
  if (h.inv.length >= INV - 1 || (h.potions.life === 0 && h.life < h.d.life * 0.5 && h.gold >= potionPrice(g) * 2)) { travel(g, 'keep'); return 'home'; }
  // dodge: away from every foe pressing in and every shot about to land, the nearest pushing hardest
  const reach = who.basic.range, keep = who.basic.shot ? 3.2 : 0.9 + (h.life < h.d.life * 0.5 ? 1.2 : 0);
  let px = 0, py = 0;
  for (const m of g.mobs) { const d = dist(m, h); if (m.awake && d < keep + m.r) { px += (h.x - m.x) / d / d; py += (h.y - m.y) / d / d; } }
  for (const s of g.shots) if (s.by === 'mob') { const d = dist(s, h), ahead = ((h.x - s.x) * s.vx + (h.y - s.y) * s.vy) > 0; if (ahead && d < 3) { px += -s.vy / 9 / d; py += s.vx / 9 / d; } } // step aside, across its line
  if (Math.hypot(px, py) > 0.05) { h.dir = { x: px, y: py }; return 'dodge'; }
  // close in on the nearest foe, to just inside the reach of a blow
  const foes = g.mobs.filter((m) => !(m.far > g.t) && dist(m, h) < 8.5 && (m.awake || dist(m, h) < 7)).sort((a, b) => dist(a, h) - dist(b, h)), m = foes[0];
  if (m) { if (dist(m, h) > reach + m.r) order(g, { kind: 'move', x: m.x, y: m.y }); else order(g, { kind: 'move', x: h.x, y: h.y }); return 'fight'; }
  if (h.order && h.order.kind !== 'move') return 'busy'; // finish what was begun: the way there may lead away first
  const loot = g.drops.filter((d) => d.item && !d.far && dist(d, h) < 9).sort((a, b) => dist(a, h) - dist(b, h))[0];
  if (loot && h.inv.length < INV) { order(g, { kind: 'pick', id: loot.id }); return 'pick'; }
  const thing = z.objects.filter((o) => !o.used && ['chest', 'stone', 'spring'].includes(o.kind) && !o.far && dist({ x: o.x + 0.5, y: o.y + 0.5 }, h) < 9 && (o.kind !== 'spring' || h.life < h.d.life * 0.7)).sort((a, b) => dist(a, h) - dist(b, h))[0];
  if (thing) { order(g, { kind: 'use', id: thing.id }); return 'use'; }
  const out = z.objects.find((o) => o.kind === 'exit'), next = ZONES[out.to];
  // not yet strong enough for the next land: hunt here first (with an attack order, which gives up on what cannot be reached)
  if (next && !next.safe && h.level < next.lvl + g.depth * 26 - 1) { const prey = g.mobs.filter((x) => !x.boss && !(x.far > g.t)).sort((a, b) => dist(a, h) - dist(b, h))[0]; if (prey) { order(g, { kind: 'move', x: prey.x, y: prey.y }); return 'hunt'; } const i = ORDER.indexOf(g.zoneKey); if (i > 0) { travel(g, ORDER[i - 1]); return 'back'; } }
  if (isSealed(g)) { const b = g.mobs.find((x) => x.id === g.bossId); order(g, { kind: 'move', x: b.x, y: b.y }); return 'boss'; }
  order(g, { kind: 'use', id: out.id }); return 'on';
}
