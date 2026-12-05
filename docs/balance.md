# Balance notes

What Lanternmarch's numbers are based on, so the next change has something to stand on. Two studies
were made on 2026-12-04 of how the best-known games of each genre are paced: one of single-hero
deck-builders, one of adventure-map strategy games. We took lessons, not content. Sources are at the
end. "Bot" means the plain greedy player in `test/sim.mjs`; run `node test/sim.mjs --runs 60` to
print the table again.

## Where the game stands

| Fight | Health lost per win (bot) | Bot deaths |
| --- | --- | --- |
| Tier 1 (near home) | 3.5 | 0 of 341 |
| Tier 2 | 9.7 | 0 of 759 |
| Tier 3 (far country) | 21.4 | 2 of 609 |
| Sigil warden | 40.3 | 4 of 169 |
| The Gloom King | 68.3 | 16 of 54 |

The bot wins 38 of 60 journeys, in about 35 days and 33 fights. A hero has 76 health.

## Rules of thumb we follow

**Cards**
- A starter card gives about 6 to 7 damage or Block per energy. Commons give 8 to 9, or 6 with a
  second effect. Uncommons give more with a drawback. Rares pack a lot into one card.
- A 2-cost card must beat two 1-cost cards, because it uses one card of your five instead of two.
- Burn N deals N(N+1)/2 in total. Price Burn by that sum, not by N.
- Anything free that also draws can loop when the deck is thin. Keep such cards uncommon, and make
  each card removal dearer than the last (75, 100, 125 gold).
- Healing cards must Exhaust, or a fight can be stalled to full health.

**Foes**
- Telegraph every move, and give the biggest hits a wind-up turn before them.
- Foes that gain Might every cycle and also get Might from elsewhere stack badly on multi-hit moves.
  One source of Might per foe.
- A boss is two to three wardens' worth of health and a long, flat fight, not a short spiky one.
- Change difficulty in steps of 5 to 10 percent.

**The map**
- Movement is the resource of a day. 18 movement on a 40 by 30 map puts the far corner about two
  days away, and gives roughly one fight and two or three visits a day.
- Cheap pickups near home are free, so the first days feel productive. What is guarded is worth more
  than what is not: guarded chests pay 1.6 times and always hold a rare card, deeper mines pay more.
- Time must cost something. Days do not heal; victories, fires and the Keep do. Foes gain 10 percent
  health a week. From the seventh week each dawn costs 3 health.
- Home must be worth the ride back: a full rest and a muster (upgrade, removal or max health) once a
  week, and a shop that restocks weekly.
- One decision should carry the attrition game: at a campfire you rest or you upgrade, never both.

## Not done yet

- One-use items (the usual buffer for warden and boss fights).
- Merchants never restock, and all sixteen gold piles are alike.
- A week-long movement boost, or anything else that makes the day of the week matter.
- No person has played a journey to the end. The bot is cautious and never shops properly.

## Sources read

Deck-builders:
- https://slaythespire.wiki.gg/wiki/ (cards, monsters, elites, bosses, relics, merchant, rest site, gold, ascension pages)
- https://gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder
- https://briefread.pages.dev/en-GB/summary/slay-the-spire-metrics-driven-design
- https://gametek.substack.com/p/balance-part-2
- https://saschb2b.github.io/game-mechanics/games/slay-the-spire/design-tensions
- https://metabot.gg/en/slay-the-spire-2/guides/scaling-vs-front-loaded-damage
- https://www.thegamer.com/slay-the-spire-a20-tips-help/

Adventure maps:
- https://heroes.thelazy.net/index.php/ (movement, terrain, treasure chest, resource, wandering monster, experience, scouting, creature growth pages)
- https://h3hota.com/en/template-format and https://h3hota.com/en/templates
- https://vcmi.eu/modders/Random_Map_Template
- https://forum.vcmi.eu/t/random-map-generator/542/138
- https://www.gamepressure.com/heroes3hd/movement-around-the-map/z1736a
- https://thingonitsown.itch.io/heros-hour/devlog/226750/random-map-generation-w-symmetry-and-adventure-objects

Several pages could not be fetched (fan wikis behind bot walls, two magazine articles), so parts of
the above rest on the pages that could be read plus inference.
