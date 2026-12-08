// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Second half of test/e2e.mjs: after a reload, Continue must bring back the same hero and journey.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const want = JSON.parse(sessionStorage.getItem('e2e'));
  const btn = document.querySelector('#continue');
  if (!want || btn.classList.contains('hidden')) throw new Error('no Continue button after reload');
  btn.click();
  for (let i = 0; i < 200 && G.mode !== 'play'; i++) await sleep(50);
  const g = G.g, h = g.hero, got = { cls: h.cls, level: h.level, xp: h.xp, gold: h.gold, inv: h.inv.length, weapon: h.eq.weapon.name, found: g.found.join() };
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`resumed ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
  if (!g.zone.safe) throw new Error('a resumed journey starts at the Keep');
  return 'ok: resumed ' + JSON.stringify(got);
})()
