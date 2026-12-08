// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Third part of test/e2e.mjs: the built-in player rides the real page (view, sounds, windows and all) at
// eight times the speed. Whatever the page throws fails the run; so does a hero who gets nowhere.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 200 && G.mode !== 'play'; i++) await sleep(50);
  const g = G.g, h = g.hero, t0 = g.t, seen = new Set();
  for (let i = 0; i < 900 && g.t - t0 < 420; i++) { // seven minutes of the game
    await sleep(100); seen.add(g.zoneKey);
    const m = document.querySelector('#modal'); if (m) { const b = m.querySelector('.btn'); if (b) b.click(); } // the bot has no eyes for windows: close what opens
    if (G.view.z === g.zone) for (const x of g.mobs) if (G.view.mobs.has(x.id) && !G.view.mobs.get(x.id).g.parent) throw new Error('a foe drawn but not in the scene');
  }
  const got = { minutes: +((g.t - t0) / 60).toFixed(1), level: h.level, kills: h.kills, deaths: h.deaths, lands: [...seen].join() };
  if (got.minutes < 3) throw new Error('the page ran too slowly to judge: ' + JSON.stringify(got));
  if (h.level < 3 || h.kills < 20 || !seen.has('vale')) throw new Error('the hero got nowhere: ' + JSON.stringify(got));
  return 'ok: soak ' + JSON.stringify(got);
})()
