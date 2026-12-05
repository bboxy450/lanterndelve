// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Second half of test/e2e.mjs: after a reload, Continue must bring back the same journey.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const want = JSON.parse(sessionStorage.getItem('e2e'));
  const btn = document.querySelector('#continue');
  if (!want || btn.classList.contains('hidden')) throw new Error('no Continue button after reload');
  btn.click();
  for (let i = 0; i < 200 && G.mode !== 'map'; i++) await sleep(50);
  const h = G.run.hero, got = { day: G.run.day, gold: h.gold, hp: h.hp, x: h.x, y: h.y, gone: G.run.world.objects.filter((o) => o.gone).length };
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`resumed ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
  return 'ok: resumed ' + JSON.stringify(got);
})()
