# Lanterndelve

An autobattler action RPG in 3D pixel art, in your browser. Your hero strikes and casts by itself:
you only move and dodge, through hordes that keep coming. Seven lands, the wardens who hold the roads,
elements that set each other off, and things to wear that the dark drops.

**[Play it](https://bboxy450.github.io/lanterndelve/)**

![Oil, then fire](media/fight.png)

![Four heroes](media/heroes.png)

![The Keep: home, the quartermaster, the waygate and the road out](media/keep.png)

![The road through the Drowned Mire](media/storm.png)

![A warden ahead](media/blades.png)

Lanterndelve is the sister of [Lanternmarch](https://github.com/bboxy450/lanternmarch) and runs on the
same engine: the same renderer, the same box models, the same lands, foes and elements. Lanternmarch is
an adventure map with card battles, in turns. This one is in real time, and the fighting runs itself:
you choose where to stand, what to wear and which skills to deepen.

## What is in it

- **You move, the hero fights.** The plain attack strikes whenever a foe is in reach: a blade cuts
  every foe in a ring around you, a bolt flies at the nearest one. Every skill you have learned casts
  itself as soon as it is ready and has something worth casting at: a bolt at the nearest foe, a
  burst where they are thickest, a ring when they are close, a shield when they press in. Skills cost
  nothing but their cooldown. Your part is where to stand: walk out of the red, away from bolts, and
  keep the horde in front of you.
- **Hordes.** Out in the wild more foes keep coming from beyond sight, sooner and more of them the
  longer you stay, and a level higher every 8 waves; up to 70 at once. A horde is worth a quarter of the
  experience and carries less loot than the packs a land is made with, and it stays behind when you
  leave.
- **Three cards a level.** Every level stops the fight and puts three cards on the table; take one
  (click, or `1` to `3`). A card is a new skill (one that is due is always among them), another rank of
  a skill you have, or a perk: Whetstone (damage), Quick Hands (attack speed), Clear Mind (skills
  sooner), Wide Lantern (area), Spare Quiver (one more bolt in every throw), Stout Heart, Mending, Iron
  Skin, Keen Eye, Fleet Foot, Lodestone (pickup reach) and Lantern Lore (experience). Each perk goes
  to rank 5, the quiver to 3.
- **Chests choose too.** Things to wear come only from chests, champions and wardens, and never lie
  on the ground for the taking: each puts three cards up, two things to wear (one magic at least, rare
  from a warden) and the forge for something you already wear. Wear a new thing and the old one goes
  to your pack; forge, and everything it gives is a fifth more, up to +5.

- **Seven lands, crossed on foot.** The Lantern Vale, the Drowned Mire, the Bone Barrows, the Cinder
  Marches, the Rimewaste, the Thunder Steps and the Hollow. Each is made anew from a seed: a road that
  winds from the gate you arrive by to the way on, about two dozen packs of foes on and off it, chests,
  shrines and moonwells. The land is dark until your lantern has been there.
- **Wardens.** The way out of each land but the first is sealed while its warden lives. A warden hits
  hard, and every few seconds does something more: a ring of force it winds up for a second (get out of
  the red), a fan of bolts, or a brood called up to help it. The Gloom King waits in the Hollow.
- **Four heroes, four skills each.** The Ember Warden soaks foes in Oil and lights it. The Tidecaller
  drenches them and calls lightning, and her plain attack is a bolt. The Rimeguard chills, freezes and
  shatters, and takes half damage behind an Aegis. The Duskblade throws knives, steps through foes and
  poisons. Each has a skill from the start; the others can be dealt from levels 2, 6 and 10, and each
  grows to rank 10.
- **Elements that react.** Oil, then Fire or Storm: an explosion that catches everything near. Wet,
  then Storm: double, arcing to the foes around. Wet, then Frost (or Chill, then Water): frozen solid,
  and the next blow shatters for double. Fire on Wet: steam, which weakens. Water on Burn: a scald.
  Foes are weak to some elements and shrug off others, and some of them do the same to you. The book
  in the top bar lists the reactions.
- **Packs and champions.** 25 kinds of foe: some walk up and hit, some keep away and shoot, some
  charge from afar, some hex. About one pack in seven is led by a champion with a name of its own:
  Swift, Stout, Burning, Frostbound, Volatile or Leeching. A champion leaves a hoard to choose from.
- **Weapons carry an element.** Every weapon from a chest is Burning, Tidal, Tarred, Rime, Charged,
  Venom or Gale: +15% damage of that element, and every plain blow leaves its mark (Burn, Wet, Oil,
  Chill, Poison), throws a spark (Charged) or comes faster (Gale). A Tidal spear on the Rimeguard
  wets what her Frost then freezes.
- **Rime Aegis keeps the Rimeguard standing.** Once learned she always takes 10% less, 2% less again
  with every rank; cast, she takes 60% less for 8 seconds.
- **Things to wear.** A weapon, an off hand, head, body, feet and two charms. Items are plain, magic
  (one or two properties), rare (three or four) or unique: ten one-of-a-kind things, each with a rule
  of its own, such as the Copper Rod (conducted lightning arcs at full strength) or the Wisp Jar (a
  wisp that strikes what you strike). 22 properties, from damage, attack speed and skills ready sooner to life with every
  blow, better finds and +1 to every skill. Deeper lands give stronger things. A card or the pack says
  whether a thing scores higher than what you wear.
- **Home.** The Wardens' Keep heals you. The quartermaster sells draughts, buys what you do not want
  and keeps a crate of things unseen. The waygate opens on every land you have reached, and `T` is the
  lantern's road: from anywhere straight home, and from home back to the very spot.
- **Death is a walk, not an end.** At no life you wake at the Keep a tenth of your gold poorer. The
  last land you were in stays as you left it until you walk into another.
- **Deeper.** Past the Gloom King the journey starts again from the Keep with every foe 26 levels
  higher and everything they drop the better for it. There is no last depth.
- **The look.** The scene is drawn at about 430 lines, tilt-shifted, bloomed and snapped to a few
  colour levels with an ordered dither. Every model is a handful of coloured boxes written in code. No
  image or sound files: item pictures are the models photographed, and sound is synthesised.
- **Your journey is saved** in the browser: the hero, the pack and how far you have come. A saved
  journey starts at the Keep, and the lands are made anew.

## How to play

| Input | Action |
| --- | --- |
| Hold the left button | Walk there. Keep holding and the hero follows the pointer |
| `W` `A` `S` `D` | Walk without the mouse |
| Click a name on the ground | Pick that item up. Items are picked up by walking over them, gold and draughts from a little way off |
| Click a chest, a shrine, a well, a gate, the way on | Walk to it and use it |
| `Q` | Drink a red draught |
| `I` or `C` | The pack and what you wear. Click to wear or take off, shift and click to drop |
| `1` `2` `3` | Take a card when a level or a chest puts three up |
| `K` | Your skills and perks |
| `T` | The lantern's road home, and back |
| Mouse wheel, `+` `-` | Zoom |

Add `?seed=1234` to the address to play particular lands.

## Run it

There is no build step. Serve the folder and open it:

```bash
npm run serve        # python3 -m http.server 8378
open http://127.0.0.1:8378/
```

It must be served over http, because browsers do not load JavaScript modules from `file://`.

## Check it

```bash
npm test                          # rules, then the real page in headless Chrome
node test/sim.mjs --minutes 60    # longer journeys by the built-in player, and how each hero fared
node test/e2e.mjs https://bboxy450.github.io/lanterndelve/   # the same browser test against the deployed game
```

`test/sim.mjs` needs only Node 22 or newer. It checks the content tables, 120 generated lands (the way
on can always be walked to), 4000 items, every reaction one by one, every skill of every hero, the
pack, levels, draughts, wardens and their seals, going deeper, saving, 20,000 steps of random orders,
and four journeys played by the built-in player with the invariants checked after every step. Five
deliberately spoiled states prove the invariant check can fail. `test/e2e.mjs` also needs Google
Chrome (set `CHROME` to its path if it is not in `/Applications`): it plays the opening with real
pointer and key events, reloads and resumes, then lets the built-in player ride the real page for
seven minutes of the game.

The built-in player (`src/bot.js`) gives the same orders a person does. Add `?play&bot&fast=8` to the
address to watch it.

## Layout

Everything is plain JavaScript modules and one stylesheet. Read it, change it, reload.

| Path | Contents |
| --- | --- |
| `index.html`, `style.css` | The page and all its styling |
| `src/data.js` | Every hero, skill, foe, land, item base, property and unique, as data |
| `src/sim.js` | The rules, in real time. No DOM: orders in, events out |
| `src/zone.js` | A land: terrain, road, what stands on it, where packs wait, and the path search. No DOM |
| `src/bot.js` | The built-in player |
| `src/view.js` | Draws the land and what happens on it |
| `src/main.js` | The loop, the mouse and keys, the bars and windows |
| `src/ui.js` | Icons, item pictures, windows, tooltips |
| `src/gfx.js`, `src/models.js`, `src/audio.js`, `src/util.js` | The engine, shared with Lanternmarch: renderer and post-processing, every model as boxes, synthesised sound, seeded randomness and noise |
| `test/` | `sim.mjs` (rules), `e2e.mjs` and its page scripts (browser) |
| `tools/shot.mjs` | Drives headless Chrome: screenshots, clicks, scripts |
| `vendor/` | three.js r170 and two pixel fonts, with their licenses |

To add a skill, add a line to `SKILLS` in `src/data.js` and name it in a hero's `skills`; the eight
kinds (`bolt`, `burst`, `nova`, `cone`, `chain`, `dash`, `buff`, `sentry`) are in `cast()` in
`src/sim.js`. To add a foe, add a line to `FOES` and put it in a land's `groups`. Reactions live in one
function, `touch()`. A unique item is one line in `UNIQUES` and wherever `has(g, 'its rule')` is asked.

## Limits

- Tested in desktop Chrome only. It needs a mouse: there is no touch control yet.
- Balance was tuned against the built-in player, which clears the seven lands in about an hour and
  never dawdles. No person has finished a journey yet.
- A saved journey keeps the hero and progress, not the land you were standing in.
- No formal (TLA+) model of the rules yet; the invariants are checked by random and scripted play in
  `test/sim.mjs`.

## Credits and license

MIT. See [ATTRIBUTION.md](ATTRIBUTION.md) for what this project owes others, most of all
[Lanternmarch](https://github.com/bboxy450/lanternmarch), whose engine this is, and
[Cinderwatch](https://github.com/kevintngo/cinderwatch) by Kevin Ngo for the look, and for how to
credit Lanterndelve if you reuse any of it.
