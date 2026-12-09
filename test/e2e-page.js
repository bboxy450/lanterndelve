// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
//
// Runs inside the real page (see test/e2e.mjs). Plays the opening of a journey through the same pointer
// and keyboard events a player sends, and throws on the first thing that is not as it should be.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, what, ms = 25000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timed out waiting for: ' + what); await sleep(40); } };
  const check = (cond, what) => { if (!cond) throw new Error('check failed: ' + what); console.log('ok ' + what); };
  const gl = document.querySelector('#gl'), Sim = G.sim;
  const ptr = (type, x, y, button = 0) => (type === 'pointerdown' ? gl : window).dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button, pointerId: 1, bubbles: true, isPrimary: true }));
  const key = (k) => { dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })); };
  const press = (label) => { const b = [...document.querySelectorAll('#modal .btn')].find((e) => e.textContent.includes(label)); check(b, `a "${label}" button`); b.click(); };
  const idle = () => until(() => G.mode === 'play' && !document.querySelector('#modal') && !G.onDark, 'the game to be running');
  const cards = () => document.querySelectorAll('#modal .cards .opt');
  const settle = async () => { for (let i = 0; i < 200 && (h.offers.length || cards().length); i++) { if (cards().length) cards()[0].click(); await sleep(60); } await idle(); }; // take the first card of whatever is on the table

  // title -> a new journey
  check(!document.querySelector('#title').classList.contains('hidden') && G.mode === 'title', 'the title screen shows first');
  const { audio } = await import('./src/audio.js');
  check(audio.mode === 'title', 'and it is silent');
  document.querySelector('#newgame').click();
  await until(() => document.querySelectorAll('#modal .heropick').length === 4, 'four heroes to choose from');
  document.querySelectorAll('#modal .heropick')[3].click(); // the Duskblade
  await until(() => G.mode === 'play', 'the journey to start'); await idle();
  const g = G.g, h = g.hero;
  check(h.cls === 'dusk' && g.zone.safe && h.level === 1 && h.ranks.knives === 1, 'a fresh Duskblade at the Keep, with her first skill');
  check(document.querySelector('#life span').textContent === `${h.d.life}/${h.d.life}` && document.querySelectorAll('#slots .skill').length === 6, 'the bar shows life, five attacks and a draught');
  check(document.querySelector('#zone').textContent.includes("Wardens' Keep"), 'and where she is');

  // walk by holding the left button on the ground
  const x0 = h.x, y0 = h.y, to = G.view.screenOf(h.x + 3, h.y + 2);
  ptr('pointermove', to.x, to.y); ptr('pointerdown', to.x, to.y);
  await until(() => Math.hypot(h.x - x0, h.y - y0) > 1.5, 'the hero to walk toward the pointer'); ptr('pointerup', to.x, to.y);
  check(true, 'holding the button walks her there');
  // W A S D walks too
  const y1 = h.y; dispatchEvent(new KeyboardEvent('keydown', { key: 'w', bubbles: true })); await sleep(500); dispatchEvent(new KeyboardEvent('keyup', { key: 'w', bubbles: true }));
  check(h.y < y1 - 0.5, 'W walks up the screen');

  // the pack opens and closes; nothing casts itself at home
  key('i'); await until(() => document.querySelector('#modal .sheet2'), 'the pack window');
  check(document.querySelectorAll('#modal .grid .item').length === Sim.INV && document.querySelectorAll('#modal .worn .item').length === 7, 'the pack has 24 places and the hero seven slots');
  press('Close'); await idle();
  key('k'); await until(() => document.querySelectorAll('#modal .skillrow').length === 4, 'the skills window'); press('Close'); await idle();
  await sleep(300); check(!h.cds.knives, 'no skill casts itself at home');

  // the quartermaster: buy a draught with real clicks
  h.gold = 500; const shop = g.zone.objects.find((o) => o.kind === 'merchant'); Sim.order(g, { kind: 'use', id: shop.id });
  await until(() => document.querySelector('#modal .shop'), 'the quartermaster to open');
  const had = h.potions.life; [...document.querySelectorAll('#modal .shop .btn')][0].click(); await sleep(100);
  check(h.potions.life === had + 1 && h.gold < 500, 'a red draught bought'); press('Close'); await idle();

  // out by the road: click the way on
  const out = g.zone.objects.find((o) => o.kind === 'exit'), ps = G.view.screenOf(out.x + 0.5, out.y + 0.5, 0.4);
  if (ps.y > 40 && ps.y < innerHeight - 140 && ps.x > 0 && ps.x < innerWidth) { ptr('pointermove', ps.x, ps.y); await sleep(100); ptr('pointerdown', ps.x, ps.y); ptr('pointerup', ps.x, ps.y); } else Sim.order(g, { kind: 'use', id: out.id });
  await sleep(300); if (g.zoneKey === 'keep' && !(h.order && h.order.kind === 'use')) Sim.order(g, { kind: 'use', id: out.id });
  await until(() => g.zoneKey === 'vale' && G.view.z === g.zone, 'the Lantern Vale', 40000); await idle();
  await until(() => document.querySelector('#zone').textContent.includes('Lantern Vale'), 'the bar to name the Vale');
  check(g.mobs.length > 30 && g.found.includes('vale'), `the Vale, full of foes (${g.mobs.length})`);

  // find a pack and walk near: the blows and the knives come by themselves
  const near = () => [...g.mobs].filter((m) => !m.boss).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
  h.d.life = h.life = 9999; // the test is about the hands, not about surviving
  const kills = h.kills; let threw = false;
  await until(() => { if (cards().length) cards()[0].click(); threw ||= h.cds.knives > 0; const m = near(); if (m && Math.hypot(m.x - h.x, m.y - h.y) > 1.2) Sim.order(g, { kind: 'move', x: m.x, y: m.y }); return h.kills > kills && threw; }, 'a foe to fall to blows nobody pressed a key for', 60000);
  Sim.order(g, { kind: 'move', x: h.x, y: h.y });
  check(h.xp > 0 && threw, 'foes fall to her blows and her knives, and she learns from it');
  check(G.view.mobs.size > 0, 'the land shows its foes');
  g.wave = Infinity; // from here on the test is about windows: no more hordes

  // a level puts three cards on the table and the game waits; key 2 takes the second
  await idle(); const lv = h.level; Sim.gainXp(g, 6000);
  await until(() => cards().length === 3, 'three cards for the level');
  const t0 = g.t; await sleep(300); check(g.t === t0, 'the game waits while you choose');
  const left = h.offers.length, c2 = Sim.offer(g).cards[1]; key('2'); await until(() => h.offers.length === left - 1, 'the choice to be taken');
  check(c2.t === 'perk' ? h.perks[c2.key] > 0 : h.ranks[c2.id] > 0, `key 2 took the second card (${c2.t} ${c2.key || c2.id}), level ${lv} to ${h.level}`);
  await settle();
  // a chest: two things to wear, or the forge; a click on the forge makes the weapon +1
  h.offers.push({ kind: 'chest', lvl: 3, least: 'magic' }); await until(() => cards().length === 3, 'the chest to open its three cards');
  const fi = Sim.offer(g).cards.findIndex((c) => c.t === 'forge'), fk = Sim.offer(g).cards[fi].key, was0 = h.eq[fk].name;
  cards()[fi].click(); await until(() => !h.offers.length, 'the forge to be chosen'); check(h.eq[fk].name === was0 + ' +1', `the forge: ${h.eq[fk].name}`); await idle();

  // something on the ground: click its name to pick it up
  g.drops.push({ id: g.nextId++, x: h.x + 0.75, y: h.y + 0.6, item: Sim.makeItem(g.rng, 3, { least: 'rare', slot: 'weapon' }) });
  await until(() => document.querySelector('.droplabel:not(.hidden)'), 'the name of what fell');
  await settle(); const n = h.inv.length; document.querySelector('.droplabel:not(.hidden)').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
  await until(() => h.inv.length === n + 1, 'the item to be picked up');
  await settle(); key('i'); await until(() => document.querySelector('#modal .grid .item:not(.empty)'), 'it to show in the pack');
  const was = h.eq.weapon; document.querySelector('#modal .grid .item:not(.empty)').click(); await sleep(100);
  check(h.eq.weapon !== was && h.inv.includes(was), 'a click wears it and puts the old one in the pack'); press('Close'); await idle();

  // the lantern's road home, and the save
  await settle();
  key('t'); await until(() => g.zone.safe && G.view.z === g.zone, 'the road home'); await idle();
  check(g.back && g.back.key === 'vale', 'home, with the way back remembered');
  await sleep(300);
  const want = { cls: h.cls, level: h.level, xp: h.xp, gold: h.gold, inv: h.inv.length, weapon: h.eq.weapon.name, found: g.found.join() };
  localStorage.setItem('lanterndelve-save', Sim.saveGame(g)); sessionStorage.setItem('e2e', JSON.stringify(want));
  return 'ok: opening ' + JSON.stringify(want);
})()
