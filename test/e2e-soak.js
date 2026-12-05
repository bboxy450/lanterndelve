// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
//
// Runs inside the real page (see test/e2e.mjs). A plain player rides the first days of a journey through
// the real screen: it clicks tiles to travel, answers every scene and picker the game opens, fights with
// the first card that can be played, ends days with the keyboard, and takes a waygate. It is topped up
// before each fight, because this checks that the game holds together, not that the bot is any good.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const World = await import('./src/world.js'), W = World.W, gl = document.querySelector('#gl'), r = G.run, h = r.hero;
  const ptr = (type, x, y) => gl.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, isPrimary: true }));
  const clickTile = async (x, y) => { G.view.follow = false; G.view.centerOn(x, y, true); await sleep(60); const p = G.view.tileScreen(x, y); ptr('pointermove', p.x, p.y); ptr('pointerdown', p.x, p.y); ptr('pointerup', p.x, p.y); };
  const seen = { scenes: new Set(), kinds: new Set(), fights: 0, days: 0, gates: 0, picks: 0 };
  // answer whatever the game is asking until the map is idle again
  let asked = '', again = 0, watched = null;
  document.querySelector('#autofights').click();
  if (!G.auto || localStorage.getItem('lanternmarch-auto') !== '1') throw new Error('the Auto fights switch did not turn on');
  const settle = async () => {
    for (let n = 0; n < 3000; n++) {
      if (h.hp <= 0 || G.won) return;
      if (G.mode === 'battle') { // Auto fights is on: the battle plays itself, and this only watches
        if (G.battle && !G.battle.combat.over) { if (!G.battle.auto) throw new Error('Auto fights is on, but the battle is waiting for a player'); if (G.battle !== watched) { watched = G.battle; seen.fights++; } G.battle.combat.player.hp = G.battle.combat.player.maxHp; }
        await sleep(30); continue;
      }
      const m = document.querySelector('#modal');
      if (m) {
        const scene = m.querySelector('.encounter'), opt = m.querySelector('.encounter .opt:not(:disabled)'), pick = m.querySelector('.pick, .relicpick'), btn = [...m.querySelectorAll('.btn:not(:disabled)')].pop();
        const title = m.querySelector('h2')?.textContent || '';
        if (scene) seen.scenes.add(title);
        again = title === asked ? again + 1 : 0; asked = title;
        // take what is offered; a shop keeps offering, so after a few rounds of the same dialog, leave
        if (opt && again < 6) opt.click(); else if (pick && again < 3) { pick.click(); seen.picks++; } else if (btn) btn.click(); else if (opt) [...m.querySelectorAll('.encounter .opt:not(:disabled)')].pop().click(); else throw new Error('a dialog with no way out: ' + m.textContent.slice(0, 80));
        await sleep(40); continue;
      }
      if (!G.lock && !G.view.walk) return;
      await sleep(25);
    }
    throw new Error(`the game never came back to the map (mode ${G.mode}, lock ${G.lock}, dialog "${asked}")`);
  };
  const SAFE = ['chest', 'camp', 'forge', 'altar', 'tower', 'stone', 'house', 'mine', 'archive', 'spring', 'stack', 'merchant', 'purge', 'gate', 'circle'];
  const skip = new Set(), t0 = Date.now();
  let stuck = 0, last = '';
  while (seen.days < 14 && Date.now() - t0 < 150000 && h.hp > 0) {
    await settle();
    const cost = (o) => { const p = World.pathTo(r, G.cm, o.x, o.y); return p ? p.steps[p.steps.length - 1].cost : Infinity; };
    const wants = r.world.objects.filter((o) => !o.gone && !o.used && !skip.has(o.id) && r.seen[o.y * W + o.x] && SAFE.includes(o.kind) && !(o.kind === 'mine' && o.owned) && !(o.kind === 'spring' && o.at === r.week) && !(o.kind === 'gate' && seen.gates) && World.dangerOf(o) <= 3)
      .map((o) => [cost(o), o]).filter(([c]) => c < Infinity).sort((a, b) => a[0] - b[0]);
    const now = `${h.x},${h.y},${r.day},${wants.length}`;
    stuck = now === last ? stuck + 1 : 0; last = now;
    if (!wants.length || h.mp < 1 || stuck > 2) {
      if (stuck > 2 && wants.length) skip.add(wants[0][1].id);
      const d = r.day; window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })); await sleep(60); await settle();
      if (r.day !== d) seen.days++;
      continue;
    }
    const o = wants[0][1], before = h.gold;
    h.hp = h.maxHp;
    await clickTile(o.x, o.y); await sleep(80); await settle();
    if (o.used || o.gone || o.owned || o.at === r.week) seen.kinds.add(o.kind);
    if (o.kind === 'gate' && Math.hypot(h.x - o.x, h.y - o.y) > 3) { seen.gates++; seen.kinds.add('gate'); }
  }
  await settle();
  const save = JSON.parse(localStorage.getItem('lanternmarch-save') || 'null');
  if (h.hp > 0 && (!save || save.day !== r.day)) throw new Error('the journey was not saved as it went');
  if (seen.fights < 4 || seen.kinds.size < 5 || seen.scenes.size < 5 || seen.days < 3) throw new Error('too little happened: ' + JSON.stringify({ ...seen, scenes: [...seen.scenes], kinds: [...seen.kinds] }));
  return `ok: ${seen.days} days, ${seen.fights} fights, ${seen.picks} picks, level ${h.level}, ${h.deck.length} cards, ${h.relics.length + h.pack.length} relics, waygates ${seen.gates}; visited ${[...seen.kinds].join(' ')}; scenes: ${[...seen.scenes].join(' | ')}`;
})()
