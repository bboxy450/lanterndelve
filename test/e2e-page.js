// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
//
// Runs inside the real page (see test/e2e.mjs). Plays the opening of a journey through the same
// pointer and keyboard events a player sends, and throws on the first thing that is not as it should be.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, what, ms = 20000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timed out waiting for: ' + what); await sleep(40); } };
  const check = (cond, what) => { if (!cond) throw new Error('check failed: ' + what); console.log('ok ' + what); };
  const gl = document.querySelector('#gl');
  const ptr = (target, type, x, y) => target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, isPrimary: true }));
  const clickTile = async (x, y) => {
    G.view.follow = false; G.view.centerOn(x, y, true); await sleep(150);
    const p = G.view.tileScreen(x, y);
    ptr(gl, 'pointermove', p.x, p.y); ptr(gl, 'pointerdown', p.x, p.y); ptr(gl, 'pointerup', p.x, p.y);
  };
  const idle = () => until(() => G.mode === 'map' && !G.lock && !document.querySelector('#modal'), 'the map to be idle');
  const press = (label) => { const b = [...document.querySelectorAll('#modal .btn')].find((e) => e.textContent.includes(label)); check(b, `a "${label}" button`); b.click(); };
  const W = 72, near = (o) => { let d = Infinity; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) d = Math.min(d, G.cm.dist[(o.y + dy) * W + o.x + dx] ?? Infinity); return d; };

  // Auto fights is on for a new player; this part plays by hand, so switch it off first
  check(G.auto && document.querySelector('#autofights').textContent.includes('on'), 'Auto fights starts on');
  document.querySelector('#autofights').click();
  check(!G.auto && localStorage.getItem('lanternmarch-auto') === '0', 'and the switch turns it off and remembers');

  // title -> a new journey
  check(!document.querySelector('#title').classList.contains('hidden'), 'title screen shows first');
  const { audio } = await import('./src/audio.js');
  check(audio.mode === 'title', 'and it is silent: no music before the journey starts');
  document.querySelector('#newgame').click();
  await until(() => document.querySelectorAll('#modal .heropick').length === 4, 'four heroes to choose from');
  document.querySelectorAll('#modal .heropick')[1].click(); // the Tidecaller
  await until(() => G.mode === 'map' && !G.lock, 'the journey to start');
  const h = G.run.hero, objs = G.run.world.objects;
  check(audio.mode === 'map', 'the music starts with the journey');
  check(h.cls === 'tide' && h.deck.length === 10 && h.hp === 80 && h.relics[0] === 'stormglass', 'a fresh Tidecaller with her Storm Glass');
  check(document.querySelector('#hp').textContent.includes(`${h.hp}/${h.maxHp}`), 'HUD shows health');

  // end the day with the keyboard
  G.run.seen.fill(1); G.view.syncVisibility(); // the test may see the whole map
  h.mp = 3;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
  await until(() => G.run.day === 2, 'day 2');
  check(h.mp > 10, 'movement refilled');

  // walk to the nearest pile of gold, over as many days as it takes
  const pile = objs.filter((o) => o.kind === 'gold' && !o.gone && G.cm.dist[o.y * W + o.x] < Infinity).sort((a, b) => G.cm.dist[a.y * W + a.x] - G.cm.dist[b.y * W + b.x])[0];
  if (pile) { // on some maps the first foes stand between the Keep and every coin
    const gold0 = h.gold, start = `${h.x},${h.y}`;
    for (let i = 0; i < 8 && !pile.gone; i++) { await clickTile(pile.x, pile.y); await sleep(200); await until(() => !G.view.walk, 'the walk to end'); if (G.mode !== 'map') break; await idle(); if (!pile.gone) window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })); }
    check(G.mode === 'map' ? pile.gone && h.gold > gold0 : true, 'gold picked up by walking over it');
    check(`${h.x},${h.y}` !== start, 'the hero moved');
  } else console.log('ok no gold in reach before the first fight on this map');

  // pick a fight with the nearest weak foes
  if (G.mode === 'map') {
    const foe = objs.filter((o) => o.kind === 'stack' && !o.gone && o.tier === 1 && near(o) < Infinity).sort((a, b) => near(a) - near(b))[0];
    check(foe, 'a reachable tier-1 foe');
    let seenFoeScene = false;
    for (let i = 0; i < 12 && G.mode === 'map'; i++) { await clickTile(foe.x, foe.y); await sleep(250); await until(() => !G.view.walk, 'the walk to end'); await sleep(700); const fightIt = document.querySelector('#modal .encounter .opt.red'); if (fightIt) { seenFoeScene = true; fightIt.click(); await sleep(300); } if (G.mode === 'map' && !G.lock) window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })); }
    check(seenFoeScene, 'the foes are met in a scene before the fight');
  }
  await until(() => G.mode === 'battle' && G.battle && !G.battle.busy, 'the battle to be ready');
  const b = G.battle, c = b.combat;
  check(document.querySelectorAll('#hand .card').length === c.hand.length && c.hand.length >= 5, 'the hand is on screen');
  check(document.querySelectorAll('.intent:not(.hidden)').length === c.living().length, 'every foe shows its intent');

  // play one attack by dragging the card onto a foe
  const atk = c.hand.find((x) => ['slash', 'splash', 'jolt'].includes(x.id)), el = b.cards.get(atk.uid), r = el.getBoundingClientRect();
  const foe0 = c.living()[0], aim = b.screen(b.unitPos(b.units[foe0.who], 0.5)), hp0 = foe0.hp + foe0.block, e0 = c.energy;
  ptr(el, 'pointerdown', r.left + r.width / 2, r.top + 30); ptr(window, 'pointermove', aim.x, aim.y); await sleep(60);
  check(b.targetFoe === foe0.who, 'dragging over a foe targets it');
  ptr(window, 'pointerup', aim.x, aim.y);
  await until(() => !b.busy, 'the card to resolve');
  check(c.energy < e0 && foe0.hp + foe0.block < hp0, 'the dragged card cost energy and hurt the foe');

  // Space ends the turn in a fight, as it ends the day on the map
  const turn0 = c.turn, day0 = G.run.day;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
  await until(() => (c.turn === turn0 + 1 && !b.busy) || c.over, 'Space to end the turn');
  check(G.run.day === day0, 'and the day did not end with it');

  // Auto: the built-in player takes a turn on screen, then hands back
  const plays0 = c.played + c.turn * 100;
  document.querySelector('#autoplay').click();
  await until(() => c.played + c.turn * 100 !== plays0 || c.over, 'the Auto player to act');
  check(document.querySelector('#autoplay').classList.contains('on') || c.over, 'Auto is on and playing');
  if (!c.over) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
  check(!b.auto, 'and A switches it off');
  check(!G.auto && document.querySelector('#autofights').textContent.includes('off'), 'the switch on the map follows the button in the fight');

  // finish the fight, take a card
  const result = await G.autoBattle();
  check(result === 'win', 'the opening fight is winnable (got ' + result + ')');
  await until(() => document.querySelector('#modal .cards .pick'), 'the reward');
  // pointing at a card spells out its words beside it
  const shown = document.querySelector('#modal .cards .card'); shown.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }));
  await sleep(320);
  const keys = document.querySelector('#keys'), need = (await import('./src/data.js')).cardKeys((await import('./src/data.js')).cardView(shown.inst)).length;
  check(need === 0 ? !keys : keys && keys.querySelectorAll('.key').length === need && keys.style.visibility === 'visible', `the card's ${need} words are explained beside it`);
  document.querySelector('#modal .cards .pick').click();
  await idle();
  check(h.deck.length === 11, 'the reward card joined the deck');
  check(G.run.stats.fights === 1 && h.hp > 0, 'the fight was counted');

  // the hero screen: a second weapon goes to the pack, and a click swaps it in
  G.takeRelic('whetstone'); G.takeRelic('flint');
  check(h.pack.join() === 'flint', 'the second weapon went to the pack');
  document.querySelector('#level').click();
  await until(() => document.querySelector('#modal .doll'), 'the hero screen');
  const doll = document.querySelector('#modal .doll');
  check(doll.querySelectorAll('.slot').length === 10 && doll.querySelector('[data-slot=weapon] img') && doll.querySelector('[data-slot=sig].sig img'), 'ten slots around the portrait, weapon and signature filled');
  document.querySelector('#modal .slots [data-relic=flint]').click();
  check(h.relics.includes('flint') && h.pack.join() === 'whetstone', 'clicking the packed relic wore it and packed the other');
  check(document.querySelector('#modal .slots [data-relic=whetstone]') && document.querySelectorAll('#relics .relic:not(.potion)').length === h.relics.length && document.querySelectorAll('#relics .potion').length === h.potions.length, 'the screen and the top bar follow');
  [...document.querySelectorAll('#modal .btn')].find((b) => b.textContent === 'Close').click();

  // a place opens as a scene with its choices; the minimap names the region
  G.interact(objs.find((o) => o.kind === 'camp' && !o.gone));
  await until(() => document.querySelector('#modal .encounter .scene img'), 'the campfire scene');
  check(document.querySelectorAll('#modal .opt').length === 3 && document.querySelector('#modal .scene small').textContent.length > 3, 'three choices, and the region is named');
  [...document.querySelectorAll('#modal .opt')].pop().click();
  await idle();
  check(!document.querySelector('#minimap').classList.contains('hidden') && document.querySelector('#minimap small').textContent.length > 3, 'the minimap is up and names the region');

  // the journey is saved
  const save = JSON.parse(localStorage.getItem('lanternmarch-save'));
  check(save && save.day === G.run.day && save.hero.deck.length === 11, 'autosave is current');
  sessionStorage.setItem('e2e', JSON.stringify({ day: G.run.day, gold: h.gold, hp: h.hp, x: h.x, y: h.y, gone: objs.filter((o) => o.gone).length }));
  return `ok: day ${G.run.day}, ${h.hp}/${h.maxHp} hp, ${h.gold} gold, ${h.deck.length} cards`;
})()
