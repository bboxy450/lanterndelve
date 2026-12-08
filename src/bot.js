// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.

// A plain player with no hands: it gives the same orders a person does (sim.js), a few times a second.
// The tests ride whole journeys with it, and the page test uses it to play the real page.
// Its rule: fight what is near, pick up what falls, wear what scores higher, open what can be opened,
// then walk to the way on. At home it sells, stocks up on draughts and goes back to the deepest land
// it is strong enough for.

import { SKILLS, HEROES, ZONES, ORDER, MAX_RANK } from './data.js';
import { order, cast, canCast, drink, equip, sell, buyPotion, gamble, gamblePrice, potionPrice, learn, travel, respawn, itemScore, isSealed, rankOf, INV } from './sim.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function botThink(g) {
  const h = g.hero, z = g.zone, who = HEROES[h.cls];
  if (h.dead) { respawn(g); return 'respawn'; }
  if (h.life < h.d.life * 0.45) drink(g, 'life');
  if (h.mana < h.d.mana * 0.25) drink(g, 'mana');
  // wear anything better, spend skill points on the newest skill that can still grow
  for (let i = h.inv.length - 1; i >= 0; i--) { const it = h.inv[i], keys = Object.keys(h.eq).filter((k) => k.startsWith(it.slot)), worn = keys.map((k) => itemScore(h.eq[k])); if (keys.length < (it.slot === 'charm' ? 2 : 1) || itemScore(it) > Math.min(...worn)) equip(g, i); }
  while (h.points > 0) { const id = [...who.skills].reverse().find((s) => h.ranks[s] && h.ranks[s] < MAX_RANK); if (!id || !learn(g, id)) break; }
  if (z.safe) {
    while (h.inv.length) sell(g, 0);
    while (h.potions.life < 5 && h.gold >= potionPrice(g)) buyPotion(g, 'life');
    while (h.potions.mana < 3 && h.gold >= potionPrice(g)) buyPotion(g, 'mana');
    while (h.gold >= gamblePrice(g) * 2 && h.inv.length < INV - 2) gamble(g);
    const ok = ORDER.filter((k) => g.found.includes(k) && ZONES[k].lvl + g.depth * 26 <= h.level + 2);
    if (ok.length) { travel(g, ok[ok.length - 1]); return 'travel'; }
    const out = z.objects.find((o) => o.kind === 'exit'); order(g, { kind: 'use', id: out.id }); return 'leave';
  }
  if (h.inv.length >= INV - 1 || (h.potions.life === 0 && h.life < h.d.life * 0.5 && h.gold >= potionPrice(g) * 2)) { travel(g, 'keep'); return 'home'; }
  const foes = g.mobs.filter((m) => !(m.far > g.t) && dist(m, h) < 8.5 && (m.awake || dist(m, h) < 7)).sort((a, b) => dist(a, h) - dist(b, h));
  const cur = h.order && h.order.kind === 'attack' ? g.mobs.find((x) => x.id === h.order.id && dist(x, h) < 26) : null, m = cur || foes[0]; // stay on a foe once chosen
  if (m) {
    const near = (r) => g.mobs.filter((f) => dist(f, h) < r).length, d = dist(m, h);
    for (const id of [...who.skills].reverse()) {
      if (!canCast(g, id)) continue;
      const s = SKILLS[id];
      const good = s.kind === 'nova' ? near(s.r - 0.3) >= (m.boss || m.champ ? 1 : 2) : s.kind === 'cone' ? d < s.r - 0.5 : s.kind === 'buff' ? d < 5 && (m.boss || m.champ || foes.length >= 2) && !h.buffs[id === 'thunderhead' ? 'storm' : id]
        : s.kind === 'sentry' ? foes.length >= 2 || m.boss : s.kind === 'dash' ? d > 3 && d < s.range : d < (s.range || 8);
      if (good && cast(g, id, m.x, m.y)) return id;
    }
    order(g, { kind: 'attack', id: m.id }); return 'attack';
  }
  if (h.order && h.order.kind !== 'move') return 'busy'; // finish what was begun: the way there may lead away first
  const loot = g.drops.filter((d) => d.item && !d.far && dist(d, h) < 9).sort((a, b) => dist(a, h) - dist(b, h))[0];
  if (loot && h.inv.length < INV) { order(g, { kind: 'pick', id: loot.id }); return 'pick'; }
  const thing = z.objects.filter((o) => !o.used && ['chest', 'stone', 'spring'].includes(o.kind) && !o.far && dist({ x: o.x + 0.5, y: o.y + 0.5 }, h) < 9 && (o.kind !== 'spring' || h.life < h.d.life * 0.7)).sort((a, b) => dist(a, h) - dist(b, h))[0];
  if (thing) { order(g, { kind: 'use', id: thing.id }); return 'use'; }
  const out = z.objects.find((o) => o.kind === 'exit'), next = ZONES[out.to];
  // not yet strong enough for the next land: hunt here first (with an attack order, which gives up on what cannot be reached)
  if (next && !next.safe && h.level < next.lvl + g.depth * 26 - 1) { const prey = g.mobs.filter((x) => !x.boss && !(x.far > g.t)).sort((a, b) => dist(a, h) - dist(b, h))[0]; if (prey) { order(g, { kind: 'attack', id: prey.id }); return 'hunt'; } const i = ORDER.indexOf(g.zoneKey); if (i > 0) { travel(g, ORDER[i - 1]); return 'back'; } }
  if (isSealed(g)) { const b = g.mobs.find((x) => x.id === g.bossId); order(g, dist(b, h) < 9 ? { kind: 'attack', id: b.id } : { kind: 'move', x: b.x, y: b.y + 3 }); return 'boss'; }
  order(g, { kind: 'use', id: out.id }); return 'on';
}
