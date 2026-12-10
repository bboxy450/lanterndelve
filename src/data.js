// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.
// Adapted from Lanternmarch (https://github.com/bboxy450/lanternmarch): its elements, foes and lands, retold for a game in real time.

// All game content is data: heroes, skills, foes, items, lands. The rules (sim.js) interpret it.

export const ELEMENTS = {
  fire: { name: 'Fire', color: '#ff8a3a', icon: 'flame' },
  water: { name: 'Water', color: '#4aa8ff', icon: 'drop' },
  oil: { name: 'Oil', color: '#d9a92c', icon: 'oil' },
  frost: { name: 'Frost', color: '#9fe8ff', icon: 'flake' },
  storm: { name: 'Storm', color: '#c9a0ff', icon: 'bolt' },
  earth: { name: 'Earth', color: '#a8c070', icon: 'stone' },
  air: { name: 'Air', color: '#e4ecff', icon: 'wind' },
};
// What the elements do to each other. The rules themselves are touch() in sim.js.
export const REACTIONS = [
  ['fire', 'oil', 'Explosion', 'Fire or Storm on an Oiled foe: it blows up, and everything near it is caught in the blast.'],
  ['storm', 'water', 'Conduct', 'Storm on a Wet foe hits twice as hard and arcs to every foe near it.'],
  ['frost', 'water', 'Freeze', 'Frost on a Wet foe, or Water on a Chilled one: it is Frozen solid and cannot act.'],
  ['frost', null, 'Shatter', 'The next blow on a Frozen foe deals double and breaks the ice.'],
  ['fire', 'water', 'Steam', 'Fire on a Wet foe: a cloud of steam Weakens every foe near it.'],
  ['water', 'fire', 'Scald', 'Water on a Burning foe: the rest of the Burn lands at once.'],
  ['frost', 'fire', 'Quench', 'Frost puts out Burn. Fire melts Chill and ice.'],
];
export const MARKS = {
  burn: ['Burn', 'Takes fire damage every half second.', '#ff9a3a', 'flame'], poison: ['Poison', 'Takes damage every half second, for a long time.', '#9be07a', 'skull'],
  wet: ['Wet', 'Storm conducts through it, Frost freezes it, Fire turns it to steam.', '#4aa8ff', 'drop'], oil: ['Oiled', 'Fire or Storm makes it explode.', '#d9a92c', 'oil'],
  chill: ['Chill', 'Slowed. Water freezes it.', '#9fe8ff', 'flake'], frozen: ['Frozen', 'Cannot move or act. The next blow shatters it for double.', '#ffffff', 'flake'], weak: ['Weakened', 'Deals a quarter less.', '#9ad0ff', 'weak'],
};

// --- skills ---------------------------------------------------------------------------------------------
// kind: bolt (things that fly), burst (lands at a point), nova (around you), cone (in front of you), chain,
// dash, buff, sentry. `dmg` is a multiple of your weapon's damage; `mark` is [mark, amount]; `at` is the
// level from which a level-up may offer it; `cd` the seconds between casts. Skills cast themselves (sim.js autoCast): the player
// only moves. Every rank after the first adds 15% damage.
const S = (name, el, kind, art, at, cd, text, p = {}) => ({ name, el, kind, art, at, cd, text, ...p });
export const SKILLS = {
  flask: S('Oil Flask', 'oil', 'burst', 'barrel', 1, 1.2, 'Throw a flask that soaks everything where it lands in Oil.', { dmg: 0.4, r: 2.1, range: 8, mark: ['oil', 3] }),
  wave: S('Flame Wave', 'fire', 'cone', 'fire', 2, 1.6, 'A sheet of fire in front of you. It lights Oil.', { dmg: 1.3, r: 3.6, arc: 0.9, mark: ['burn', 3] }),
  flamesentry: S('Flame Sentry', 'fire', 'sentry', 'totem', 6, 6, 'Set a brazier that spits fire at whatever comes near, for 12 seconds.', { dmg: 0.55, range: 7, dur: 12, rate: 0.7, mark: ['burn', 1] }),
  wildfire: S('Wildfire', 'fire', 'nova', 'burst', 10, 7, 'Fire rolls out from you in a ring.', { dmg: 1.9, r: 4.4, mark: ['burn', 5] }),
  splash: S('Splash', 'water', 'bolt', 'drop', 1, 0.7, 'A ball of water that bursts and leaves foes Wet.', { dmg: 1.0, speed: 11, splash: 1.6, mark: ['wet', 5] }),
  chain: S('Chain Lightning', 'storm', 'chain', 'chain', 2, 1.4, 'Lightning that leaps from foe to foe, fading with each leap.', { dmg: 1.5, hops: 5, fall: 0.8, range: 8 }),
  downpour: S('Downpour', 'water', 'burst', 'cloud', 6, 6, 'Rain over a wide patch of ground for 5 seconds: foes in it are Wet and slowed.', { dmg: 0.2, r: 3.4, range: 9, mark: ['wet', 3], zone: { dur: 5, tick: 0.5, dmg: 0.2, slow: 2 } }),
  thunderhead: S('Thunderhead', 'storm', 'buff', 'bolt', 10, 14, 'For 10 seconds a cloud follows you and strikes a foe near you again and again.', { dur: 10, strike: { every: 0.6, dmg: 1.3, range: 6.5 } }),
  shards: S('Ice Shards', 'frost', 'bolt', 'flake', 1, 0.8, 'Three shards of ice in a fan. They Chill what they hit.', { dmg: 0.9, speed: 12, n: 3, spread: 0.2, mark: ['chill', 3] }),
  aegis: S('Rime Aegis', 'frost', 'buff', 'shield', 2, 10, 'Learned, it hardens you: you always take 10% less, and 2% less again with every rank. Cast, for 8 seconds you take 60% less, and whatever strikes you is Chilled.', { dur: 8, ward: 0.4, chillBack: 3, guard: [8, 2] }),
  blizzard: S('Blizzard', 'frost', 'burst', 'cloud', 6, 7, 'A storm of ice over a patch of ground for 5 seconds.', { dmg: 0.3, r: 3.4, range: 9, mark: ['chill', 2], zone: { dur: 5, tick: 0.5, dmg: 0.4 } }),
  slam: S('Glacial Slam', 'frost', 'nova', 'crack', 10, 9, 'Strike the ground. Everything near you is hurt and Frozen.', { dmg: 1.7, r: 3.4, freeze: 2.2 }),
  knives: S('Throwing Knives', 'air', 'bolt', 'fan', 1, 0.5, 'Three knives in a fan. Each passes through the first foe it meets.', { dmg: 0.65, speed: 15, n: 3, spread: 0.16, pierce: 1 }),
  step: S('Shadowstep', 'air', 'dash', 'hood', 2, 3, 'When foes are near, you blink ahead the way you are running, cutting everything on the way, and run faster for 3 seconds.', { dmg: 1.3, range: 6.5, haste: 3 }),
  venom: S('Venom Coat', 'earth', 'buff', 'vine', 6, 12, 'For 10 seconds every blow you land Poisons.', { dur: 10, poison: 2 }),
  whirl: S('Whirling Steel', 'air', 'nova', 'daggers', 10, 5, 'Spin with both blades: three quick cuts at everything near you.', { dmg: 0.75, r: 2.5, hits: 3 }),
};

// Heroes. `basic` is the plain attack, struck by itself whenever a foe is in reach: a blade cuts every foe in a ring
// `range` around you, a bolt (`shot`) flies at the nearest. `grow` is the life a level adds.
// POWER multiplies every hero's damage: a hero here fights hordes, not packs.
export const POWER = 1.3;
export const HEROES = {
  ember: { name: 'Ember Warden', blurb: 'Soaks foes in oil and sets them alight.', els: ['fire', 'oil'], life: 70, grow: [9], basic: { range: 2.0, aps: 1.25, el: 'fire', mark: ['burn', 1] }, skills: ['flask', 'wave', 'flamesentry', 'wildfire'], sig: 'A lantern on a staff: your blows leave Burn.' },
  tide: { name: 'Tidecaller', blurb: 'Drenches the field, then calls the lightning.', els: ['water', 'storm'], life: 52, grow: [6], basic: { range: 7.5, aps: 1.2, el: 'storm', shot: 13 }, skills: ['splash', 'chain', 'downpour', 'thunderhead'], sig: 'A storm glass: your plain attack is a bolt of lightning.' },
  rime: { name: 'Rimeguard', blurb: 'Stands behind a wall of ice and freezes what comes.', els: ['frost', 'water'], life: 84, grow: [11], basic: { range: 2.3, aps: 1.2, el: 'frost', mark: ['chill', 1.5] }, skills: ['shards', 'aegis', 'blizzard', 'slam'], sig: 'An ice spear: long reach, and your blows Chill.' },
  dusk: { name: 'Duskblade', blurb: 'Strikes fast and often, and is gone before the answer comes.', els: ['air', 'earth'], life: 60, grow: [7], basic: { range: 1.8, aps: 1.9, el: 'air', dmg: 0.72 }, skills: ['knives', 'step', 'venom', 'whirl'], sig: 'A blade in each hand: quick blows, each a little lighter.' },
};
// Perks: what a level can offer besides a skill. Each card adds `n` to the hero's `stat` once more, up to `max` times.
// area: skills reach further; bolts: more bolts in every throw; magnet: gold and draughts come from further off;
// guard: you take that much less; xpPct: kills teach more.
const P = (name, art, stat, n, text, max = 5) => ({ name, art, stat, n, text, max });
export const PERKS = {
  edge: P('Whetstone', 'sword', 'dmgPct', 12, '+12% damage'),
  haste: P('Quick Hands', 'daggers', 'apsPct', 10, '+10% attack speed'),
  focus: P('Clear Mind', 'hourglass', 'cdPct', 7, 'Skills ready 7% sooner'),
  reach: P('Wide Lantern', 'lantern', 'area', 15, 'Rings, bursts, waves and splashes reach 15% further'),
  volley: P('Spare Quiver', 'fan', 'bolts', 1, 'One more bolt in every throw', 3),
  heart: P('Stout Heart', 'heart', 'life', 25, '+25 life'),
  mend: P('Mending', 'vine', 'lifeRegen', 1, '+1 life a second'),
  guard: P('Iron Skin', 'helm', 'guard', 6, 'You take 6% less'),
  luck: P('Keen Eye', 'star', 'crit', 6, '+6% chance of a double blow'),
  stride: P('Fleet Foot', 'boot', 'movePct', 8, '+8% movement'),
  magnet: P('Lodestone', 'coin', 'magnet', 40, 'Gold and draughts come to you from 40% further'),
  lore: P('Lantern Lore', 'crown', 'xpPct', 12, 'Kills teach you 12% more'),
};
export const FORGE = 0.2; // forging a worn item makes it this much more of everything it gives
export const xpToNext = (level) => Math.round(60 * Math.pow(level, 1.85));
export const MAX_RANK = 10;

// --- foes -------------------------------------------------------------------------------------------------
// ai: melee (walk up and hit), ranged (keep away and shoot), charge (run at you from afar), caster (shoot and
// hex). hp, dmg and spd are for a foe of level 1; `tier` sets what it is worth.
const F = (key, name, model, tier, hp, dmg, spd, ai, extra = {}) => ({ key, name, model, tier, hp, dmg, spd, ai, ...extra });
export const FOES = Object.fromEntries([
  F('slime', 'Gloom Slime', 'slime', 1, 14, 3, 1.5, 'melee', { weak: 'storm' }),
  F('rattler', 'Bone Rattler', 'skeleton', 1, 16, 4, 2.2, 'melee'),
  F('bat', 'Dusk Bat', 'bat', 1, 8, 3, 3.6, 'charge', { weak: 'storm' }),
  F('wolf', 'Mire Wolf', 'wolf', 1, 15, 4, 3.3, 'charge'),
  F('spore', 'Sporeling', 'shroom', 1, 12, 3, 1.6, 'ranged', { weak: 'fire', shot: 'earth', mark: ['poison', 1] }),
  F('spiderling', 'Spiderling', 'spider', 1, 7, 2, 3.2, 'melee', { weak: 'fire', size: 0.6 }),
  F('knight', 'Rust Knight', 'knight', 2, 34, 6, 1.9, 'melee', { weak: 'storm', armor: 0.3 }),
  F('spider', 'Cave Spider', 'spider', 2, 22, 5, 2.9, 'melee', { weak: 'fire', mark: ['poison', 1] }),
  F('cultist', 'Gloom Acolyte', 'cultist', 2, 20, 5, 2.0, 'caster', { shot: null }),
  F('wraith', 'Wraith', 'wraith', 2, 20, 5, 2.4, 'melee', { weak: 'fire', resist: 'frost', mark: ['chill', 2], el: 'frost' }),
  F('golem', 'Stone Golem', 'golem', 2, 44, 8, 1.4, 'melee', { weak: 'water', resist: 'storm', armor: 0.4 }),
  F('tarslime', 'Tar Slime', 'tarslime', 2, 24, 5, 1.6, 'melee', { weak: 'fire', mark: ['oil', 2] }),
  F('boghag', 'Bog Hag', 'boghag', 2, 20, 5, 1.9, 'caster', { weak: 'storm', shot: 'water', mark: ['wet', 3] }),
  F('graveknight', 'Grave Knight', 'graveknight', 2, 36, 7, 2.0, 'melee', { weak: 'fire', armor: 0.3, el: 'frost', mark: ['chill', 2] }),
  F('cinderimp', 'Cinder Imp', 'cinderimp', 2, 13, 4, 3.0, 'ranged', { weak: 'frost', resist: 'fire', shot: 'fire', mark: ['burn', 2] }),
  F('frosthound', 'Frost Hound', 'frosthound', 2, 20, 5, 3.4, 'charge', { weak: 'fire', resist: 'frost', el: 'frost', mark: ['chill', 2] }),
  F('stormcrow', 'Storm Crow', 'stormcrow', 2, 12, 4, 3.6, 'ranged', { weak: 'frost', resist: 'storm', shot: 'storm' }),
  F('troll', 'Bog Troll', 'troll', 3, 60, 9, 1.8, 'melee', { weak: 'fire', regen: 0.03 }),
  F('drakeling', 'Ember Drakeling', 'drake', 3, 44, 7, 2.2, 'ranged', { weak: 'frost', resist: 'fire', shot: 'fire', mark: ['burn', 3] }),
  F('mage', 'Dread Mage', 'mage', 3, 30, 7, 1.9, 'caster', { weak: 'storm', shot: null, hex: true }),
  F('magmagolem', 'Magma Golem', 'magmagolem', 3, 56, 9, 1.4, 'melee', { weak: 'water', resist: 'fire', armor: 0.4, el: 'fire', mark: ['burn', 3] }),
  F('rimeknight', 'Rime Knight', 'rimeknight', 3, 48, 8, 2.0, 'melee', { weak: 'fire', resist: 'frost', armor: 0.35, el: 'frost', mark: ['chill', 2] }),
  F('thundergolem', 'Thunder Golem', 'thundergolem', 3, 54, 9, 1.5, 'melee', { weak: 'water', resist: 'storm', armor: 0.4, el: 'storm' }),
  F('gloomknight', 'Gloom Knight', 'gloomknight', 3, 54, 9, 2.1, 'melee', { weak: 'storm', armor: 0.35 }),
  F('shade', 'Shade', 'shade', 3, 32, 8, 2.8, 'charge', { weak: 'fire', leech: 0.5 }),
  // wardens: one holds the way out of each land. `moves` are what it does besides its plain blow.
  F('broodmother', 'Mother of Webs', 'broodmother', 4, 200, 9, 2.3, 'melee', { boss: true, weak: 'fire', size: 1.5, moves: ['summon', 'volley'], brood: 'spiderling', shot: 'earth', mark: ['poison', 2] }),
  F('colossus', 'The Bone Colossus', 'colossus', 4, 260, 11, 1.7, 'melee', { boss: true, weak: 'frost', size: 1.6, moves: ['nova', 'summon'], brood: 'rattler' }),
  F('ashdrake', 'The Ashen Drake', 'ashdrake', 4, 250, 11, 2.2, 'melee', { boss: true, weak: 'water', resist: 'fire', size: 1.6, moves: ['volley', 'nova'], shot: 'fire', el: 'fire', mark: ['burn', 4] }),
  F('rimewyrm', 'The Rime Wyrm', 'rimewyrm', 4, 270, 11, 2.2, 'melee', { boss: true, weak: 'fire', resist: 'frost', size: 1.6, moves: ['nova', 'volley'], shot: 'frost', el: 'frost', mark: ['chill', 3] }),
  F('tempest', 'The Tempest Seer', 'tempest', 4, 230, 10, 2.5, 'ranged', { boss: true, weak: 'frost', resist: 'storm', size: 1.5, moves: ['volley', 'summon', 'nova'], brood: 'stormcrow', shot: 'storm', el: 'storm' }),
  F('king', 'The Gloom King', 'king', 5, 440, 13, 2.4, 'melee', { boss: true, size: 1.8, moves: ['nova', 'volley', 'summon'], brood: 'shade', shot: null }),
].map((f) => [f.key, f]));
export const FLOATING = ['bat', 'wraith', 'cinderimp', 'stormcrow', 'shade', 'tempest'];
// What makes a champion: a pack leader with a name of its own.
export const CHAMPS = {
  swift: ['Swift', 'Runs and strikes half again as fast.'], stout: ['Stout', 'Has three times the health.'], burning: ['Burning', 'Its blows set you alight.'],
  frostbound: ['Frostbound', 'Its blows Chill you.'], volatile: ['Volatile', 'Bursts when it dies.'], leeching: ['Leeching', 'Heals with every blow it lands.'],
};

// --- lands --------------------------------------------------------------------------------------------------
// The Keep is home. Every other land is crossed from its gate to its way out, which its warden holds.
// `lvl` is the level of what lives there; `land` is how it lies: [water below, rock above, trees above, dirt below].
export const ZONES = {
  keep: { name: "Wardens' Keep", look: 'vale', safe: true, lvl: 1 },
  vale: { name: 'The Lantern Vale', look: 'vale', lvl: 1, land: [0.3, 0.7, 0.62, 0.36], groups: [['slime', 'slime'], ['rattler', 'rattler'], ['bat', 'bat', 'bat'], ['wolf', 'wolf'], ['spore', 'slime'], ['rattler', 'bat']], boss: null },
  mire: { name: 'The Drowned Mire', look: 'mire', lvl: 4, land: [0.36, 0.74, 0.56, 0.3], groups: [['spider', 'spiderling', 'spiderling'], ['tarslime', 'slime'], ['boghag', 'spore'], ['wolf', 'wolf', 'wolf'], ['tarslime', 'spiderling']], boss: 'broodmother' },
  barrow: { name: 'The Bone Barrows', look: 'barrow', lvl: 7, land: [0.28, 0.7, 0.72, 0.5], groups: [['knight', 'rattler'], ['cultist', 'rattler', 'rattler'], ['wraith', 'bat'], ['graveknight'], ['wraith', 'rattler'], ['golem']], boss: 'colossus' },
  ash: { name: 'The Cinder Marches', look: 'ash', lvl: 11, land: [0.3, 0.66, 0.74, 0.54], groups: [['drakeling', 'cinderimp'], ['magmagolem'], ['troll', 'cinderimp'], ['cinderimp', 'cinderimp', 'cinderimp'], ['mage', 'cinderimp']], boss: 'ashdrake' },
  frost: { name: 'The Rimewaste', look: 'frost', lvl: 15, land: [0.3, 0.68, 0.64, 0.3], groups: [['rimeknight'], ['frosthound', 'frosthound', 'frosthound'], ['wraith', 'frosthound'], ['rimeknight', 'wraith'], ['troll', 'frosthound'], ['mage', 'wraith']], boss: 'rimewyrm' },
  storm: { name: 'The Thunder Steps', look: 'storm', lvl: 19, land: [0.28, 0.64, 0.7, 0.42], groups: [['thundergolem'], ['stormcrow', 'stormcrow', 'stormcrow'], ['mage', 'stormcrow'], ['thundergolem', 'stormcrow'], ['knight', 'mage'], ['troll', 'stormcrow']], boss: 'tempest' },
  hollow: { name: 'The Hollow', look: 'hollow', lvl: 23, land: [0.28, 0.66, 0.76, 0.52], groups: [['gloomknight', 'shade'], ['shade', 'shade'], ['gloomknight', 'mage'], ['troll', 'shade'], ['mage', 'wraith', 'shade']], boss: 'king' },
};
export const ORDER = ['vale', 'mire', 'barrow', 'ash', 'frost', 'storm', 'hollow'];
export const DEPTH_LEVELS = 26; // each time the King falls the Gloom goes deeper: every foe is this many levels higher

// --- items ------------------------------------------------------------------------------------------------------
// What a hero wears: slot -> [name, how many, icon].
// Every weapon from a chest carries an element: [word in its name, what its blows do, the mark they leave].
// It also gives +15% damage of that element. Air leaves no mark but strikes faster; Storm throws a spark instead.
export const WEAPON_EL = {
  fire: ['Burning', 'Your blows Burn.', 'burn'], water: ['Tidal', 'Your blows leave foes Wet.', 'wet'], oil: ['Tarred', 'Your blows leave foes Oiled.', 'oil'],
  frost: ['Rime', 'Your blows Chill.', 'chill'], storm: ['Charged', 'Your blows throw a spark at a foe nearby.', null], earth: ['Venom', 'Your blows Poison.', 'poison'],
  air: ['Gale', 'Your blows come 12% faster.', null],
};
export const SLOTS = { weapon: ['Weapon', 1, 'sword'], offhand: ['Off hand', 1, 'shield'], head: ['Head', 1, 'helm'], body: ['Body', 1, 'pouch'], feet: ['Feet', 1, 'boot'], charm: ['Charm', 2, 'gem'] };
// Base items: [name, art, what it always gives at item level 1]. Damage and armour grow with the item's level.
export const BASES = {
  weapon: [['Shortsword', 'sword', { dmg: [3, 6], aps: 1 }], ['War Axe', 'axe', { dmg: [5, 9], aps: 0.8 }], ['Twin Daggers', 'daggers', { dmg: [2, 4], aps: 1.3 }], ['Mace', 'mace', { dmg: [4, 7], aps: 0.9 }], ['Maul', 'hammer', { dmg: [7, 11], aps: 0.68 }], ['Scythe', 'scythe', { dmg: [4, 8], aps: 0.95 }]],
  offhand: [['Buckler', 'shield', { armor: 5 }], ['Spiked Shield', 'shieldspike', { armor: 4, thorns: 2 }], ['Lantern', 'lantern', { cdPct: 6 }], ['Orb', 'orb', { cdPct: 4, crit: 2 }]],
  head: [['Hood', 'hood', { armor: 3 }], ['Helm', 'helm', { armor: 5 }], ['Circlet', 'crown', { armor: 2, cdPct: 4 }]],
  body: [['Leather Coat', 'paint', { armor: 6 }], ['Mail', 'wall', { armor: 9 }], ['Robe', 'feather', { armor: 4, cdPct: 6 }]],
  feet: [['Boots', 'boot', { armor: 3 }], ['Treads', 'stone', { armor: 5 }]],
  charm: [['Ring', 'rings', {}], ['Amulet', 'star', {}], ['Idol', 'skull', {}], ['Charm', 'thorn', {}]],
};
// Affixes: [word, stat, least, most at item level 1, where it fits, prefix?]. Values grow with the item's level
// unless the stat is a percentage.
const ARMOUR = ['offhand', 'head', 'body', 'feet'], ANY = Object.keys(BASES);
export const AFFIXES = [
  ['Keen', 'dmgFlat', 1, 3, ['weapon', 'charm'], 1], ['Cruel', 'dmgPct', 8, 20, ['weapon', 'charm'], 1], ['Quick', 'apsPct', 5, 12, ['weapon', 'charm', 'feet'], 1], ['Stout', 'armor', 3, 6, ARMOUR, 1],
  ['Hale', 'life', 6, 12, ANY, 1], ['Wise', 'cdPct', 3, 7, ANY, 1], ['Fleet', 'movePct', 5, 10, ['feet', 'charm'], 1], ['Lucky', 'findPct', 8, 20, ANY, 1], ['Gilded', 'goldPct', 10, 30, ANY, 1], ['Deadly', 'crit', 3, 7, ['weapon', 'charm', 'head'], 1],
  ['of Mending', 'lifeRegen', 0.4, 0.9, ANY, 0], ['of the Leech', 'lifeOnHit', 1, 2, ['weapon', 'charm'], 0], ['of Thorns', 'thorns', 2, 4, ARMOUR, 0], ['of Harvest', 'lifeOnKill', 1, 3, ANY, 0],
  ['of Embers', 'firePct', 10, 25, ANY, 0], ['of Tides', 'waterPct', 10, 25, ANY, 0], ['of Rime', 'frostPct', 10, 25, ANY, 0], ['of Storms', 'stormPct', 10, 25, ANY, 0], ['of Gales', 'airPct', 10, 25, ANY, 0], ['of Tar', 'oilPct', 10, 25, ANY, 0],
  ['of Warding', 'resAll', 4, 8, ANY, 0], ['of Mastery', 'skills', 1, 1, ['weapon', 'offhand', 'head', 'charm'], 0],
];
export const PCT = ['cdPct', 'dmgPct', 'apsPct', 'movePct', 'findPct', 'goldPct', 'crit', 'firePct', 'waterPct', 'frostPct', 'stormPct', 'airPct', 'oilPct', 'earthPct', 'resAll', 'skills'];
export const STAT_TEXT = {
  dmg: 'damage', aps: 'attacks a second', armor: '+{n} armour', dmgFlat: '+{n} damage', dmgPct: '+{n}% damage', apsPct: '+{n}% attack speed', life: '+{n} life', cdPct: 'skills ready {n}% sooner', movePct: '+{n}% movement', findPct: '+{n}% better finds', goldPct: '+{n}% gold',
  crit: '+{n}% chance of a double blow', lifeRegen: '+{n} life a second', lifeOnHit: '+{n} life with every blow', thorns: 'attackers take {n}', lifeOnKill: '+{n} life for every kill',
  firePct: '+{n}% Fire damage', waterPct: '+{n}% Water damage', frostPct: '+{n}% Frost damage', stormPct: '+{n}% Storm damage', airPct: '+{n}% Air damage', oilPct: '+{n}% Oil damage', earthPct: '+{n}% Earth damage', resAll: '{n}% less damage from elements', skills: '+{n} to every skill',
};
// Uniques: one of a kind, each with a rule of its own (`u`, read by sim.js) on top of its numbers.
export const UNIQUES = [
  { slot: 'weapon', name: 'Copper Rod', art: 'bolt', base: { dmg: [4, 7], aps: 1.1 }, stats: { stormPct: 30, cdPct: 8 }, u: 'rod', el: 'storm', text: 'Conducted lightning arcs at full strength, not half.' },
  { slot: 'weapon', name: 'Flint and Steel', art: 'burst', base: { dmg: [4, 8], aps: 1 }, stats: { firePct: 25, oilPct: 25 }, u: 'flint', el: 'fire', text: 'Explosions are half again as big and as deadly.' },
  { slot: 'weapon', name: 'Ice Pick', art: 'flake', base: { dmg: [3, 7], aps: 1.2 }, stats: { frostPct: 30 }, u: 'pick', el: 'frost', text: 'Shattering a Frozen foe deals triple, not double.' },
  { slot: 'weapon', name: "Butcher's Cleaver", art: 'axe', base: { dmg: [6, 10], aps: 0.85 }, stats: { dmgPct: 20, lifeOnHit: 2 }, u: 'cleaver', text: 'Every kill gives back a tenth of your life.' },
  { slot: 'offhand', name: 'Wisp Jar', art: 'lantern', base: { cdPct: 6 }, stats: { lifeRegen: 0.8 }, u: 'wisp', text: 'A wisp flies with you and strikes what you strike.' },
  { slot: 'head', name: "Seer's Circlet", art: 'crown', base: { armor: 3, cdPct: 5 }, stats: { skills: 1 }, u: 'circlet', text: 'Every mark you leave lasts half again as long.' },
  { slot: 'feet', name: 'Silver Spurs', art: 'boot', base: { armor: 4 }, stats: { movePct: 15 }, u: 'spurs', text: 'A kill makes you run faster for 3 seconds.' },
  { slot: 'charm', name: 'Hourglass', art: 'hourglass', base: {}, stats: { apsPct: 8 }, u: 'hourglass', text: 'Your skills are ready a quarter sooner.' },
  { slot: 'charm', name: 'Golden Idol', art: 'coin', base: {}, stats: { goldPct: 60, findPct: 25 }, u: 'idol', text: 'Gold you pick up mends you a little.' },
  { slot: 'body', name: 'Thornmail', art: 'thorn', base: { armor: 10 }, stats: { thorns: 6, life: 20 }, u: 'thornmail', text: 'What strikes you is Poisoned.' },
];
export const RARITY = { plain: ['', '#e9e2d0'], magic: ['Magic', '#7fb4ff'], rare: ['Rare', '#ffe08a'], unique: ['Unique', '#ff9a3a'] };
export const POTIONS = { life: ['Red Draught', 0xff5a4a, 'Mends 45% of your life.', 30] };
export const POTION_MAX = 6;
// Shrines: stand at one and it lends you something for a minute.
export const SHRINES = { atk: ['Shrine of Blades', 0xff8a5a, 'Your blows are half again as hard.', 'sword'], def: ['Shrine of Stone', 0x7fc4ff, 'You take a third less.', 'shield'], lore: ['Shrine of Lore', 0xc08aff, 'Everything teaches you half again as much.', 'star'] };

// How each land looks (see view.js). `ground` is three shades for each terrain, in the order of zone.js T.
export const LOOKS = {
  vale: { ground: [[0x3f7040, 0x4a7d44, 0x386838], [0x8a8474, 0x9a9482, 0x736e60], [0x6f563a, 0x7c6242, 0x644d33], [0x1c3550, 0x1c3550, 0x1c3550], [0x5a5866, 0x64626f, 0x504e5c], [0x2c5332, 0x33603a, 0x284c2e]],
    water: [0x183a5c, 0x1d4468, 0x3f7fb0], glow: 0, trees: ['pine', 'pine', 'oak', 'oak', 'dead'], mountain: 'mountain', small: ['tuft', 'tuft', 'bush', 'rock'], mote: [0xd8ff8a, 'drift'], fire: 0xff8a30, map: 0x4a7d44 },
  mire: { ground: [[0x35603f, 0x3d6b45, 0x2e5538], [0x6f6a58, 0x7a7562, 0x5e5a4a], [0x4f4a34, 0x5a543a, 0x45402c], [0x1e3a34, 0x1e3a34, 0x1e3a34], [0x4a5a48, 0x546450, 0x404e3e], [0x24483a, 0x2a5242, 0x1f3f32]],
    water: [0x1e3a34, 0x25483c, 0x4f8a6a], glow: 0, trees: ['oak_mire', 'oak_mire', 'pine_mire', 'dead'], mountain: 'mountain_mire', small: ['tuft', 'bush_mire', 'glowcap', 'reed'], mote: [0x8dffb0, 'drift'], fire: 0x8dffb0, map: 0x3d6b45 },
  barrow: { ground: [[0x5a6248, 0x646c50, 0x50583f], [0x8a8474, 0x9a9482, 0x736e60], [0x6a5a48, 0x766650, 0x5e4f40], [0x24323a, 0x24323a, 0x24323a], [0x6a6870, 0x74727a, 0x5e5c66], [0x485038, 0x505a40, 0x3f4630]],
    water: [0x24323a, 0x2c3c46, 0x5a7a86], glow: 0, trees: ['dead', 'dead', 'oak'], mountain: 'mountain', small: ['tuft_dry', 'grave', 'grave', 'rock'], mote: [0xcfe8d8, 'rise'], fire: 0x8dffb0, map: 0x646c50 },
  ash: { ground: [[0x3a3230, 0x443a36, 0x302a28], [0x5a5450, 0x66605a, 0x4c4642], [0x4a3028, 0x56382c, 0x3e2822], [0x2a1410, 0x2a1410, 0x2a1410], [0x2e2626, 0x383030, 0x241e1e], [0x2a2422, 0x322a28, 0x221c1c]],
    water: [0xff5a10, 0xff7a20, 0xffc040], glow: 1.5, trees: ['dead_ash'], mountain: 'mountain_ash', small: ['emberrock', 'rock_ash', 'tuft_dry'], mote: [0xff8a2a, 'rise'], fire: 0xff5a2a, map: 0x4a3a34 },
  frost: { ground: [[0xc8d8e4, 0xd8e4ee, 0xb8cad8], [0x9aa4ae, 0xa8b2bc, 0x8a949e], [0x8a98a8, 0x98a6b4, 0x7c8a9a], [0x6aa0c0, 0x6aa0c0, 0x6aa0c0], [0x8a94a4, 0x98a2b0, 0x7c8696], [0xa8bccc, 0xb6c8d6, 0x9aaebe]],
    water: [0x7fb8d8, 0x9fd0e8, 0xdff4ff], glow: 0, trees: ['pine_snow'], mountain: 'mountain_snow', small: ['tuft_snow', 'rock_snow', ['crystal', 0x9fe8ff]], mote: [0xffffff, 'fall'], fire: 0x9fe8ff, map: 0xc8d8e4 },
  storm: { ground: [[0x4a4a6a, 0x54547a, 0x40405e], [0x7a7488, 0x868096, 0x6a6478], [0x5a5068, 0x665a76, 0x4e445c], [0x1c2850, 0x1c2850, 0x1c2850], [0x5a5480, 0x66608c, 0x4e4872], [0x363654, 0x3e3e60, 0x2e2e4a]],
    water: [0x1c2850, 0x24346a, 0x6a7ae0], glow: 0, trees: ['pine', 'dead'], mountain: 'mountain_storm', small: [['crystal', 0xc9a0ff], 'rock', 'tuft'], mote: [0xc9a0ff, 'rain'], fire: 0xc9a0ff, map: 0x54547a },
  hollow: { ground: [[0x2c2638, 0x352e44, 0x241f2e], [0x4a4458, 0x565064, 0x3e394a], [0x3a3040, 0x44384c, 0x302836], [0x1a1030, 0x1a1030, 0x1a1030], [0x342a50, 0x3e325c, 0x2a2242], [0x241f2e, 0x2c2638, 0x1c1826]],
    water: [0x241640, 0x3a2266, 0x8a4ad0], glow: 0.7, trees: ['dead_ash', 'dead'], mountain: 'mountain_hollow', small: [['crystal', 0xb264ff], 'rock_ash', 'grave'], mote: [0xb264ff, 'rise'], fire: 0xb264ff, map: 0x41385a },
};
