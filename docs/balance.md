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

Those figures are from before elements and heroes were added, when the bot won 38 of 60. With them
it wins 30 of 90, in about 33 days and 33 fights.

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
- Movement is the resource of a day. 18 movement on the first 40 by 30 map put the far corner about two
  days away (the map is now 72 by 54: see the long journey below), and gives roughly one fight and two or three visits a day.
- Cheap pickups near home are free, so the first days feel productive. What is guarded is worth more
  than what is not: guarded chests pay 1.6 times and always hold a rare card, deeper mines pay more.
- Time must cost something. Days do not heal; victories, fires and the Keep do. Foes gain 10 percent
  health a week. From the seventh week each dawn costs 3 health.
- Home must be worth the ride back: a full rest and a muster (upgrade, removal or max health) once a
  week, and a shop that restocks weekly.
- One decision should carry the attrition game: at a campfire you rest or you upgrade, never both.

## Elements (added after a third study, of element-combination systems)

- Setup then payoff, both visible: a mark sits on the foe where you can see it, and the reaction is
  immediate. Oil then fire, and wet then frost, are the two that players reach for first.
- Order matters: Fire onto Wet makes Steam (Weakens all), Water onto Burn Scalds (2 damage per Burn).
- Reactions spend the marks, so nothing is a permanent multiplier. Conduct spends the Wet.
- Freeze is the strongest effect against one to three foes. It stops a common foe for one action, an
  attack breaks it (double damage, but the foe then acts), wardens and the King only stagger, and
  nothing can be frozen twice in a row.
- Marks cut both ways: foes burn and chill the hero, and the hero's own Water, Frost and Fire cards
  clear those marks, so the cancel rules are defensive plays and not only lost setup.
- Small numbers: 4 per Oil, 2 per Burn, doubles and halves. Card arithmetic stays readable.
- Bot wins by hero over 90 journeys: Ember Warden 10 of 30, Tidecaller 7 of 30, Rimeguard 13 of 30
  (health 80, 70 and 78; the Rime Aegis was cut from +2 to +1 Block after the Rimeguard won 16 of
  20). The bot does not plan combinations, so it undersells the Ember Warden and the Tidecaller.

## Levels, heralds, the Keep and houses (after a fourth study, of event rooms)

- Levels: 60 experience to level 2, 20 more for each level after; a journey reaches about level 6.
  With levels the bot's wins rose from 30 of 90 to 54 of 60, so levelling was slowed, heralds start
  at level 2 with 18 health a level, wardens gained 16 health and the King 60. It now wins 34 of 60.
- Heralds are the opposing clock the map lacked: they deny treasure, take back income, and gain a
  level a week whether or not you act. Beating one early is cheap; leaving it is not.
- Houses follow the rules the study found: every option has a stated cost or stated odds, there is no
  free way out, costs sit at 8 to 15 percent of health or about one shop card of gold, and free card
  removal (always taken) is not offered. A house is not repeated until all eleven have been met.
- The Keep's buildings are the gold sink the first study asked for: each costs about what two days of
  mines bring in.

## The hand (after a fifth study, of two action role-playing games' magic)

- Each element now has a job in the hand: Earth holds, Air tosses, Water discounts, Storm charges.
- Loops are the risk of mixing discounts, cycling and refunds, so only the first six tosses of a turn
  set anything off, a discount is one energy and is spent by the card that uses it, and the free
  card of High Tide is the first of the turn only.
- Percent-of-health effects are capped (Static Field: 20 percent, at most 30 from one foe), or the
  King would lose 72 health to one card.
- Delayed and on-death effects read well in a card game; positional surfaces and blessed or cursed
  variants do not, so states stay as marks on foes.
- Passive masteries reward one-element decks and starve the reactions, so there are none. Resonance
  pays for reactions instead.
- Levelling follows the adventure-map classics: a primary stat rises by itself, weighted by hero, and
  the player chooses one of two secondary skills. Bot wins after this: 42 of 60.

## Archetypes and the fallen (from memory of the genre, no new study)

The operator asked for four archetypes by element and for cards that explode corpses. No pages were
read for this pass; the conventions are common to many games and the numbers follow the rules above.

- **Air is the rogue.** Made cards (Throwing Knives) cost 0, so each is worth about half a 1-cost
  attack: 4 damage. Two knives for 1 Energy is 8 damage over two cards, which also feeds Killing
  Flourish (3 per card played) and Deft Hands (the third card pays 1 Energy back, once a turn).
  A made knife Exhausts when played, so a fight cannot be stalled on them.
- **Conditional doubles and triples are priced at the unconditional rate.** Knife in the Dark is 9
  for 1 (a plain common) and 18 when the foe is not attacking, the turn you least need Block.
  Mercy Stroke is 11 for 2 (below Heavy Swing's 16) and 33 at half health.
- **Earth is the tank.** Rampart is Brace minus 3 that grows 4 a turn held. Granite Skin pays 2 Block
  per held card, so it is worth nothing without Take Root, Bedrock or Retain cards. Landslide is
  Bulwark Rush on every foe at twice the cost.
- **Water is the caster.** Wellspring pays once a turn and not for itself. Ripple repeats one card
  and Exhausts; with Overload both casts are doubled, which costs three cards and two of them Exhaust.
- **Storm is damage.** Chain Lightning was 6 to all for 2; it is now 9, then 6, then 3: more on one
  foe, the same on three, and the order matters because a Wet first target conducts.
  Stormcaller (3 per Storm card) is Thunderhead (4 a turn) for decks that play two Storm cards a turn.
- **The fallen.** Bone Burst deals half the dead foe's max health to the others: 12 from a wolf, 38
  from a troll. It does nothing against a lone warden or the King, which is the price.
- **What the test bot shows:** over 240 journeys the win rate moved from 167 to 170 (Ember 59 to 60,
  Tidecaller 40 to 40, Rimeguard 68 to 70 of 80 each). The bot never plans a combo, so this says
  the new cards do not break the floor, not that they are balanced at the top.

## The long journey (72 by 54, seven lands, five wardens)

The first game ran about 23 days and 33 fights. The operator beat it and asked for a much longer one.

- **What the first attempt showed.** Tripling the map with the old rules let the test bot win 30 of
  30: after 88 fights a hero is level 14 with about +9 on every stat, and foes that only gain health
  with time cannot keep up. Three things were done about it.
- **The land makes its foes.** Each region has a rank from 0 (the vale) to 4 (the Hollow). A foe gains
  25% health and 1.5 Might per rank, and a warden counts one rank above its land (`HARD` in
  combat.js). Time still adds health, but 6% a week instead of 10%, because the journey is nine
  weeks long instead of four. Heralds grow every other week instead of every week.
- **Fewer free stats.** Six standing stones, not ten. A chest's draught gives 3 max health, not 4,
  and there are 22 chests on a map three times the size, not 28.
- **The Gloom's deadline moved** from the seventh week to the fifteenth: it is there to end a
  stalled journey, not to hurry a normal one.
- **Measured (60 bot journeys):** won 31, about 62 days and 87 fights for a win. Health lost per won
  fight: 1.5 in the vale, 3.3 in the mire and barrows, 10.7 in the far lands, 20 against a warden,
  62 against the King. Ember Warden 15 of 20, Rimeguard 10 of 20, Tidecaller 6 of 20.
- **The Tidecaller** got 6 more health and 4 Block (was 2) from Storm Glass on a Water card. She is
  still the bot's weakest hero by a wide margin; the bot does not set up Wet before Storm.

## Closing the gaps (stuns, poison, a fourth hero, and a study of three questions)

**Read for this pass** (two of the three searches were useful; the third found nothing on its question):

- Stuns. A designer's essay calls hard crowd control a forced "skip your turn" and argues players
  hate it for the loss of control more than for its balance. World of Warcraft tracks diminishing
  returns per creature, and Diablo III capped stuns on bosses and elites instead of showing
  "Immune". Taken from this: the hero is never stunned (only staggered); every foe can be stunned,
  wardens and the King included; and the limit is per foe and plain: nobody twice running, a warden
  or the King not until it has acted twice.
- Regions. Heroes 3 random-map templates give each zone its own treasure value range and give each
  connection between zones its own guard value. Strength belongs to the place, not to the clock.
  That is the rule the long journey already uses (region rank), so it stays.
- Acts. The search found no per-act health table for Slay the Spire, only that its second act's
  ordinary fights are much harder than the first's and that the game is three acts of 17 floors.
  Nothing was changed on this evidence.

**What changed, and why:**

- **Frozen is a stun.** Before, a Frozen foe put its action off and did it next turn, and hitting it
  (Shatter) freed it to act. Now its turn and its plan are both lost, and Shatter leaves it stunned.
- **Earth stuns and poisons.** Stone Fist (9 and a stun for 2, Exhaust), Entomb (a stun that waits in
  hand), Quake (10 to all and stun all for 3, Exhaust). Poison is damage every turn through Block
  that never fades, so its numbers are small: Thornlash 5 and 2 Poison, Spore Cloud 2 to all,
  Bramble Skin 1 to whoever hits you. Lore does not raise Poison, because it would never stop.
- **No warden fights alone**, and the King has a Shade with him, so cards that spend the fallen
  always have someone to spend. The King's health went from 360 to 330 to pay for the Shade.
- **Heralds were snowballing** on the bigger map: three of them, 62 things to plunder, a level per
  two plunders. One reached level 8 by day 15. They now gain a level per four plunders and do not
  hunt you before the third week.
- **Threat is told truly.** The label on a guard used only its tier, so a rank-2 land's foes read
  "High" beside the vale's. It now adds the land's rank: Low, Medium, High, Severe, Deadly.
  The test bot uses the same number, and stopped dying on day 10 in the Cinder Marches.
- **A fourth hero**, the Duskblade: 68 health, Air cards deal 2 more, a Throwing Knife in hand at
  the start of every fight, and a deck with two Quick Jabs and Palm Knives.

**Measured after all of it (80 bot journeys):** won 44; a win takes about 59 days and 86 fights and
uses a waygate 3.5 times. Ember Warden 11 of 20, Tidecaller 9, Rimeguard 12, Duskblade 12: within
the noise of twenty journeys each. (Freeze as a stun pushed the Rimeguard to 17 of 20, so her
health went from 78 to 72; the Tidecaller's went from 76 to 80.) Health lost per won fight: 1.1 in
the vale, 2.9 in the mire and barrows, 9.1 in the far lands, 17 against a warden, 57 against the King,
who still ends 17 of the 61 journeys that reach him.

**Frame rate:** 60 frames a second at near, middle and far zoom on the 72 by 54 map with every tile
revealed, worst frame 17 ms, on this machine (Apple GPU, headless Chrome, 1440 by 900). The old 40 by
30 map measures the same, so the display's refresh is the limit here, not the map.

## Enchantments

The operator asked for card enchantments in the manner of Slay the Spire 2's, and more of them.

**Read:** guides to that game's enchantments (mobalytics.gg, gamerblurb.com, sts2-calculator.pages.dev,
pcgamesn.com, rutab.net). They agree on the kinds: a flat bonus to damage or Block, a cost cut, a card
that plays itself as combat starts, a card that replays once a combat, damage that grows with each
play, a draw on first play, and double-edged ones that pay for power with health. They disagree on
some numbers. Only the kinds were taken; every name, number and the element enchantments are ours.

- **One a card, for good, and it edits the card.** An enchantment is a name plus a change to the
  card's cost, element, effects or flags (`ENCHANTS` in data.js). The engine and the card text read
  the same flags, so an enchanted card says what it does.
- **Priced by weight:** common ones (weight 6) are worth about a third of an upgrade; uncommon (3)
  about an upgrade; the three rare ones (1) are Eager, Twinned and Mirrored.
- **Guards against loops:** healing cards cannot be made Lasting; a card that already grows cannot be
  Mounting; once-a-battle effects are tied to the card, not the play; a Mirrored copy is plain.
- **What it cost:** the bot went from winning 44 of 80 to 62 of 80 with about fifteen enchanted
  cards a journey, so far lands were made tougher to pay for it: health per region rank 25% to 32% (38% after the many-hits pass below),
  per week 6% to 7%.
- **Measured (80 bot journeys):** won 53. Ember Warden 13 of 20, Tidecaller 12, Rimeguard 17,
  Duskblade 11. The Rimeguard is the bot's strongest again: a freeze is now a stun, and the bot
  stuns well. Lowering her health from 72 to 68 did not move it, so it was put back; the fix, if one
  is wanted, is in the stun rule, not her health.

## Many hits (after the operator pointed out that multi-hit cards multiply on-hit powers)

- Only Kindling answered a hit. There are now five mark powers (Burn, Poison, Chill, Oil, Wet) at 1 a
  hit, and Bladework at 1 Block a hit. The hero's Attack stat already adds to every hit, which is why
  small-hit cards are priced low: Hundred Cuts is 8 hits of 1.
- Venom Coat is rare and costs 2, because Poison never fades and four hits a card stacks it fast.
- **Measured (80 bot journeys):** the first numbers (1-cost Venom Coat, Bladework upgrading to 2)
  won 64 of 80, the Duskblade 17 of 20. After the repricing and another step of far-land health
  (32% to 38% a rank): won 54. Ember Warden 13, Tidecaller 12, Rimeguard 17, Duskblade 12 of 20.

## Auto-play (the game plays itself, and says what it saw)

`tools/autoplay.mjs` runs journeys or single battles with no person, logs every action and reports
on heroes, cards, enchantments, relics and foes. 400 journeys take two minutes.

**What 400 journeys by the built-in player showed, and what was changed:**

- The Bone Colossus killed 6% of the heroes who reached it and cost 23 health; the Mother of Webs, in
  a land of the same rank, killed none and cost 8. The cause is the one the operator named for our own
  cards: a land's Might is added to every hit, and Bone Rain hits four times. Bone Rain is now 4 a hit
  (was 5); the Mother of Webs has 146 health (was 128) and Venom hits for 17 (was 15). After: 4% and
  20 health against 0% and 11.
- Heroes over 100 journeys each were Rimeguard 80, Ember Warden 70, Tidecaller 65, Duskblade 55.
  Duskblade health 68 to 74, Rimeguard 72 to 68. After: 74, 70, 66, 67.
- The King ends 15% of the journeys that reach him and is where most runs die. Left alone.
- Regular fights last about three turns. That is why deck size is barely punished (see below).

**A second player: the hosted choice model (Jev), asked one question per decision.**

- Playing battles card by card (240 battles, 4,000 questions, 95 ms each): it won 96% where the
  built-in player won 98%, and kept less health (74 to 79% against 80 to 87%). It picked the built-in
  player's first choice 37% of the time. It is not a stronger player; it is a differently biased one.
- Picking reward cards (24 journeys, 1,883 questions): it won 18 where the built-in rule won 15 on
  the same seeds, and it almost never declines a card: its decks ended at about 100 cards. A
  100-card deck winning more often says our fights are too short for a thin deck to matter.
- What it would not take, reading only the card text: Headlong, Glare, Blood Price, Trophy Hunter and
  Mend never; Venom Coat 0 of 24, Stone Fist 1 of 41, Thornlash 3 of 64, Spore Cloud 2 of 25. Poison
  and stuns read as weak on the card even where they play as strong. That is a wording problem to fix.
- What it took most: Resonance, Deft Hands, Ice Wall, Bone Burst, Updraft, Last Rites.

**How to read the card table:** "vs its heroes" compares a deck holding the card with what the heroes
who held it win on average, so a Storm card is judged against the Tidecaller. Two cautions stay: cards
found late sit in winning decks for that reason alone, and the built-in player wastes Trim the Wick
and Blood Price (it takes Energy it cannot spend), so their low numbers are the player's, not the cards'.

**Throwing Knives (operator's tweak after the first report).** A knife used to Exhaust only when
played: tossed or left in hand it went to the discard pile and came back. It is now Fleeting: gone
once played, tossed or left at the end of the turn. Palm Knives makes three (was two), four upgraded.
Whirling Steel (rare power, 2) makes every knife hit every foe. Measured over 400 journeys: Duskblade
71 of 100 (was 67), all four heroes between 66 and 76.

## Heralds that never came (a bug the operator met in play)

A herald could not walk through anything standing on a tile, so the foes posted on every road penned
heralds in. On 60 maps, with a hero waiting at the Keep and nothing to plunder on the way, 31 of 180
heralds made no headway in 30 days. A herald now rides past the Gloom's own foes (they are on its
side), still not through buildings, and stops only on a free tile. After: 180 of 180 arrive.

**Then the operator sent a save (seed 550169390, day 41, four sigils, no herald met).** Replayed from
its seed, that map's heralds were not penned in. They were busy: in 41 days the three of them took 50
of the 55 loose treasures on the map and came for a hero waiting at the Keep only on days 22 to 35; a
hero who moves is harder to find still. A herald now gathers for two weeks and then hunts: it comes for
you, turns aside only for one of your mines or treasure within four tiles of its road, and plunders ten
things at most. On the same map all three arrive on days 19 to 22 and 24 of the 55 treasures are left.
Over 400 bot journeys every herald is met (2.95 a journey) and none wins its fight.

## Eager on powers, and wording

- A power could take only three enchantments, so Eager (plays itself free at the start of every battle)
  was offered every time. Powers can now take ten: Swift, Rooted, Gilded, Leeching, Featherlight,
  Dawnlit and three new ones, Deepened (its power is 1 stronger), Warded (6 Block when played) and
  Banked (1 Energy next turn). Eager's weight went from 1 to 0.3: it is offered on a power 2.5% of the
  time. The operator's rule for this game: mechanics that break it are welcome; sure things are not.
- Wording. The choice model passed over Poison and stun cards on their text, so for one version the
  cards spelled each status out in brackets. The operator found that cluttered: a card is terse again
  ("Apply 1 Weakened to ALL foes. Exhaust.") and pointing at any card shows a column beside it that
  explains its enchantment, its element, any card it makes and every keyword it uses (`KEYWORDS` and
  `cardKeys` in data.js).

## Triggers (the operator asked for more auto-play, more "when this, play that", and combos that run away)

- **One rule for a card playing itself** (`Combat.auto`): from hand, draw pile or discard, for free, at
  a foe of its own choosing. Eager, Windborne, Wild Surge and everything below use it.
- **Things that happen are queued and answered when the card in play has finished** (`fire`, `flush`):
  a foe dies, a reaction goes off, a card is Exhausted, a foe is stunned, a Power is played, the deck is
  shuffled, the hero was hurt, a turn begins. Trap enchantments answer once a turn each; Standing Order,
  Killing Spree, Chain Reaction, the Clockwork Heart and the Battle Standard answer by playing the top
  of the deck.
- **The only brakes** are there so that a turn ends: forty self-plays a turn, 150 plays a turn. Nothing
  else was priced down. The operator's rule: breaking the game is fine; a sure thing is not, which is
  why Restless and Eager have weight 0.3 and the four relics turn up on three altars in ten.
- **Measured (400 bot journeys):** won 288 (72%). Decks holding an Eager card won 92% of the time,
  Reaping 88%, the Mirror of Echoes 88%, the Conductor's Baton 87%, the Clockwork Heart 87%.

## Round two of simulations (after triggers; nothing was changed on it)

800 journeys by the built-in player ([the full report](autoplay-baseline.md)), and 32 with the choice
model picking reward cards against the built-in rule on the same seeds.

- **Won 591 of 800 (74%).** Rimeguard 78, Ember Warden 76, Duskblade 75, Tidecaller 68.
- **What ends runs:** the King 63 (10% of the fights with him), the Hollow's ordinary foes 54, the Bone
  Colossus 28 (4%; every other warden 1% or less), and almost nothing else. The vale costs 1.1 health a
  fight and its fights last two turns.
- **Most done per Energy:** Needle Rain 47, Bone Burst 44, Cloudburst 41, Flurry 40, Headlong 40, Muster
  37, Blade Storm 35, Quick Jab 34. A Slash does 13. Many small hits each carry the hero's Attack.
- **Decks that win more than their heroes do:** Deft Hands +15, Catch Breath +13, Sweeping Light +13,
  Hoarfrost +12, Hundred Cuts +11, Catalyst +11, High Tide +10. **Less:** a deck still holding Slash -11,
  Fan the Flames -9, Ball Lightning -8, Ash Tally -7, Thornlash -6.
- **Enchantments:** the traps and Eager sit on top (Sparked, Eager, Restless, Vengeful, Surfacing and
  Ashen all 88 to 89%); the plain common ones sit at the bottom (Windborne 77, Keen, Rooted and Swift 78).
- **Relics:** Clockwork Heart and Crown Shard 89, Conductor's Baton and Mirror of Echoes 88; Copper Rod
  last at 80. Among the signatures the Storm Glass is lowest (68), which is the Tidecaller's number.
- **The choice model's picks** (2,391 questions, 2.7 million tokens): won 25 of 32 against 23; its decks
  end at 95 cards. It takes the trigger powers first (Chain Reaction 21 of 27, Killing Spree 30 of 39, Echo
  Chamber 20 of 26) and will not touch Blood Price (0 of 58), Thornlash (2 of 72), Headlong (3 of 97),
  Venom Coat (1 of 30) or Flurry (7 of 61). Flurry and Headlong are among the best cards in play and
  Venom Coat's decks win 8 points more than their heroes: on their text they look worse than they are.

## Deadly wardens, the Tidecaller, heavy blows, potions (2026-12-05, late)

- **Wardens.** Only the Bone Colossus ended runs. The other four got more health and more hits. Then
  potions and Energy made the hero so much stronger (the bot went from 68% to 86%) that every warden
  fell to 1 or 2%. A warden now stands two ranks above its land (was one), the King one above his, and
  health per rank is 42%. Measured over 400 journeys: mire 4%, barrow 3%, frost 6%, ash 7%, storm 3%,
  the King 4%; the bot wins 74%.
- **The Tidecaller.** In 400 of her journeys her Storm cards did the most per Energy of any element
  (30) and still her Storm decks won least: the set-up cards were dead draws (Static Charge 55%, Ball
  Lightning 60%, Thunderhead 64%) and Storm gave no defence. Static Charge now also blocks and draws,
  Thunderhead hits for 7, Stormcaller costs 1, Ball Lightning throws four bolts, Riptide blocks, and
  the Storm Glass gives 3 Block for Storm cards as well as Water. She is at 69%, mid-pack.
- **Heavy blows.** The operator's point: every flat bonus is paid per hit, so many small hits win, and
  Energy is scarce while draw is cheap, so cheap cards win twice. The answer is percentages that only
  costly Attacks get, more Energy, and free-play enchantments offered three times as often on costly
  cards. Worldsplitter decks win 7 points above their heroes; Needle Rain and Cloudburst still lead
  per Energy.
- **Potions.** The built-in player's first rule was too tight: outside warden fights it only drank at
  40% health, so in play the belt sat full and the next bottle found was lost. It now heals as soon as a
  healing potion would not be wasted and it is at 60% or less (between fights too), opens a warden,
  herald or King fight with the rest, uses one whenever the belt is full, and drinks when at half health
  or when the blow coming would kill.

## A hundred times the health (the operator's call, 2026-12-05)

Wardens, heralds and the Gloom King have 100 times the health their numbers say (`BOSS_HP` in
combat.js). A level-3 herald has 10,800; the Bone Colossus about 27,000 in its land; the King about
95,000 by the week he is usually reached. Ordinary foes are unchanged. They are there for a deck that
runs away with itself, not for a plain one to wear down.

- **Heralds were taken back down the same day.** The operator met one at level 3 with 11,000 health.
  A herald now has 5 times its numbers (`HERALD_HP`): about 450 when it first hunts, 550 at level 3,
  800 at level 6. Wardens and the King keep the hundredfold.
- **What the hundredfold did to the plain built-in player (100 journeys, before heralds were lowered):** it wins none and breaks no sigil. Journeys
  end on day 34 at the median, after 23 fights, nearly always to a herald.
- **One thing was added so the game can still be played:** a herald that catches you could not be
  refused, which with this much health meant every journey ended in its third week. You can now break
  away from an ambush for 8 health. It will find you again.
- **Health bars** show thousands as "27.0k".
- To change it back, or to try 10 times instead, it is the one number `BOSS_HP`.

## Powers first (2026-12-06)

The operator saw the built-in player hold free Powers in hand: a free Power scored 18, so any free card
worth more went first, and in a looping turn the 150-card limit came before the Power did.

- **Rule now (`rankMoves`):** a Power that costs 0 is always played first. A Power that costs Energy is
  played first when the foes have 80 health or more between them (`LONG_FIGHT`) and the blow coming would
  not kill; otherwise it is weighed like any other card.
- **Why the 80:** with paid Powers first in every fight, 200 journeys lost about a third more health in
  ordinary three-turn fights and died to roadside foes 14 times instead of 5. With the 80 that is 11
  and the extra health lost is small, and wardens beat it 79% of the time instead of 91% (138 warden
  fights before, 154 after). It won 2 journeys in 200 instead of none; these runs are noisy.

## Cards from outside your elements (2026-12-06)

The operator wanted it easier to find cards outside a hero's elements, to combine things or to pivot.
A card of a hero's own elements was offered at 2.2 times its weight and any other element at 0.45, so
about one offered card in eight came from outside.

- **The far card (`rollCards`):** in every offer of three or more (fights, chests, the Library, the
  Exchange, the Archive, a merchant's five) the last card is from an element the hero does not lean to.
  It keeps the offer's rarity.
- **Pivot (`lean` in world.js):** an element you hold three cards of counts as your own from then on, so
  it is offered at the higher weight, and the far card moves on to the elements still out of reach.
- 200 journeys after it: the built-in player does no better or worse (wardens beat it 91% of the time,
  125 of 137). That also says the 79% recorded above for Powers first was within the noise.

## Not done yet

- One-use items (the usual buffer for warden and boss fights).
- Heralds do not fight the hero's mines' guards, visit houses, or fight each other, and a beaten
  herald is not replaced.
- Houses are not gated by how far the journey has come.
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

Elements:
- https://en.wikipedia.org/wiki/Magicka and https://lparchive.org/Magicka/Tutorial%201
- https://divinityoriginalsin2.wiki.fextralife.com/Environmental+Effects
- https://gamerant.com/genshin-impact-elemental-reactions-guide/
- https://www.theloadout.com/genshin-impact/tcg-elemental-reactions
- https://www.ludo.guide/guide/into-the-breach/game-mechanics

Event rooms:
- https://slaythespire.wiki.gg/wiki/Events and https://slaythespire.wiki.gg/wiki/Unknown_Location
- https://megacrit.com/news/2025-6-12-neowsletter-issue-11/
- https://www.pcgamesn.com/slay-the-spire-2/events-redesign
- https://mikehopley.github.io/ftl-event-safety

The hand and special cards:
- https://divinityoriginalsin2.wiki.fextralife.com/Skills and its school pages
- https://classic.battle.net/diablo2exp/skills/basics.shtml and the sorceress, assassin and necromancer pages
- https://diablo2.wiki.fextralife.com/Static+Field and https://diablo2.wiki.fextralife.com/Corpse+Explosion

Adventure maps:
- https://heroes.thelazy.net/index.php/ (movement, terrain, treasure chest, resource, wandering monster, experience, scouting, creature growth pages)
- https://h3hota.com/en/template-format and https://h3hota.com/en/templates
- https://vcmi.eu/modders/Random_Map_Template
- https://forum.vcmi.eu/t/random-map-generator/542/138
- https://www.gamepressure.com/heroes3hd/movement-around-the-map/z1736a
- https://thingonitsown.itch.io/heros-hour/devlog/226750/random-map-generation-w-symmetry-and-adventure-objects

Several pages could not be fetched (fan wikis behind bot walls, two magazine articles), so parts of
the above rest on the pages that could be read plus inference.
