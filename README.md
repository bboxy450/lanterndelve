# Lanternmarch

An adventure map with deck-building battles, in 3D pixel art, in your browser. You build the deck;
by default it fights for itself, the same way every time, and you can take the cards back whenever you like.

The Gloom has swallowed the vale. You ride out from the Wardens' Keep with a lantern and ten cards.
Cross seven lands, claim mines, forge and prune your deck, break the five sigils, and put out the
Gloom King. A journey is about sixty days and ninety fights.

**[Play it](https://bboxy450.github.io/lanternmarch/)**

![A battle in the forest](media/battle.png)

![The adventure map](media/map.png)

![Where the Cinder Marches meet the Rimewaste and the Thunder Steps](media/regions.png)

![A sigil warden's lair, opened as a scene](media/encounter.png)

![A card that asks which](media/choose.png)

![Four heroes](media/heroes.png)

![Cards, each with its own picture](media/cards.png)

![Choosing an enchantment at a rune circle](media/enchant.png)

![Pointing at a card explains its words beside it](media/keywords.png)

![Sentries in front of the hero, the Wisp at the shoulder, potions on the belt](media/sentries.png)

![The hero screen](media/hero.png)

![Earth, Air, Water and Storm cards in hand](media/hand.png)

![A fallen foe's bones, with the blades that feed on a quick turn](media/fallen.png)

## What is in it

- **An adventure map.** 72 by 54 tiles, different for every seed. You have movement for each day,
  roads are faster, and the fog lifts as you ride. Foes hold the tiles around them: you can step in,
  but not past. A minimap shows what you have seen; click it to look there.
- **Seven lands.** The Lantern Vale around your Keep, the Drowned Mire, the Bone Barrows, the Cinder
  Marches with their lava, the Rimewaste under snow, the Thunder Steps, and the Hollow around the
  throne. Each has its own ground, trees, weather (on the map and over a fight), battlefield and foes, and the far ones make their
  foes stronger. Five of them hold a sigil warden; take them in any order.
- **Time matters.** Days do not heal you: victories restore a little, campfires and the Keep more.
  Every week foes grow hardier and the Keep offers a new muster, and from the fifteenth week the
  Gloom drains you at each dawn.
- **Places.** Gold and chests, campfires (rest or hone a card), rune forges (upgrade a card), still
  pools (remove a card), mines (gold every day, more from the deep ones), relic altars, watchtowers,
  wandering merchants, and your Keep for rest, trade and the weekly muster. Standing stones teach a
  point of Attack, Defense or Lore. Sunken archives hold rare cards. Moonwells mend you and give the
  day back, once a week. Waygates, one by the Keep and one near every warden, carry you between any
  two you have found. The best places are guarded, and what is guarded is worth more.
- **Every place is a scene.** A visit opens a small diorama of the place in its own land, with whoever
  guards it standing in front, and the choices listed with what each one costs and gives. Foes on the
  road are met the same way: who they are, what hurts them, and a choice to fight or fall back to
  where you rode in from. `Enter` takes the first choice, `Esc` the way out.
- **Battles with cards.** Three energy and five cards a turn. Foes show what they will do next.
  Block, Might, Weakened and Exposed. 155 cards, nearly all with an upgrade, 40 relics and 10 potions. Every card has its own picture: a backdrop
  painted for its element, its subject turned its own way, and a sheen across the rare ones.
- **Elements that react.** Cards of Fire, Water, Oil, Frost and Storm leave marks on what they
  touch, and marks react. Soak a foe in Oil and light it: Explosion. Drench the field and call the
  lightning: Conduct. Chill what is Wet: Frozen, which stuns it (its turn is lost, and so is what it
  meant to do), and then Shatter it for double; it stays stunned. Earth stuns without ice, and
  poisons: damage every turn, through Block, that never fades. Nobody is stunned twice running. Fire on water makes Steam,
  water on fire Scalds. Foes are weak to some elements and shrug off others, and the elements you
  wield wash over you too. The book in the top bar lists every reaction.
- **Elements that shape your hand.** Earth holds cards between turns, and a held Boulder grows. Air
  tosses cards away and draws new ones, and some cards do something when tossed. Water makes the next
  cards cheaper. Storm charges the attacks in your hand. Then the specials: a Meteor that lands next
  turn, a Static Field that takes a fifth of every foe's health, a Funeral Pyre that makes each death
  hurt the rest, and Resonance, which draws a card whenever you set off a reaction.
- **Four ways to play a hand.** Air is the swift hand: free jabs, Throwing Knives that also fly when
  tossed, a Knife in the Dark that doubles on a foe not about to attack, a Killing Flourish that
  counts the cards you played, a Mercy Stroke that triples on a wounded foe. Earth is the wall: a
  Rampart that grows while held, Granite Skin that pays Block for every card you hold, a Landslide
  that throws your Block at every foe. Water is the spellbook: Wellspring pays for the first Water
  card each turn, Ripple casts your next card twice, Soothing Rain mends. Storm is raw damage:
  Chain Lightning leaps from foe to foe and fades, Ball Lightning scatters, Stormcaller answers
  every Storm card with a bolt.
- **The fallen.** A slain foe leaves its bones on the field. Bone Burst spends them to hurt every
  foe for half the dead one's health; Last Rites spends them for Energy and cards.
- **Enchantments.** A card can carry one enchantment, for good, and it changes the card itself. 41 of
  them. Some change numbers (Keen, Stout, Featherlight, Mounting). Some change when a card works
  (Eager plays itself as a battle begins, Dawnlit starts in your hand, Rooted and Brooding wait, Twinned
  works twice once a battle, Mirrored leaves copies, Windborne plays itself when tossed). Some change
  what a card is: Kindled, Drenched, Rimed, Tarred, Venomed and Charged turn an attack into another
  element, so it leaves that mark, sets off those reactions and counts for your relics. Some cut both
  ways (Volatile, Sooty, Fickle). You get them at rune circles on the map, from every broken sigil, at
  the Keep's Scriptorium, in three of the houses, and already written on some of the cards you find.
- **Cards that play themselves, and cards that play cards.** Eight enchantments turn a card into a
  trap that springs for free from wherever it lies, in your hand, your draw pile or your discard pile,
  once a turn: Reaping (a foe dies), Sparked (a reaction), Ashen (a card is Exhausted), Gallant (a foe is
  stunned), Heralded (you play a Power), Surfacing (your deck is shuffled), Vengeful (you were hurt) and
  Restless (every turn). Muster plays every Slash and Ward in your deck, Coronation every Power,
  Cloudburst every Storm and Water Attack, Rekindle every Fire card in your discard pile, Blade Storm
  every knife. Standing Order, Killing Spree and Chain Reaction play the top of your deck when a turn
  begins, a foe dies or a reaction goes off; Echo Chamber plays your first card each turn twice. Four
  rare relics do the same kind of thing. A turn can play itself forty times before it runs out of breath.
- **Cards from elsewhere.** Every offer of three ends on a card from outside your hero's elements, to
  combine with or to turn to. Hold three cards of an element and it becomes one of yours.
- **One heavy blow.** Flat bonuses favour many small hits, so there are percentages for the big ones:
  Heavy Hand, the Ogre's Gauntlet and the Mighty and Colossal enchantments multiply Attacks that cost 2
  or more, and Wind Up triples the next one. Maul, Worldsplitter, Giant Killer and Hammerfall (all your
  Energy in one blow) are there to be multiplied. Deep Reserves, Capacitor, Overclock, Stored Lightning,
  the Brass Dynamo, the Flywheel and the Storm Cell give Energy or keep what you did not spend.
- **Potions.** Three bottles on your belt, free to use in a fight, each aiming itself (with Auto on
  the built-in player uses them for you: it heals when hurt, opens hard fights with the rest, and never
  sits on a full belt): healing, fire,
  frost, Energy, Might, poison, a card played twice, the top three cards of your deck for nothing, and
  Phoenix Tears, which breaks instead of you dying. One fight in five leaves one; merchants and the
  Keep's Apothecary sell them; Brew and Field Alchemy make them; Unearth digs up a relic and leaves
  your deck for good.
- **Sentries, the Wisp and the forged blade.** Sentries are devices that fire by themselves at the end
  of each turn. The Wisp is a familiar that takes blows meant for you and strikes with its own health.
  Forging makes one blade and then makes it heavier. See [docs/summons.md](docs/summons.md).
- **Throwing Knives.** Palm Knives puts three in your hand. Each costs 0 and deals 4, played or tossed,
  and is gone for the battle once used or at the end of the turn. Whirling Steel makes every knife hit
  every foe.
- **Many hits, and what answers a hit.** Flurry hits four times, Needle Rain hits every foe three
  times, Hundred Cuts hits eight. Five powers answer every hit you land: Kindling (Burn), Venom Coat
  (Poison), Frostbitten Steel (Chill), Oiled Blades (Oil) and Sea Spray (Wet), and Bladework gives
  Block for each. Four hits set them off four times. The Splintered enchantment turns one hit into two.
- **Cards that do not add up in a straight line.** Maelstrom spends all your Energy and strikes once
  for each. Fork in the Road, Two-Faced Coin and Prism Flask ask you to choose when you play them.
  Whetted Edge and Shield Drill grow every time they are played. Ash Tally counts your Exhaust pile,
  Crescendo gets cheaper with every card before it, Riposte hits as hard as the foe was about to.
  Wild Surge plays the top of your deck for free. Reaper's Due pays back on a kill and Trophy Hunter
  pays in gold. Encore brings back the last card you played.
- **Levels and a hero screen.** Fights give experience. At each level a primary stat rises by itself
  (Attack, Defense or Lore, weighted by who you are) and you choose one of two skills to learn or
  deepen, from Basic to Expert: Vigor, Logistics, Scouting, Estates, Mending. The hero screen shows
  your portrait, stats and skills, with what you wear set around the portrait: one head, weapon,
  off hand and feet slot, two charms, three on the belt, and your signature relic. Only worn relics
  work. A relic that finds its slot full waits in the pack; click it to wear it in place of another.
- **Rival heroes.** Two heralds of the Gloom ride the map as you do. They take loose treasure, plunder
  relic altars, seize your mines, grow a level every week, and from the second week they hunt you.
  In battle a herald draws its moves like cards and carries the relics it has gathered; beat one and
  a relic it carried is yours.
- **A Keep worth building.** Rest and muster weekly, trade with the quartermaster, and raise a Forge
  (upgrades for gold), a Library (a card a week), Stables (more movement) and an Exchange (trade a
  card for one of three).
- **Strange houses.** Eleven small places with a short scene and a choice inside, each option with a
  stated price or risk: health for an upgrade, a wager at even odds, a relic that makes the heralds
  stronger. No house repeats until you have met them all.
- **Four heroes.** The Ember Warden (Fire and Oil), the Tidecaller (Water and Storm), the
  Rimeguard (Frost and Water) and the Duskblade (Air: quick blades and thrown knives). Each has a deck of their own, finds cards of their elements more
  often, and carries a signature relic that changes those cards.
- **25 kinds of foe**, five sigil wardens and the Gloom King. Wardens and the King have a hundred
  times the health of anything else (heralds five times, about 500): they are there to be broken by a deck that runs away with
  itself. A herald that catches you can be fought or, for 8 health, shaken off until it finds you again.
- **The look.** The scene is drawn at about 430 lines, tilt-shifted, bloomed and snapped to a few
  colour levels with an ordered dither. Every model is a handful of coloured boxes written in code,
  and the card art is those models photographed. No image or sound files: sound is synthesised too.
- **Your journey is saved** in the browser after every move. Reload and press Continue.

## How to play

| Input | Action |
| --- | --- |
| Click a tile or a thing on the map | Travel there. The dotted path is gold as far as today's movement reaches. |
| Drag, or `W` `A` `S` `D` | Look around |
| Mouse wheel, `+` `-` | Zoom |
| `Space` or `Enter` | End the day |
| `C` | Find the hero |
| Drag a card onto a foe | Play an attack. Drag other cards up onto the field. |
| Click a card, then a foe | The same, without dragging |
| `1` to `0` | Pick a card by its place in your hand |
| `Space` or `E` | End your turn |
| `A`, or the Auto button | Let the built-in player take your turns in a fight; press again to take over |
| Auto fights, on the map | On by default: every battle plays itself with the built-in player and you choose the rewards. Switch it off, or press `A` in a fight, to play the cards yourself |
| `Esc` | Put the card back |
| `F`, or the Speed button | 1x, 2x, 4x or 8x in a fight. It changes how long things take to show, never what happens |
| Point at a card | A column beside it explains its enchantment, its element and every keyword on it |

Add `?seed=1234` to the address to play a particular map.

## Sending a journey to someone

If something looks wrong, open the browser's console on the game's page and run this. It copies the
whole journey (the map's seed and everything that has changed on it) to the clipboard as one string:

```js
copy(G.dump ? G.dump() : JSON.stringify({ url: location.href, save: (await import('./src/world.js')).saveRun(G.run) }))
```

`World.loadRun(JSON.parse(text).save)` in `node` brings it back exactly.

## Auto-play, for balancing

The game can play itself. `src/auto.js` rides a whole journey with the same rules the game uses and
writes down every decision; `tools/autoplay.mjs` runs many and reports.

```sh
node tools/autoplay.mjs --runs 400            # 400 journeys in about two minutes, a report on stdout
node tools/autoplay.mjs --runs 40 --log       # also every action, to out/autoplay/<name>.jsonl
node tools/autoplay.mjs --arena --fights 240  # battles only: mid-journey decks against each land's foes
node tools/autoplay.mjs --hero dusk --seed 7  # one hero, other seeds
```

The report gives each hero's win rate, what ends runs, health lost and deaths by land and by kind of
fight, and for every card: how many decks held it, how often those decks won against what their
heroes win on average, how often it was played, and its damage and Block a play and per Energy. The
same for enchantments and relics. A snapshot is in [docs/autoplay-baseline.md](docs/autoplay-baseline.md).
The action log is one JSON object a line: `fight`, `turn` (hand, energy, foes), `play` (card, target,
cost, damage, Block, cards drawn, kills), `fought`, `offer` (what was offered, what was taken), `visit`, `end`.

The player is a plain greedy one (`rankMoves` in `src/combat.js`); the Auto button in a fight is the
same player, so you can watch what the numbers come from. A different player can be put in its place:
`--jev cards` lets a hosted choice model pick the reward cards and `--jev moves` lets it play the
battles card by card. It needs a decision-model file (see the top of the tool); the key is read at run
time and never stored. `--calls` caps what it may ask.

## Run it

There is no build step. Serve the folder and open it:

```bash
npm run serve        # python3 -m http.server 8377
open http://127.0.0.1:8377/
```

It must be served over http, because browsers do not load JavaScript modules from `file://`.

## Check it

```bash
npm test             # rules, then the real page in headless Chrome
node test/sim.mjs --runs 60    # also prints a balance table from 60 simulated journeys
node test/e2e.mjs https://bboxy450.github.io/lanternmarch/   # the same browser test against the deployed game
```

`test/sim.mjs` needs only Node 22 or newer. It checks the content tables, the card rules one by one,
every element reaction, holding, tossing, discounts and charges, the three heroes' relics, levels, the heralds' rules on the map and in battle, every house, the combat invariants under 2000 random fights (with two deliberately broken rules to prove the
checks can fail), 300 generated maps, movement, days, healing and the late-game drain, saving, and
whole journeys played by a simple bot. `test/e2e.mjs` also needs Google Chrome; set `CHROME` to its path if it is not in
`/Applications`.

## Layout

Everything is plain JavaScript modules and one stylesheet. Read it, change it, reload.

| Path | Contents |
| --- | --- |
| `index.html`, `style.css` | The page and all its styling |
| `src/data.js` | Every card, foe, relic, element, reaction, hero, herald, boon, building and house, as data |
| `src/combat.js` | The battle rules. No DOM: state in, events out |
| `src/world.js` | The adventure map: generation, movement, days, levels, the heralds' turn, houses, saving. No DOM |
| `src/gfx.js` | The renderer and the pixel-art post-processing |
| `src/models.js` | Every model, as lists of boxes |
| `src/worldview.js` | Draws the map |
| `src/battle.js` | Draws a battle and plays back combat events |
| `src/ui.js` | Icons, cards, dialogs, tooltips |
| `src/audio.js` | Synthesised sound and music |
| `src/main.js` | The loop and what the player can do on the map |
| `test/` | `sim.mjs` (rules), `e2e.mjs` and its page scripts (browser): the opening and a resume, every card played on the battle screen, and two weeks of a journey ridden through the real page |
| `tools/shot.mjs` | Drives headless Chrome: screenshots, clicks, scripts |
| `vendor/` | three.js r170 and two pixel fonts, with their licenses |

To add a card, add a line to `CARDS` in `src/data.js`. If it needs a new effect, add the op to
`playCard` in `src/combat.js` and its sentence to `cardText`. Reactions live in one function,
`Combat.touch()`; a hero is one entry in `HEROES` plus a relic with `mods`. To add a foe, add a line to `FOES`, a
model in `src/models.js`, and put it in a group in `GROUPS`.

## Limits

- Tested in desktop Chrome. Touch input uses the same pointer events but has not been tried on a
  phone, and small screens are only roughly laid out.
- Balance was tuned against a simple bot (it wins a little over half its journeys, and plays the
  elements badly) and from reading how the
  genre's best games pace damage, healing and rewards. No person has finished a full journey yet.
- No formal (TLA+) model of the battle state machine yet; the invariants are checked by random play
  in `test/sim.mjs`.

## Credits and license

MIT. See [ATTRIBUTION.md](ATTRIBUTION.md) for what this project owes others, most of all
[Cinderwatch](https://github.com/kevintngo/cinderwatch) by Kevin Ngo for the look, and for how to
credit Lanternmarch if you reuse any of it.
