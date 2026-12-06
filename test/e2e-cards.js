// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
//
// Runs inside the real page, in a test battle (see test/e2e.mjs). Plays every card in the game, plain
// and upgraded, through the battle screen itself: the hand, the chooser, the event animations. The foes
// are kept alive and the hero healthy so that the fight lasts; what each card does is checked by
// test/sim.mjs. This checks that the screen can show all of it without throwing.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, what, ms = 15000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timed out waiting for: ' + what); await sleep(15); } };
  await until(() => G.battle && !G.battle.busy, 'the battle to be ready');
  const b = G.battle, c = b.combat, { CARDS, ENCHANTS, enchantsFor } = await import('./src/data.js');
  const play = async (id, up, ench) => {
    if (c.over) throw new Error('the fight ended before ' + id);
    if (c.hand.length > 5) { b.endTurn(); await until(() => !b.busy, 'the foes to act'); }
    for (const f of c.living()) if (f.hp !== 1) { f.hp = f.maxHp = 9999; b.dispOf(f.who).hp = 9999; }
    c.player.hp = c.player.maxHp = 999; c.energy = 9; b.energyShown = 9;
    if (CARDS[id].corpse && !c.fallenFoe()) c.foes[0].corpse = true;
    const card = { uid: 5000 + played * 2 + (up ? 1 : 0), id, up, ...(ench ? { ench } : {}) }; c.hand.push(card); c.cardCount++; b.addCard(card.uid);
    b.playCard(card.uid, c.living()[0].who);
    if (CARDS[id].choose) {
      const opts = document.querySelectorAll('.chooser .opt:not(.stone)');
      if (opts.length !== CARDS[id].choose.length) throw new Error(`${id}: the chooser shows ${opts.length} options`);
      opts[played % opts.length].click(); chosen++;
    }
    await until(() => !b.busy, `${id}${up ? '+' : ''} to resolve`);
    if (c.hand.includes(card)) throw new Error(`${id}${up ? '+' : ''} was not played`);
    played++; if (played % 80 === 0) console.log(`${played} played, ${Math.round(performance.now() / 1000)} s`);
    // Every Power ever played would still be in force, and with thirty of them answering every hit each later
    // play takes seconds. This checks the screen, not the pile-up: keep at most six at a time, and never the ones that play more cards.
    for (const k of Object.keys(c.player.pw)) seenPowers.add(k);
    if (Object.keys(c.player.pw).length > 6 || ['order', 'spree', 'chainreact', 'chamber'].some((k) => c.player.pw[k])) { c.player.pw = {}; b.disp.player.pw = {}; for (const f of c.foes) for (const k in f.st) if (k !== 'str') { f.st[k] = 0; b.dispOf(f.who).st[k] = 0; } }
  };
  let played = 0, chosen = 0; const seenPowers = new Set();
  c.foes[0].hp = 1; await play('slash', false); // someone falls first, so the bones are there to spend
  if (c.foes[0].alive || !b.units[0].bones) throw new Error('a slain foe left no bones on the field');
  for (const id of Object.keys(CARDS)) if (!CARDS[id].unplayable) for (const up of [false, true]) if (!up || CARDS[id].up) await play(id, up);
  // every potion, from the belt on screen
  const { POTIONS } = await import('./src/data.js'); let drunk = 0;
  for (const key of Object.keys(POTIONS)) { if (POTIONS[key].passive) continue; c.potions.length = 0; c.potions.push(key); b.refresh(); const bottle = document.querySelector(`#belt [data-potion=${key}]`); if (!bottle) throw new Error(`no ${key} on the belt`); bottle.click(); await until(() => !b.busy, `${key} to resolve`); if (c.potions.includes(key)) throw new Error(`${key} was not used`); drunk++; }
  // every enchantment, on the first three cards that can carry it
  let enchanted = 0;
  for (const k of Object.keys(ENCHANTS)) for (const id of Object.keys(CARDS).filter((x) => enchantsFor({ id: x }).includes(k)).slice(0, 3)) { await play(id, false, k); enchanted++; }
  if (!document.querySelector('#hand .card.ench .rune') && !c.hand.some((x) => x.ench)) console.log('note: no enchanted card left in hand to look at');
  b.endTurn(); await until(() => !b.busy, 'the last turn to pass');
  return `ok: ${played} cards played on screen, ${enchanted} of them enchanted, ${chosen} through the chooser, ${drunk} potions used, ${seenPowers.size} powers shown`;
})()
