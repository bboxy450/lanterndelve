// Lanternmarch — https://github.com/bboxy450/lanternmarch
// Origin and credit policy: https://github.com/bboxy450/lanternmarch/blob/main/ATTRIBUTION.md
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanternmarch.

// All game content is data: cards, foes, relics. The combat engine (combat.js) interprets it.
// A card effect is [op, amount, extra]. Ops are listed in combat.js OPS.

const C = (id, name, type, cost, rarity, art, fx, up, extra = {}) =>
  ({ id, name, type, cost, rarity, art, fx, up, target: 'none', ...extra });
const E = { target: 'enemy' };

export const CARDS = Object.fromEntries([
  // starters
  C('slash', 'Slash', 'attack', 1, 'starter', 'sword', [['dmg', 7]], { fx: [['dmg', 10]] }, E),
  C('ward', 'Ward', 'skill', 1, 'starter', 'shield', [['block', 6]], { fx: [['block', 9]] }),
  C('flare', 'Lantern Flare', 'attack', 1, 'starter', 'lantern', [['dmg', 4], ['burn', 3]], { fx: [['dmg', 5], ['burn', 5]] }, { ...E, el: 'fire' }),
  C('shove', 'Shove', 'attack', 1, 'starter', 'parry', [['dmg', 5], ['weak', 1]], { fx: [['dmg', 7], ['weak', 2]] }, E),
  // attacks
  C('shatter', 'Shatter', 'attack', 2, 'common', 'mace', [['dmg', 11], ['vuln', 1]], { fx: [['dmg', 14], ['vuln', 2]] }, E),
  C('arc', 'Wide Arc', 'attack', 1, 'common', 'axe', [['dmgAll', 6]], { fx: [['dmgAll', 9]] }),
  C('fangs', 'Twin Fangs', 'attack', 1, 'common', 'daggers', [['dmg', 4, 2]], { fx: [['dmg', 6, 2]] }, E),
  C('lash', 'Ember Lash', 'attack', 1, 'common', 'whip', [['dmg', 3, 2], ['burn', 2]], { fx: [['dmg', 4, 2], ['burn', 3]] }, { ...E, el: 'fire' }),
  C('heavy', 'Heavy Swing', 'attack', 2, 'common', 'hammer', [['dmg', 18]], { fx: [['dmg', 24]] }, E),
  C('hilt', 'Hilt Knock', 'attack', 1, 'common', 'sword', [['dmg', 7], ['draw', 1]], { fx: [['dmg', 9], ['draw', 2]] }, E),
  C('sweep', 'Sweeping Light', 'attack', 1, 'common', 'ray', [['dmgAll', 4], ['weakAll', 1]], { fx: [['dmgAll', 6], ['weakAll', 2]] }),
  C('headlong', 'Headlong', 'attack', 0, 'common', 'horn', [['dmg', 9], ['selfDmg', 3]], { fx: [['dmg', 13], ['selfDmg', 3]] }, E),
  C('rush', 'Bulwark Rush', 'attack', 1, 'uncommon', 'shieldspike', [['dmgBlock', 1]], { cost: 0 }, E),
  C('flurry', 'Flurry', 'attack', 1, 'uncommon', 'daggers', [['dmg', 2, 4]], { fx: [['dmg', 2, 6]] }, E),
  C('wildfire', 'Wildfire', 'attack', 2, 'uncommon', 'fire', [['dmgAll', 4], ['burnAll', 5]], { fx: [['dmgAll', 6], ['burnAll', 7]] }, { el: 'fire' }),
  C('cinder', 'Cinder Burst', 'attack', 1, 'uncommon', 'burst', [['dmgPerBurn', 2]], { fx: [['dmgPerBurn', 3]] }, { ...E, el: 'fire' }),
  C('harvest', 'Harvest Light', 'attack', 2, 'rare', 'scythe', [['leechAll', 5]], { fx: [['leechAll', 7]] }, { exhaust: true }),
  C('skyfall', 'Skyfall', 'attack', 3, 'rare', 'star', [['dmg', 38]], { fx: [['dmg', 50]] }, E),
  // skills
  C('brace', 'Brace', 'skill', 2, 'common', 'tower', [['block', 13]], { fx: [['block', 17]] }),
  C('breath', 'Catch Breath', 'skill', 1, 'common', 'feather', [['block', 7], ['draw', 1]], { fx: [['block', 10], ['draw', 1]] }),
  C('parry', 'Parry', 'skill', 1, 'common', 'parry', [['block', 7], ['weak', 1]], { fx: [['block', 9], ['weak', 2]] }, E),
  C('oil', 'Oil Flask', 'skill', 1, 'common', 'flask', [['oil', 3]], { fx: [['oil', 5]] }, { ...E, el: 'oil' }),
  C('expose', 'Expose', 'skill', 0, 'common', 'eye', [['vuln', 2]], { fx: [['vuln', 3]] }, { ...E, exhaust: true }),
  C('scout', 'Scout Ahead', 'skill', 0, 'uncommon', 'eye', [['block', 3], ['draw', 1]], { fx: [['block', 5], ['draw', 1]] }),
  C('rally', 'Rally', 'skill', 0, 'uncommon', 'horn', [['draw', 2]], { fx: [['draw', 3]] }, { exhaust: true }),
  C('paint', 'War Paint', 'skill', 1, 'uncommon', 'paint', [['str', 2]], { fx: [['str', 3]] }, { exhaust: true }),
  C('glare', 'Glare', 'skill', 0, 'uncommon', 'skull', [['weakAll', 1]], { fx: [['weakAll', 2]] }, { exhaust: true }),
  C('fan', 'Fan the Flames', 'skill', 1, 'uncommon', 'bellows', [['doubleBurn', 1]], { cost: 0 }, { ...E, exhaust: true, el: 'air' }),
  C('wick', 'Trim the Wick', 'skill', 1, 'uncommon', 'candle', [['energy', 2]], { fx: [['energy', 3]] }, { exhaust: true }),
  C('mend', 'Mend', 'skill', 1, 'rare', 'heart', [['heal', 6]], { fx: [['heal', 9]] }, { exhaust: true }),
  C('vow', 'Iron Vow', 'skill', 2, 'rare', 'tower', [['block', 22]], { fx: [['block', 30]] }, { exhaust: true }),
  // powers
  C('thornmail', 'Thornmail', 'power', 1, 'uncommon', 'thorn', [['power', 3, 'thorns']], { fx: [['power', 5, 'thorns']] }),
  C('aura', 'Burning Aura', 'power', 1, 'uncommon', 'fire', [['power', 2, 'ember']], { fx: [['power', 3, 'ember']] }, { el: 'fire' }),
  C('vigil', 'Vigil', 'power', 1, 'uncommon', 'candle', [['power', 3, 'vigil']], { fx: [['power', 5, 'vigil']] }),
  C('kindling', 'Kindling', 'power', 1, 'uncommon', 'bellows', [['power', 1, 'kindle']], { fx: [['power', 2, 'kindle']] }, { el: 'fire' }),
  C('innerfire', 'Inner Fire', 'power', 2, 'rare', 'heart', [['power', 1, 'fury']], { cost: 1 }),
  C('stalwart', 'Stalwart', 'power', 2, 'rare', 'shieldspike', [['power', 1, 'stalwart']], { cost: 1 }),
  C('clarity', 'Clarity', 'power', 1, 'rare', 'star', [['power', 1, 'clarity']], { cost: 0 }),
  // water, storm, frost and more oil: the elements that react (see REACTIONS below)
  C('slick', 'Oil Slick', 'skill', 1, 'uncommon', 'barrel', [['oilAll', 2]], { fx: [['oilAll', 3]] }, { el: 'oil' }),
  C('tar', 'Tar Bomb', 'attack', 2, 'uncommon', 'barrel', [['dmg', 8], ['oil', 3]], { fx: [['dmg', 11], ['oil', 4]] }, { ...E, el: 'oil' }),
  C('splash', 'Splash', 'attack', 1, 'common', 'drop', [['dmg', 5], ['wet', 2]], { fx: [['dmg', 7], ['wet', 3]] }, { ...E, el: 'water' }),
  C('downpour', 'Downpour', 'skill', 1, 'uncommon', 'cloud', [['wetAll', 2]], { fx: [['wetAll', 3], ['block', 4]] }, { el: 'water' }),
  C('riptide', 'Riptide', 'attack', 2, 'uncommon', 'wave', [['dmgAll', 9], ['wetAll', 2], ['block', 4]], { fx: [['dmgAll', 12], ['wetAll', 2], ['block', 6]] }, { el: 'water' }),
  C('jolt', 'Jolt', 'attack', 1, 'common', 'bolt', [['dmg', 6]], { fx: [['dmg', 9]] }, { ...E, el: 'storm' }),
  C('chain', 'Chain Lightning', 'attack', 2, 'uncommon', 'chain', [['chain', 9, 3]], { fx: [['chain', 12, 3]] }, { ...E, el: 'storm' }),
  C('thunderhead', 'Thunderhead', 'power', 2, 'rare', 'cloud', [['power', 7, 'storm']], { fx: [['power', 10, 'storm']] }, { el: 'storm' }),
  C('nip', 'Frost Nip', 'attack', 1, 'common', 'flake', [['dmg', 4], ['chill', 2]], { fx: [['dmg', 6], ['chill', 3]] }, { ...E, el: 'frost' }),
  C('icewall', 'Ice Wall', 'skill', 2, 'common', 'tower', [['block', 11], ['chillAll', 1]], { fx: [['block', 14], ['chillAll', 2]] }, { el: 'frost' }),
  C('blizzard', 'Blizzard', 'attack', 2, 'rare', 'flake', [['dmgAll', 5], ['chillAll', 2]], { fx: [['dmgAll', 7], ['chillAll', 3]] }, { el: 'frost' }),
  C('hoarfrost', 'Hoarfrost', 'skill', 1, 'rare', 'flake', [['freeze', 1]], { cost: 0 }, { ...E, el: 'frost', exhaust: true }),
  // earth holds the hand, air throws it away, water makes it cheap, storm makes it hit harder
  C('root', 'Take Root', 'skill', 1, 'common', 'stone', [['block', 6], ['keepHand', 1]], { fx: [['block', 9], ['keepHand', 1]] }, { el: 'earth' }),
  C('stoneguard', 'Stoneguard', 'skill', 1, 'common', 'tower', [['block', 8]], { fx: [['block', 11]] }, { el: 'earth', retain: true }),
  C('boulder', 'Boulder', 'attack', 2, 'uncommon', 'stone', [['dmg', 10]], { fx: [['dmg', 13]], grow: 5 }, { ...E, el: 'earth', retain: true, grow: 4 }),
  C('tremor', 'Tremor', 'attack', 1, 'uncommon', 'stone', [['dmgAllPerHand', 2]], { fx: [['dmgAllPerHand', 3]] }, { el: 'earth' }),
  C('bedrock', 'Bedrock', 'power', 1, 'uncommon', 'tower', [['power', 2, 'keep']], { fx: [['power', 3, 'keep']] }, { el: 'earth' }),
  C('gust', 'Gust', 'skill', 0, 'common', 'wind', [['discard', 1], ['draw', 2]], { fx: [['discard', 1], ['draw', 3]] }, { el: 'air' }),
  C('squall', 'Squall', 'attack', 1, 'common', 'wind', [['dmg', 6]], { fx: [['dmg', 8]], onDiscard: [['dmgRandom', 8]] }, { ...E, el: 'air', onDiscard: [['dmgRandom', 6]] }),
  C('updraft', 'Updraft', 'skill', 1, 'uncommon', 'feather', [['block', 5], ['draw', 1]], { fx: [['block', 7], ['draw', 1]] }, { el: 'air', onDiscard: [['energy', 1], ['draw', 1]] }),
  C('cyclone', 'Cyclone', 'skill', 1, 'uncommon', 'wind', [['cycle', 1]], { cost: 0 }, { el: 'air' }),
  C('tailwind', 'Tailwind', 'power', 1, 'rare', 'feather', [['power', 3, 'tailwind']], { fx: [['power', 5, 'tailwind']] }, { el: 'air' }),
  C('flow', 'Flow', 'skill', 0, 'common', 'wave', [['discount', 1], ['draw', 1]], { fx: [['discount', 2], ['draw', 1]] }, { el: 'water' }),
  C('hightide', 'High Tide', 'power', 2, 'rare', 'wave', [['power', 1, 'tide']], { cost: 1 }, { el: 'water' }),
  C('charge', 'Static Charge', 'skill', 1, 'common', 'bolt', [['empowerHand', 3], ['block', 5], ['draw', 1]], { fx: [['empowerHand', 4], ['block', 7], ['draw', 1]] }, { el: 'storm' }),
  C('overload', 'Overload', 'skill', 0, 'uncommon', 'bolt', [['power', 1, 'surge']], { fx: [['power', 1, 'surge'], ['draw', 1]] }, { el: 'storm', exhaust: true }),
  C('field', 'Static Field', 'attack', 2, 'rare', 'burst', [['shave', 20]], { fx: [['shave', 30]] }, { el: 'storm', exhaust: true }),
  C('meteor', 'Meteor', 'attack', 2, 'rare', 'meteor', [['delay', [['dmgAll', 22], ['burnAll', 3]]]], { fx: [['delay', [['dmgAll', 30], ['burnAll', 4]]]] }, { el: 'fire' }),
  C('pyre', 'Funeral Pyre', 'power', 1, 'rare', 'skull', [['power', 25, 'pyre']], { fx: [['power', 40, 'pyre']] }, { el: 'fire' }),
  C('resonance', 'Resonance', 'power', 1, 'uncommon', 'ray', [['power', 1, 'resonance']], { cost: 0 }),
  // air is the swift hand: cheap blades, a count of the cards played this turn, and knives that fly when tossed
  C('knife', 'Throwing Knife', 'attack', 0, 'token', 'knife', [['dmg', 4]], null, { ...E, el: 'air', exhaust: true, ethereal: true, fleeting: true, onDiscard: [['dmgRandom', 4]], plural: 'Throwing Knives' }),
  C('palm', 'Palm Knives', 'skill', 1, 'common', 'knife', [['make', 3, 'knife']], { fx: [['make', 4, 'knife']] }, { el: 'air' }),
  C('whirl', 'Whirling Steel', 'power', 2, 'rare', 'fan', [['power', 1, 'whirl']], { cost: 1 }, { el: 'air' }),
  C('jab', 'Quick Jab', 'attack', 0, 'common', 'daggers', [['dmg', 5]], { fx: [['dmg', 8]] }, { ...E, el: 'air' }),
  C('sidestep', 'Sidestep', 'skill', 1, 'common', 'boot', [['block', 5], ['discount', 1]], { fx: [['block', 8], ['discount', 1]] }, { el: 'air' }),
  C('dark', 'Knife in the Dark', 'attack', 1, 'uncommon', 'hood', [['dmgUnaware', 9]], { fx: [['dmgUnaware', 12]] }, { ...E, el: 'air' }),
  C('flourish', 'Killing Flourish', 'attack', 1, 'uncommon', 'fan', [['dmgPerPlayed', 3]], { fx: [['dmgPerPlayed', 4]] }, { ...E, el: 'air' }),
  C('mercy', 'Mercy Stroke', 'attack', 2, 'rare', 'scythe', [['dmgLow', 11]], { fx: [['dmgLow', 14]] }, { ...E, el: 'air' }),
  C('deft', 'Deft Hands', 'power', 1, 'uncommon', 'feather', [['power', 1, 'deft']], { cost: 0 }, { el: 'air' }),
  // earth is the wall: Block that grows while held, pays for holding, and falls on the foe
  C('rampart', 'Rampart', 'skill', 2, 'uncommon', 'wall', [['block', 10]], { fx: [['block', 13]], grow: 5 }, { el: 'earth', retain: true, grow: 4 }),
  C('granite', 'Granite Skin', 'power', 1, 'uncommon', 'stone', [['power', 2, 'granite']], { fx: [['power', 3, 'granite']] }, { el: 'earth' }),
  C('landslide', 'Landslide', 'attack', 2, 'rare', 'stone', [['dmgAllBlock', 1]], { cost: 1 }, { el: 'earth' }),
  // earth also stuns (a foe loses its turn) and poisons (damage every turn that never fades)
  C('stonefist', 'Stone Fist', 'attack', 2, 'uncommon', 'fist', [['dmg', 9], ['stun', 1]], { fx: [['dmg', 13], ['stun', 1]] }, { ...E, el: 'earth', exhaust: true }),
  C('entomb', 'Entomb', 'skill', 2, 'uncommon', 'tomb', [['stun', 1], ['block', 4]], { cost: 1 }, { ...E, el: 'earth', retain: true, exhaust: true }),
  C('quake', 'Quake', 'attack', 3, 'rare', 'crack', [['dmgAll', 10], ['stunAll', 1]], { cost: 2 }, { el: 'earth', exhaust: true }),
  C('thornlash', 'Thornlash', 'attack', 1, 'common', 'vine', [['dmg', 5], ['poison', 2]], { fx: [['dmg', 7], ['poison', 3]] }, { ...E, el: 'earth' }),
  C('spores', 'Spore Cloud', 'skill', 1, 'uncommon', 'fog', [['poisonAll', 2]], { fx: [['poisonAll', 3]] }, { el: 'earth' }),
  C('bramble', 'Bramble Skin', 'power', 1, 'uncommon', 'thorn', [['power', 1, 'bramble']], { fx: [['power', 2, 'bramble']] }, { el: 'earth' }),
  // water is the spellbook: Energy, mending, and a card cast twice
  C('wellspring', 'Wellspring', 'power', 1, 'uncommon', 'drop', [['power', 1, 'well']], { cost: 0 }, { el: 'water' }),
  C('ripple', 'Ripple', 'skill', 1, 'rare', 'rings', [['power', 1, 'echo']], { cost: 0 }, { el: 'water', exhaust: true }),
  C('rain', 'Soothing Rain', 'skill', 1, 'uncommon', 'cloud', [['heal', 4], ['wetAll', 2]], { fx: [['heal', 6], ['wetAll', 2]] }, { el: 'water', exhaust: true }),
  // storm is raw damage: lightning that leaps, scatters, and answers every Storm card
  C('ball', 'Ball Lightning', 'attack', 2, 'uncommon', 'orb', [['dmgRandom', 5, 4]], { fx: [['dmgRandom', 7, 4]] }, { el: 'storm' }),
  C('caller', 'Stormcaller', 'power', 1, 'rare', 'totem', [['power', 4, 'caller']], { fx: [['power', 6, 'caller']] }, { el: 'storm' }),
  // the fallen: a slain foe leaves its bones, and these cards spend them (`corpse: true`)
  C('boneburst', 'Bone Burst', 'attack', 1, 'uncommon', 'bones', [['dmgAllFallen', 50]], { fx: [['dmgAllFallen', 75]] }, { corpse: true }),
  C('rites', 'Last Rites', 'skill', 0, 'uncommon', 'bones', [['energy', 1], ['draw', 2]], { fx: [['energy', 2], ['draw', 2]] }, { corpse: true }),
  // many small hits, and powers that answer every hit: the two multiply
  C('needles', 'Needle Rain', 'attack', 1, 'uncommon', 'fan', [['dmgAll', 2, 3]], { fx: [['dmgAll', 3, 3]] }, { el: 'air' }),
  C('hundred', 'Hundred Cuts', 'attack', 2, 'rare', 'daggers', [['dmg', 1, 8]], { fx: [['dmg', 1, 11]] }, { ...E, el: 'air' }),
  C('envenom', 'Venom Coat', 'power', 2, 'rare', 'vine', [['power', 1, 'envenom']], { cost: 1 }, { el: 'earth' }),
  C('frostbite', 'Frostbitten Steel', 'power', 1, 'uncommon', 'flake', [['power', 1, 'frostbite']], { cost: 0 }, { el: 'frost' }),
  C('oiled', 'Oiled Blades', 'power', 1, 'uncommon', 'barrel', [['power', 1, 'oiled']], { cost: 0 }, { el: 'oil' }),
  C('spray', 'Sea Spray', 'power', 1, 'uncommon', 'wave', [['power', 1, 'spray']], { cost: 0 }, { el: 'water' }),
  C('bladework', 'Bladework', 'power', 1, 'uncommon', 'parry', [['power', 1, 'bladework']], { cost: 0 }, { el: 'air' }),
  // sentries: devices that fire by themselves at the end of each turn
  C('boltsentry', 'Bolt Sentry', 'skill', 1, 'uncommon', 'totem', [['sentry', 1, 'bolt']], { cost: 0 }, { el: 'storm' }),
  C('flamesentry', 'Flame Sentry', 'skill', 1, 'uncommon', 'fire', [['sentry', 1, 'flame']], { cost: 0 }, { el: 'fire' }),
  C('frostsentry', 'Frost Sentry', 'skill', 1, 'uncommon', 'flake', [['sentry', 1, 'frost']], { cost: 0 }, { el: 'frost' }),
  C('bladesentry', 'Blade Sentry', 'skill', 1, 'uncommon', 'fan', [['sentry', 1, 'blade']], { cost: 0 }, { el: 'air' }),
  C('bonesentry', 'Bone Sentry', 'skill', 1, 'rare', 'bones', [['sentry', 1, 'bone']], { cost: 0 }),
  C('overseer', 'Overseer', 'power', 2, 'rare', 'eye', [['power', 1, 'overseer']], { cost: 1 }),
  // the Wisp: a familiar that takes blows meant for you, and whose health is its strength
  C('callwisp', 'Call the Wisp', 'skill', 1, 'common', 'lantern', [['summon', 8]], { fx: [['summon', 12]] }),
  C('kindlewisp', 'Feed the Flame', 'skill', 1, 'uncommon', 'candle', [['summon', 5], ['block', 5]], { fx: [['summon', 7], ['block', 7]] }),
  C('wispstrike', 'Wisp Strike', 'attack', 1, 'uncommon', 'ray', [['dmgWisp', 100]], { cost: 0 }, E),
  C('flareup', 'Flare Up', 'attack', 2, 'rare', 'ray', [['summon', 6], ['dmgWispAll', 50]], { fx: [['summon', 9], ['dmgWispAll', 50]] }),
  // the forged blade: one card that every Forge makes heavier, for the whole battle
  C('blade', "Warden's Blade", 'attack', 2, 'token', 'sword', [['dmg', 10]], null, { ...E, retain: true }),
  C('temper', 'Temper', 'skill', 1, 'common', 'hammer', [['forge', 6], ['block', 4]], { fx: [['forge', 9], ['block', 6]] }),
  C('quench', 'Quench', 'skill', 0, 'uncommon', 'drop', [['forge', 4], ['draw', 1]], { fx: [['forge', 6], ['draw', 1]] }),
  C('masterwork', 'Masterwork', 'power', 1, 'rare', 'whetstone', [['power', 3, 'masterwork']], { fx: [['power', 5, 'masterwork']] }),
  // cards that reach outside the battle: they brew potions for the belt, or bring a relic home
  C('brew', 'Brew', 'skill', 1, 'uncommon', 'flask', [['brew', 1]], { cost: 0 }, { exhaust: true }),
  C('alchemy', 'Field Alchemy', 'power', 1, 'rare', 'flask', [['power', 1, 'alchemy']], { cost: 0 }),
  C('unearth', 'Unearth', 'skill', 3, 'rare', 'crown', [['relic', 1]], { cost: 2 }, { exhaust: true, consume: true }),
  // one heavy blow: big single hits, percentages that favour them, and more Energy to pay for them
  C('maul', 'Maul', 'attack', 3, 'common', 'hammer', [['dmg', 27]], { fx: [['dmg', 35]] }, E),
  C('worldsplitter', 'Worldsplitter', 'attack', 4, 'rare', 'axe', [['dmg', 46], ['vuln', 2]], { fx: [['dmg', 60], ['vuln', 2]] }, E),
  C('giantkiller', 'Giant Killer', 'attack', 2, 'uncommon', 'mace', [['dmgGiant', 14]], { fx: [['dmgGiant', 18]] }, E),
  C('hammerfall', 'Hammerfall', 'attack', 0, 'uncommon', 'hammer', [['dmgX', 13]], { fx: [['dmgX', 17]] }, { ...E, x: true, xOnce: true }),
  C('windup', 'Wind Up', 'skill', 1, 'uncommon', 'horn', [['power', 1, 'windup']], { cost: 0 }),
  C('heavyhand', 'Heavy Hand', 'power', 1, 'uncommon', 'fist', [['power', 50, 'heavyhand']], { fx: [['power', 75, 'heavyhand']] }),
  C('reserves', 'Deep Reserves', 'power', 2, 'rare', 'heart', [['power', 1, 'reserves']], { cost: 1 }),
  C('capacitor', 'Capacitor', 'power', 1, 'uncommon', 'orb', [['power', 3, 'capacitor']], { fx: [['power', 5, 'capacitor']] }, { el: 'storm' }),
  C('overclock', 'Overclock', 'skill', 1, 'uncommon', 'candle', [['energy', 1], ['delay', [['energy', 2]]]], { fx: [['energy', 2], ['delay', [['energy', 2]]]] }),
  C('battery', 'Stored Lightning', 'skill', 0, 'uncommon', 'bolt', [['energy', 2]], { fx: [['energy', 3]] }, { el: 'storm', retain: true, exhaust: true }),
  // cards that play other cards, and powers that play the top of the deck when something happens
  C('muster', 'Muster', 'skill', 2, 'rare', 'horn', [['playAll', 'basics', 'draw']], { cost: 1 }, { exhaust: true }),
  C('coronation', 'Coronation', 'skill', 3, 'rare', 'crown', [['playAll', 'powers', 'draw']], { cost: 2 }, { exhaust: true }),
  C('cloudburst', 'Cloudburst', 'skill', 2, 'rare', 'cloud', [['playAll', 'storm', 'draw']], { cost: 1 }, { el: 'storm', exhaust: true }),
  C('rekindle', 'Rekindle', 'skill', 2, 'rare', 'fire', [['playAll', 'fire', 'discard']], { cost: 1 }, { el: 'fire', exhaust: true }),
  C('bladestorm', 'Blade Storm', 'skill', 1, 'uncommon', 'fan', [['make', 2, 'knife'], ['playAll', 'knives', 'hand']], { fx: [['make', 3, 'knife'], ['playAll', 'knives', 'hand']] }, { el: 'air' }),
  C('order', 'Standing Order', 'power', 3, 'rare', 'drum', [['power', 1, 'order']], { cost: 2 }),
  C('chainreact', 'Chain Reaction', 'power', 2, 'rare', 'burst', [['power', 1, 'chainreact']], { cost: 1 }),
  C('spree', 'Killing Spree', 'power', 1, 'uncommon', 'scythe', [['power', 1, 'spree']], { cost: 0 }),
  C('chamber', 'Echo Chamber', 'power', 3, 'rare', 'rings', [['power', 1, 'chamber']], { cost: 2 }),
  // cards that do not add up in a straight line: they count, choose, grow, gamble or feed on what happened before
  C('maelstrom', 'Maelstrom', 'attack', 0, 'rare', 'vortex', [['dmgAll', 6]], { fx: [['dmgAll', 8]] }, { el: 'storm', x: true }),
  C('fork', 'Fork in the Road', 'skill', 1, 'common', 'sign', [], { choose: [['Guard', [['block', 11]]], ['Scout', [['draw', 3]]]] }, { choose: [['Guard', [['block', 8]]], ['Scout', [['draw', 2]]]] }),
  C('twofaced', 'Two-Faced Coin', 'attack', 1, 'uncommon', 'coin', [], { choose: [['Heads', [['dmg', 15]]], ['Tails', [['vuln', 3], ['weak', 3]]]] }, { ...E, choose: [['Heads', [['dmg', 11]]], ['Tails', [['vuln', 2], ['weak', 2]]]] }),
  C('prismflask', 'Prism Flask', 'skill', 1, 'uncommon', 'prism', [], { cost: 0 }, { ...E, choose: [['Fire', [['burn', 4]]], ['Water', [['wet', 3]]], ['Frost', [['chill', 3]]], ['Oil', [['oil', 3]]]] }),
  C('whet', 'Whetted Edge', 'attack', 1, 'common', 'whetstone', [['dmg', 6]], { fx: [['dmg', 8]], ramp: 4 }, { ...E, ramp: 3 }),
  C('drill', 'Shield Drill', 'skill', 1, 'common', 'shield', [['block', 5]], { fx: [['block', 7]], ramp: 3 }, { ramp: 2 }),
  C('tally', 'Ash Tally', 'attack', 1, 'uncommon', 'bones', [['dmgPer', 3, 'exhaust']], { fx: [['dmgPer', 4, 'exhaust']] }, E),
  C('encore', 'Encore', 'skill', 0, 'uncommon', 'bell', [['recall', 1]], { fx: [['recall', 1], ['draw', 1]] }, { exhaust: true }),
  C('wildsurge', 'Wild Surge', 'skill', 1, 'uncommon', 'dice', [['playTop', 1]], { cost: 0 }),
  C('reaper', "Reaper's Due", 'attack', 1, 'uncommon', 'scythe', [['dmgKill', 9, [['energy', 1], ['draw', 1]]]], { fx: [['dmgKill', 12, [['energy', 1], ['draw', 1]]]] }, E),
  C('trophy', 'Trophy Hunter', 'attack', 2, 'rare', 'crown', [['dmgKill', 16, [['bounty', 15]]]], { fx: [['dmgKill', 20, [['bounty', 25]]]] }, E),
  C('riposte', 'Riposte', 'attack', 1, 'uncommon', 'parry', [['dmgIntent', 1]], { cost: 0 }, E),
  C('crescendo', 'Crescendo', 'attack', 3, 'uncommon', 'drum', [['dmg', 20]], { fx: [['dmg', 26]] }, { ...E, cheaper: true }),
  C('laststand', 'Last Stand', 'skill', 1, 'rare', 'tower', [['blockMissing', 50]], { fx: [['blockMissing', 75]] }, { exhaust: true }),
  C('catalyst', 'Catalyst', 'skill', 1, 'rare', 'flask', [['doubleMarks', 1]], { cost: 0 }, { ...E, exhaust: true }),
  C('bloodprice', 'Blood Price', 'skill', 0, 'uncommon', 'blood', [['selfDmg', 4], ['energy', 2]], { fx: [['selfDmg', 4], ['energy', 2], ['draw', 1]] }),
  C('bide', 'Bide', 'skill', 1, 'common', 'candle', [['block', 6], ['delay', [['energy', 1], ['draw', 2]]]], { fx: [['block', 9], ['delay', [['energy', 1], ['draw', 2]]]] }),
  C('memory', 'Ashen Ledger', 'power', 1, 'uncommon', 'paint', [['power', 1, 'memory']], { cost: 0 }),
  // junk that foes shuffle into your deck
  C('soot', 'Soot', 'status', -1, 'status', 'fog', [], null, { unplayable: true, ethereal: true }),
].map((c) => [c.id, c]));

// Elements. A card of an element leaves that element's mark on what it touches, and marks react.
export const ELEMENTS = {
  fire: { name: 'Fire', color: '#ff8a3a', icon: 'flame', mark: 'Burn' },
  water: { name: 'Water', color: '#4aa8ff', icon: 'drop', mark: 'Wet' },
  oil: { name: 'Oil', color: '#d9a92c', icon: 'oil', mark: 'Oiled' },
  frost: { name: 'Frost', color: '#9fe8ff', icon: 'flake', mark: 'Chill' },
  storm: { name: 'Storm', color: '#c9a0ff', icon: 'bolt', mark: null },
  earth: { name: 'Earth', color: '#a8c070', icon: 'stone', mark: null },
  air: { name: 'Air', color: '#e4ecff', icon: 'wind', mark: null },
};
// The reaction table, for the in-game codex. The rules themselves are Combat.touch() in combat.js.
export const REACTIONS = [
  ['fire', 'oil', 'Explosion', 'Fire or Storm on an Oiled foe: 4 damage per Oil to it, half to the others. Oil thrown on a Burning foe does the same.'],
  ['storm', 'water', 'Conduct', 'Storm damage on a Wet foe is doubled, half of it arcs to every other foe, and the Wet is spent.'],
  ['frost', 'water', 'Freeze', 'Frost on a Wet foe, or Water on a Chilled one: it is Frozen. A Frozen foe is stunned: it loses its turn and what it meant to do.'],
  ['earth', null, 'Stun', 'Earth can stun without ice. Nobody is stunned twice running: a foe must act once first, a warden or the King twice.'],
  ['earth', null, 'Poison', 'Earth also poisons: damage at the start of every turn, through Block, that never fades.'],
  ['frost', null, 'Shatter', 'The next attack on a Frozen foe deals double and breaks the ice. It stays stunned.'],
  ['fire', 'water', 'Steam', 'Fire on a Wet foe: both are spent and ALL foes are Weakened.'],
  ['water', 'fire', 'Scald', 'Water on a Burning foe: 2 damage per Burn, and it is left Wet.'],
  ['frost', 'fire', 'Quench', 'Frost puts out Burn. Fire melts Chill, and thaws a Frozen foe into a Wet one.'],
  ['earth', null, 'Hold', 'Earth cards keep cards in your hand between turns, and pay you in Block for holding. A held card can grow.'],
  ['air', null, 'Toss', 'Air cards are swift: cheap blades, tosses and redraws. Some cards do something when they are tossed away, and a few count the cards you played this turn.'],
  ['water', null, 'Flow', 'Water cards make the next cards cheaper, give Energy, or cast a card twice.'],
  ['storm', null, 'Charge', 'Storm cards make the other cards in your hand hit harder, and lightning leaps from foe to foe.'],
  ['water', null, 'Douse', 'Playing a Water or Frost card puts out your own Burn. Playing a Fire card melts your own Chill.'],
];

// Heroes. Each starts with a signature relic that changes the cards of their elements, a deck of their
// own, and finds cards of their elements more often.
export const HEROES = {
  ember: { name: 'Ember Warden', growth: { atk: 4, def: 3, lore: 3 }, hp: 80, relic: 'lantern', els: ['fire', 'oil', 'air'], blurb: 'Soaks foes in oil and sets them alight.',
    deck: ['slash', 'slash', 'slash', 'slash', 'ward', 'ward', 'ward', 'ward', 'flare', 'oil'] },
  tide: { name: 'Tidecaller', growth: { atk: 3, def: 3, lore: 4 }, hp: 80, relic: 'stormglass', els: ['water', 'storm', 'air'], blurb: 'Drenches the field, then calls the lightning.',
    deck: ['slash', 'slash', 'slash', 'ward', 'ward', 'ward', 'ward', 'splash', 'jolt', 'jolt'] },
  rime: { name: 'Rimeguard', growth: { atk: 3, def: 4, lore: 3 }, hp: 68, relic: 'aegis', els: ['frost', 'water', 'earth'], blurb: 'Stands behind a wall of ice and freezes what comes.',
    deck: ['slash', 'slash', 'slash', 'ward', 'ward', 'ward', 'ward', 'ward', 'nip', 'splash'] },
  dusk: { name: 'Duskblade', growth: { atk: 5, def: 2, lore: 3 }, hp: 74, relic: 'sheath', els: ['air', 'oil', 'storm'], blurb: 'Strikes fast and often, and is gone before the answer comes.',
    deck: ['slash', 'slash', 'slash', 'ward', 'ward', 'ward', 'ward', 'jab', 'jab', 'palm'] },
};
export const STARTER_DECK = HEROES.ember.deck;

export const POWERS = {
  thorns: ['Thorns', 'When a foe hits you, it takes {n} damage.'],
  ember: ['Burning Aura', 'At the start of your turn, apply {n} Burn to every foe.'],
  vigil: ['Vigil', 'At the start of your turn, gain {n} Block.'],
  kindle: ['Kindling', 'Your attacks apply {n} Burn with every hit.'],
  envenom: ['Venom Coat', 'Your attacks apply {n} Poison with every hit.'],
  frostbite: ['Frostbitten Steel', 'Your attacks apply {n} Chill with every hit.'],
  oiled: ['Oiled Blades', 'Your attacks apply {n} Oil with every hit.'],
  spray: ['Sea Spray', 'Your attacks apply {n} Wet with every hit.'],
  overseer: ['Overseer', 'Each sentry fires {n} more time at the end of your turn.'],
  masterwork: ['Masterwork', 'Whenever you play an Attack that costs 2 or more, Forge {n}.'],
  alchemy: ['Field Alchemy', 'The first foe to die each battle leaves a potion.'],
  windup: ['Wind Up', 'Your next Attack that costs 2 or more deals triple damage.'],
  heavyhand: ['Heavy Hand', 'Your Attacks that cost 2 or more deal {n}% more damage.'],
  reserves: ['Deep Reserves', 'Gain {n} more Energy each turn.'],
  capacitor: ['Capacitor', 'Energy you do not spend is kept for your next turn, up to {n}.'],
  order: ['Standing Order', 'At the start of each turn, play the top card of your draw pile for free.'],
  chainreact: ['Chain Reaction', 'Whenever one of your cards sets off a reaction, play the top card of your draw pile for free.'],
  spree: ['Killing Spree', 'Whenever a foe dies, play the top card of your draw pile for free.'],
  chamber: ['Echo Chamber', 'The first card you play each turn is played twice.'],
  whirl: ['Whirling Steel', 'Your Throwing Knives hit ALL foes.'],
  bladework: ['Bladework', 'Gain {n} Block with every hit you land.'],
  storm: ['Thunderhead', 'At the start of your turn, strike a random foe for {n} Storm damage.'],
  keep: ['Bedrock', 'At the end of your turn, keep your {n} costliest cards in hand.'],
  tailwind: ['Tailwind', 'Whenever a card is tossed from your hand, a random foe takes {n} damage.'],
  tide: ['High Tide', 'The first card you play each turn costs 0.'],
  surge: ['Overload', 'Your next Attack deals double damage.'],
  pyre: ['Funeral Pyre', 'When a foe dies, the others take {n}% of its max health.'],
  deft: ['Deft Hands', 'The third card you play each turn gives 1 Energy and draws {n} card.'],
  granite: ['Granite Skin', 'At the end of your turn, gain {n} Block for each card you hold.'],
  well: ['Wellspring', 'The first Water card you play each turn gives {n} Energy.'],
  echo: ['Ripple', 'Your next card takes effect twice.'],
  caller: ['Stormcaller', 'Whenever you play a Storm card, a random foe takes {n} Storm damage.'],
  bramble: ['Bramble Skin', 'When a foe hits you, it gains {n} Poison.'],
  memory: ['Ashen Ledger', 'Whenever a card is Exhausted during your turn, draw {n} card.'],
  resonance: ['Resonance', 'Whenever one of your cards sets off a reaction, draw {n} card.'],
  fury: ['Inner Fire', 'At the start of your turn, gain {n} Might.'],
  stalwart: ['Stalwart', 'Your Block no longer fades between turns.'],
  clarity: ['Clarity', 'Draw {n} more card each turn.'],
};

export const STATUS = {
  str: ['Might', 'Attacks deal {n} more damage.'],
  weak: ['Weakened', 'Deals 25% less attack damage for {n} turn(s).'],
  vuln: ['Exposed', 'Takes 50% more attack damage for {n} turn(s).'],
  burn: ['Burn', 'Takes {n} damage at the start of its turn, then Burn drops by 1. Oil explodes on it, Water scalds it, Frost puts it out.'],
  wet: ['Wet', 'For {n} turn(s): Storm conducts (double, arcing to the others), Frost freezes it, Fire turns it to steam.'],
  oil: ['Oiled', 'Fire or Storm makes it explode: 4 damage per Oil ({n}) here, half to the others.'],
  chill: ['Chill', 'Its attacks deal {n} less. Water freezes it, Fire melts it. Drops by 1 each turn.'],
  frozen: ['Frozen', 'Stunned in ice: it loses its turn and what it meant to do. The next attack on it deals double and breaks the ice, but not the stun.'],
  stun: ['Stunned', 'Loses its turn, and what it meant to do is forgotten.'],
  poison: ['Poison', 'Takes {n} damage at the start of its turn. Poison does not fade.'],
};

// The view of a card with its upgrade applied.
export function cardView(inst) {
  const base = CARDS[inst.id], e = inst.ench && ENCHANTS[inst.ench];
  const v = !inst.up || !base.up ? { ...base, upgraded: false, plus: inst.plus || 0 } : { ...base, ...base.up, name: base.name + '+', upgraded: true, plus: inst.plus || 0 };
  return e ? { ...v, ...e.edit(v), ench: inst.ench, name: `${e.name} ${v.name}` } : v;
}

// --- sentries, the Wisp and the forged blade -------------------------------------------------------------
// Sentries are devices a card sets on the field. Each fires by itself at the end of your turn, a set
// number of times, then falls apart. Foes cannot touch them. At most four stand at once.
// [name, shots, element, what one shot does (card effects), the words for it]
export const SENTRIES = {
  bolt: ['Bolt Sentry', 3, 'storm', [['dmgRandom', 6]], 'deals 6 Storm damage to a random foe'],
  flame: ['Flame Sentry', 3, 'fire', [['dmgAll', 3], ['burnAll', 1]], 'deals 3 Fire damage to ALL foes and applies 1 Burn'],
  frost: ['Frost Sentry', 2, 'frost', [['chillAll', 2]], 'applies 2 Chill to ALL foes'],
  blade: ['Blade Sentry', 3, 'air', [['dmgRandom', 4, 2]], 'throws two blades for 4 damage at random foes'],
  bone: ['Bone Sentry', 3, null, [['sentryBone', 40]], 'bursts a fallen foe for 40% of its health to ALL foes, or deals 5 if none has fallen'],
};
export const SENTRY_CAP = 4;

// --- potions --------------------------------------------------------------------------------------------
// One-use bottles on the hero's belt (POTION_SLOTS of them). In a fight a potion costs nothing to use on
// your turn; it picks its own target. `fx` is a list of card effects. A `passive` potion is never drunk:
// it waits for what it guards against. `anywhere` can also be drunk on the map.
const Pn = (name, color, price, text, fx, extra = {}) => ({ name, color, price, text, fx, ...extra });
export const POTIONS = {
  red: Pn('Red Draught', 0xff5a4a, 45, 'Heal 20 HP.', [['heal', 20]], { heals: 20, anywhere: true }),
  fire: Pn('Fire Flask', 0xff8a3a, 50, 'Deal 14 damage to ALL foes and apply 3 Burn.', [['dmgAll', 14], ['burnAll', 3]], { el: 'fire' }),
  storm: Pn('Bottled Storm', 0xc9a0ff, 55, 'Gain 2 Energy and draw 2 cards.', [['energy', 2], ['draw', 2]]),
  iron: Pn('Iron Tonic', 0x7fc4ff, 40, 'Gain 20 Block.', [['block', 20]]),
  might: Pn('Might Elixir', 0xff9a5a, 55, 'Gain 3 Might for this battle.', [['str', 3]]),
  frost: Pn('Frost Phial', 0x9fe8ff, 55, 'Freeze the foe that is about to hit you hardest.', [['freeze', 1]], { aim: 'threat' }),
  venom: Pn('Venom Vial', 0x9be07a, 50, 'Apply 5 Poison to ALL foes.', [['poisonAll', 5]]),
  echo: Pn('Liquid Echo', 0x7fd0ff, 60, 'Your next card takes effect twice.', [['power', 1, 'echo']]),
  quick: Pn('Quicksilver', 0xe4ecff, 70, 'Play the top 3 cards of your draw pile for free.', [['playTop', 3]]),
  phoenix: Pn('Phoenix Tears', 0xffe08a, 110, 'Never drunk. If you would die, the bottle breaks and you live, with a third of your health.', [], { passive: true, rare: true }),
};
export const POTION_SLOTS = 3;
export function rollPotions(rng, n) {
  const pool = Object.keys(POTIONS), out = [];
  while (out.length < n && pool.length) { let r = rng.next() * pool.reduce((s, k) => s + (POTIONS[k].rare ? 1 : 4), 0), i = 0; while (i < pool.length - 1 && (r -= POTIONS[pool[i]].rare ? 1 : 4) > 0) i++; out.push(...pool.splice(i, 1)); }
  return out;
}

// --- what the words on a card mean ---------------------------------------------------------------------
// A card names its effects in a word or two; the meaning is shown beside the card when you point at it.
// [name, what it means, colour, the words on a card that call for it].
export const KEYWORDS = [
  ['Block', 'Soaks damage. It is gone at the start of your next turn.', '#7fc4ff', /\bBlock\b/],
  ['Might', 'Every point adds 1 damage to each hit.', '#ff9a5a', /\bMight\b/],
  ['Weakened', 'Its attacks deal 25% less. Lasts that many turns.', '#9ad0ff', /Weakened/],
  ['Exposed', 'It takes 50% more attack damage. Lasts that many turns.', '#ff7ad0', /Exposed/],
  ['Burn', 'Deals its amount at the start of the turn, through Block, then drops by 1. Oil explodes on it, Water scalds it, Frost puts it out.', '#ff9a3a', /\bBurn\b/],
  ['Wet', 'Storm conducts through it: double damage, arcing to the others. Frost freezes it. Fire turns it to steam. Lasts that many turns.', '#4aa8ff', /\bWet\b/],
  ['Oil', 'Fire or Storm sets it off: 4 damage for each Oil, half to the other foes.', '#d9a92c', /\bOil\b/],
  ['Chill', 'Its attacks deal that much less. Water freezes it, Fire melts it. Drops by 1 each turn.', '#9fe8ff', /\bChill\b/],
  ['Frozen', 'Stunned in ice: it loses its next turn and what it meant to do. The next hit on it deals double.', '#e8fbff', /Freeze|Frozen/],
  ['Stun', 'It loses its next turn, and what it meant to do is forgotten. Nobody is stunned twice running; a warden shakes off the next two.', '#ffe08a', /\bStun/],
  ['Poison', 'Deals its amount at the start of every turn, through Block. Poison never fades.', '#9be07a', /Poison/],
  ['Exhaust', 'Once played, it is gone for the rest of the battle.', '#b4bad2', /\bExhaust/],
  ['Stays in hand', 'It is not discarded at the end of your turn.', '#a8c070', /Stays in hand|stay in hand|Keep your hand|keep your/],
  ['Toss', 'Discarded from your hand by a card, not by the turn ending. Some cards do something when tossed.', '#e4ecff', /\b[Tt]oss/],
  ['Fleeting', 'Gone for the battle once played, tossed, or left in hand at the end of the turn.', '#e4ecff', /Fleeting/],
  ['Fallen foe', 'A slain foe leaves its bones on the field. A card that spends one takes the largest.', '#e9e2cc', /fallen foe|foe dies/],
  ['Energy', 'You have 3 each turn. What you do not spend is lost.', '#ffb347', /\bEnergy\b/],
  ['Sentry', 'A device on the field. It fires by itself at the end of each of your turns, a set number of times, then falls apart. Foes cannot touch it. Four can stand at once.', '#ffe08a', /\b[Ss]entr/],
  ['The Wisp', 'Your familiar. Blows that get past your Block land on the Wisp first, until its health runs out. Cards feed it and strike with it.', '#ffd060', /\bWisp\b/],
  ['Forge', "The first Forge puts the Warden's Blade in your hand: 2 Energy, 10 damage, and it stays in hand. Every Forge after that adds its number to the Blade's damage, for the battle.", '#d0d8e8', /\bForge\b/],
];
const ELEMENT_WORD = { fire: 'Sets off Oil, turns Wet to steam, melts Chill and ice.', water: 'Scalds a Burning foe and freezes a Chilled one.', frost: 'Freezes a Wet foe and puts out Burn.', storm: 'Sets off Oil and conducts through Wet.',
  oil: 'Explodes when Fire or Storm touches it.', earth: 'Holds cards in hand, stuns and poisons.', air: 'Swift: cheap blades, tosses and redraws.' };
// Everything worth explaining about a card: [name, text, colour] for its enchantment, its element, the
// card it makes, and each keyword its text uses.
export function cardKeys(v) {
  const out = [], text = cardText(v).replace(/<[^>]+>/g, '');
  if (v.ench) out.push([ENCHANTS[v.ench].name, ENCHANTS[v.ench].text, ENCHANTS[v.ench].color]);
  if (v.x) out.push(['X', 'It spends all the Energy you have, and its effect happens once for each.', '#ffb347']);
  if (v.el) out.push([`${ELEMENTS[v.el].name} card`, ELEMENT_WORD[v.el], ELEMENTS[v.el].color]);
  for (const [, , x] of v.fx.filter(([op]) => op === 'make')) out.push([CARDS[x].name, `Costs ${CARDS[x].cost}. ${cardText(CARDS[x]).replace(/<[^>]+>/g, '')}`, '#e4ecff']);
  for (const [name, what, color, re] of KEYWORDS) if (re.test(text)) out.push([name, what, color]);
  return out;
}

// --- enchantments -------------------------------------------------------------------------------------
// A card in your deck can carry one enchantment, for good. An enchantment is a name and an edit to the
// card: its cost, its element, its effects, or one of the flags the engine and the card text both read.
// `fits(card)` says which cards can carry it; `w` is how often it turns up (6 common, 3 uncommon, 1 rare;
// Eager, which plays a card for nothing at the start of every battle, is rarer still).
const ops = (c) => [...c.fx, ...(c.choose || []).flatMap(([, fx]) => fx)].map(([op]) => op);
const HITS = ['dmg', 'dmgAll', 'dmgRandom', 'chain', 'dmgKill', 'dmgUnaware', 'dmgLow', 'leechAll'];
const hits = (c) => ops(c).some((op) => HITS.includes(op)), blocks = (c) => ops(c).includes('block'), plain = (c) => !c.choose && !c.x && !c.corpse;
const once = (c) => [c.fx, c.up?.fx || []].every((fx) => fx.every(([op, , x]) => !['dmg', 'dmgAll', 'dmgRandom'].includes(op) || (x || 1) === 1)); // never strikes twice with one effect
const costs = (c, n) => !c.x && c.cost >= n && (c.up?.cost ?? c.cost) >= n; // costs at least n, upgraded or not
const N = (name, color, w, text, fits, edit) => ({ name, color, w, text, fits, edit });
// an element laid over an attack: it becomes that element's card (so relics and reactions see it) and leaves its mark
const infuse = (name, el, color, one, all, n, what) => N(name, color, 6, `Becomes ${ELEMENTS_NAME[el]}${one ? `, and applies ${what}` : ': it conducts through Wet and sets off Oil'}.`,
  (c) => c.type === 'attack' && c.el !== el && hits(c) && plain(c), (v) => ({ el, fx: one ? [...v.fx, v.target === 'enemy' ? [one, n] : [all, Math.max(1, n - 1)]] : v.fx }));
// What a card enchanted to spring waits for.
export const WHEN = { kill: 'Whenever a foe dies', react: 'Whenever your cards set off a reaction', exhaust: 'Whenever a card is Exhausted', stun: 'Whenever a foe is stunned or frozen', power: 'Whenever you play a Power', shuffle: 'Whenever your deck is shuffled', hurt: 'After a turn in which a foe hurt you', turn: 'At the start of every turn' };
const trap = (name, color, w, when, also = () => true) => ({ ...N(name, color, w, `${WHEN[when]}, it plays itself for free from wherever it lies: hand, draw pile or discard. Once a turn.`, (c) => plain(c) && !c.unplayable && c.id !== 'encore' && also(c), () => ({ when })), free: true });
const ELEMENTS_NAME = { fire: 'Fire', water: 'Water', frost: 'Frost', oil: 'Oil', storm: 'Storm', earth: 'Earth', air: 'Air' };
export const ENCHANTS = {
  keen: N('Keen', '#ff8a70', 6, 'Deals 3 more damage.', hits, () => ({ addDmg: 3 })),
  stout: N('Stout', '#7fc4ff', 6, 'Gives 3 more Block.', blocks, () => ({ addBlock: 3 })),
  swift: N('Swift', '#e4ecff', 6, 'Draws a card when played.', (c) => plain(c), (v) => ({ fx: [...v.fx, ['draw', 1]] })),
  rooted: N('Rooted', '#a8c070', 6, 'Stays in hand between turns.', (c) => !c.retain, () => ({ retain: true })),
  mounting: N('Mounting', '#ffb040', 6, 'Gains 2 each time it is played this battle.', (c) => (hits(c) || blocks(c)) && !c.ramp && !c.exhaust && plain(c), () => ({ ramp: 2 })),
  piercing: N('Piercing', '#d0d8e8', 6, 'Its damage ignores Block.', (c) => c.type === 'attack' && hits(c), () => ({ pierce: true })),
  gilded: N('Gilded', '#f2c14a', 6, 'The first time each battle, gain 6 gold.', () => true, () => ({ gilt: 6 })),
  deepened: N('Deepened', '#c08aff', 6, 'Its power is 1 stronger.', (c) => c.type === 'power' && c.fx.some(([op, , x]) => op === 'power' && POWERS[x][1].includes('{n}')), (v) => ({ fx: v.fx.map(([op, n, x]) => (op === 'power' ? [op, n + 1, x] : [op, n, x])) })),
  warded: N('Warded', '#7fc4ff', 6, 'Gives 6 Block when played.', (c) => c.type !== 'attack' && !blocks(c) && plain(c), (v) => ({ fx: [...v.fx, ['block', 6]] })),
  banked: N('Banked', '#ffb347', 3, 'Next turn, gain 1 Energy.', (c) => c.type !== 'attack' && plain(c) && !ops(c).includes('delay'), (v) => ({ fx: [...v.fx, ['delay', [['energy', 1]]]] })),
  kindled: infuse('Kindled', 'fire', '#ff8a3a', 'burn', 'burnAll', 2, '2 Burn'),
  drenched: infuse('Drenched', 'water', '#4aa8ff', 'wet', 'wetAll', 2, '2 Wet'),
  rimed: infuse('Rimed', 'frost', '#9fe8ff', 'chill', 'chillAll', 2, '2 Chill'),
  tarred: infuse('Tarred', 'oil', '#d9a92c', 'oil', 'oilAll', 2, '2 Oil'),
  venomed: infuse('Venomed', 'earth', '#9be07a', 'poison', 'poisonAll', 2, '2 Poison'),
  charged: infuse('Charged', 'storm', '#c9a0ff', null, null, 0, ''),
  windborne: N('Windborne', '#e4ecff', 6, 'Becomes Air. When tossed from your hand, it plays itself for free.', (c) => c.el !== 'air' && !c.onDiscard && plain(c) && c.type !== 'power', () => ({ el: 'air', tossPlay: true })),
  light: N('Featherlight', '#7de08a', 3, 'Costs 1 less.', (c) => costs(c, 1), (v) => ({ cost: Math.max(0, v.cost - 1) })),
  brooding: N('Brooding', '#a8c070', 3, 'Stays in hand, and gains 3 each turn it is held.', (c) => !c.retain && !c.grow && (hits(c) || blocks(c)) && plain(c), () => ({ retain: true, grow: 3 })),
  dawnlit: N('Dawnlit', '#ffe08a', 3, 'Starts every battle in your opening hand.', (c) => c.type !== 'status', () => ({ innate: true })),
  cleaving: N('Cleaving', '#ff8a70', 3, 'Half its damage also hits every other foe.', (c) => c.target === 'enemy' && ops(c).includes('dmg') && plain(c), () => ({ cleave: true })),
  ambushing: N('Ambushing', '#b8a0e8', 3, 'Deals double on the first turn of a battle.', (c) => c.type === 'attack' && hits(c), () => ({ opener: true })),
  leeching: N('Leeching', '#ff5a8a', 3, 'The first time each battle, heal 4 HP.', () => true, () => ({ feed: 4 })),
  lasting: N('Lasting', '#7fe8ff', 3, 'No longer Exhausts.', (c) => !!c.exhaust && c.id !== 'knife' && !ops(c).includes('heal') && !ops(c).includes('recall'), () => ({ exhaust: false })),
  volatile: N('Volatile', '#ff5a4a', 3, 'Costs 0, and Exhausts.', (c) => costs(c, 1) && !c.exhaust && c.type !== 'power', () => ({ cost: 0, exhaust: true })),
  fickle: N('Fickle', '#c08aff', 3, 'Costs 0, 1 or 2, rolled anew each time it is drawn.', (c) => costs(c, 2) && !c.cheaper, () => ({ fickle: true })),
  sooty: N('Sooty', '#8a8a98', 3, 'Deals double damage, and leaves Soot in your discard pile.', (c) => c.type === 'attack' && hits(c), () => ({ sooty: true })),
  splintered: N('Splintered', '#d0d8e8', 3, 'Strikes twice as often for half the damage: every hit counts for powers that answer hits.', (c) => !c.choose && !c.x && c.fx.some(([op, n]) => op === 'dmg' && n >= 4), (v) => ({ fx: v.fx.map(([op, n, x]) => (op === 'dmg' ? [op, Math.ceil(n / 2), (x || 1) * 2] : [op, n, x])) })),
  // percentages, for the heavy cards: they do nothing for a card that costs less than 2
  mighty: N('Mighty', '#ff9a5a', 3, 'Deals 50% more damage.', (c) => c.type === 'attack' && hits(c) && costs(c, 2) && once(c) && plain(c), () => ({ pct: 50 })),
  colossal: N('Colossal', '#ff5a4a', 1, 'Deals triple damage, and costs 1 more.', (c) => c.type === 'attack' && hits(c) && costs(c, 2) && once(c) && plain(c), (v) => ({ pct: 200, cost: v.cost + 1 })),
  // traps: the card lies in your deck and springs, for free, when something happens
  reaping: trap('Reaping', '#ff5a4a', 1, 'kill'), sparked: trap('Sparked', '#ffb040', 1, 'react'), ashen: trap('Ashen', '#b4bad2', 1, 'exhaust'), gallant: trap('Gallant', '#ffe08a', 1, 'stun'),
  heralded: trap('Heralded', '#c08aff', 1, 'power', (c) => c.type !== 'power'), surfacing: trap('Surfacing', '#7fd0ff', 1, 'shuffle'), vengeful: trap('Vengeful', '#ff7ad0', 1, 'hurt'), restless: trap('Restless', '#ffe08a', 0.3, 'turn'),
  eager: N('Eager', '#ffe08a', 0.3, 'Plays itself, for free, when a battle begins.', (c) => plain(c) && !c.unplayable && c.id !== 'encore', () => ({ auto: true })),
  twinned: N('Twinned', '#7fd0ff', 1, 'The first time each battle, it takes effect twice.', (c) => c.type !== 'power' && plain(c), () => ({ twin: true })),
  mirrored: N('Mirrored', '#dff4ff', 1, 'Each play leaves a plain copy in your discard pile, for this battle.', (c) => c.type !== 'power' && !c.exhaust && plain(c), () => ({ mirror: true })),
};
// Which enchantments a card could take: none if it already has one, or is not a real card.
export const enchantsFor = (card) => (card.ench || !RARITY_WEIGHT[CARDS[card.id].rarity] && CARDS[card.id].rarity !== 'starter' ? [] : Object.keys(ENCHANTS).filter((k) => ENCHANTS[k].fits(CARDS[card.id])));
// Offer `n` different enchantments for a card, the common ones more often.
export function rollEnchants(rng, card, n = 3) {
  const pool = enchantsFor(card), out = [];
  while (out.length < n && pool.length) {
    // a card that costs 2 or more is the one you most want played for nothing: the enchantments that do that turn up three times as often on it
    const w = (k) => ENCHANTS[k].w * ((ENCHANTS[k].free || k === 'eager') && CARDS[card.id].cost >= 2 ? 3 : 1);
    let r = rng.next() * pool.reduce((s, k) => s + w(k), 0), i = 0;
    while (i < pool.length - 1 && (r -= w(pool[i])) > 0) i++;
    out.push(...pool.splice(i, 1));
  }
  return out;
}

const plural = (n, w) => (n === 1 ? w : w + 's');
const PLAY_ALL_TEXT = { basics: 'every Slash and Ward', powers: 'every Power', storm: 'every Storm and Water Attack', fire: 'every Fire card', knives: 'every Throwing Knife' };
// Card rules text. `calc` lets the battle screen show live numbers (Strength, Weak, Vulnerable).
export function cardText(card, calc) {
  const d = (n) => (calc ? calc.dmg(n, card) : Math.floor((n + (card.addDmg || 0)) * (1 + (card.pct || 0) / 100))), b = (n) => (calc ? calc.block(n, card) : n + (card.addBlock || 0));
  const m = (kind, n) => { const now = calc ? n + calc.mod(kind, card) : n; return now > n ? `<b class="up">${now}</b>` : `<b>${now}</b>`; };
  const hi = (base, now) => (now > base ? `<b class="up">${now}</b>` : now < base ? `<b class="down">${now}</b>` : `<b>${now}</b>`);
  const out = card.corpse ? ['Spend a fallen foe.'] : [];
  if (card.x) out.push(card.xOnce ? 'Spend all your Energy.' : 'Spend all your Energy. For each:');
  if (card.choose) out.push('Choose one: ' + card.choose.map(([label, fx]) => `<b>${label}</b>: ${cardText({ ...card, fx, choose: null, exhaust: false, ramp: 0 }, calc)}`).join(' '));
  for (const [op, n, x] of card.fx) {
    if (op === 'dmg') out.push(`Deal ${hi(n, d(n))} damage${x > 1 ? ` ${x} times` : ''}.`);
    else if (op === 'dmgAll') out.push(`Deal ${hi(n, d(n))} damage to ALL foes${x > 1 ? ` ${x} times` : ''}.`);
    else if (op === 'dmgBlock') out.push('Deal damage equal to your Block.');
    else if (op === 'dmgPerBurn') out.push(`Deal ${n}x the target's Burn as damage.`);
    else if (op === 'leechAll') out.push(`Deal ${hi(n, d(n))} damage to ALL foes. Heal what gets through.`);
    else if (op === 'selfDmg') out.push(`Lose ${n} HP.`);
    else if (op === 'block') out.push(`Gain ${hi(n, b(n))} Block.`);
    else if (op === 'burn') out.push(`Apply ${m('burn', n)} Burn.`);
    else if (op === 'burnAll') out.push(`Apply ${m('burn', n)} Burn to ALL foes.`);
    else if (op === 'wet') out.push(`Apply ${m('wet', n)} Wet.`);
    else if (op === 'wetAll') out.push(`Apply ${m('wet', n)} Wet to ALL foes.`);
    else if (op === 'oil') out.push(`Apply ${m('oil', n)} Oil.`);
    else if (op === 'oilAll') out.push(`Apply ${m('oil', n)} Oil to ALL foes.`);
    else if (op === 'chill') out.push(`Apply ${m('chill', n)} Chill.`);
    else if (op === 'chillAll') out.push(`Apply ${m('chill', n)} Chill to ALL foes.`);
    else if (op === 'freeze') out.push('Freeze the target.');
    else if (op === 'stun') out.push('Stun the target.');
    else if (op === 'stunAll') out.push('Stun ALL foes.');
    else if (op === 'poison') out.push(`Apply <b>${n}</b> Poison.`);
    else if (op === 'poisonAll') out.push(`Apply <b>${n}</b> Poison to ALL foes.`);
    else if (op === 'dmgRandom') out.push(`Deal ${hi(n, d(n))} damage to a random foe${x > 1 ? ` ${x} times` : ''}.`);
    else if (op === 'chain') out.push(`Deal ${hi(n, d(n))} damage. It leaps to every other foe, losing <b>${x}</b> each leap.`);
    else if (op === 'dmgX') out.push(`Deal <b>${n}</b> damage for each Energy spent, in one blow.`);
    else if (op === 'dmgGiant') out.push(`Deal ${hi(n, d(n))} damage. Double against a foe with more health than you.`);
    else if (op === 'dmgUnaware') out.push(`Deal ${hi(n, d(n))} damage. Double if the foe is not about to attack.`);
    else if (op === 'dmgLow') out.push(`Deal ${hi(n, d(n))} damage. Triple if the foe is at half health or less.`);
    else if (op === 'dmgPerPlayed') out.push(`Deal <b>${n}</b> damage for each other card you played this turn.`);
    else if (op === 'dmgAllBlock') out.push('Deal damage equal to your Block to ALL foes.');
    else if (op === 'dmgAllFallen') out.push(`ALL foes take <b>${n}%</b> of its max health.`);
    else if (op === 'dmgPer') out.push(`Deal <b>${n}</b> damage for each card in your ${{ exhaust: 'Exhaust', discard: 'discard', draw: 'draw' }[x]} pile.`);
    else if (op === 'dmgKill') out.push(`Deal ${hi(n, d(n))} damage. If it kills: ${cardText({ ...card, fx: x, choose: null, exhaust: false, ramp: 0, cheaper: false }, calc)}`);
    else if (op === 'bounty') out.push(`Gain <b>${n}</b> gold.`);
    else if (op === 'dmgIntent') out.push('Deal damage equal to what the foe is about to deal you.');
    else if (op === 'recall') out.push('Return the last card in your discard pile to your hand.');
    else if (op === 'playTop') out.push('Draw a card and play it for free.');
    else if (op === 'sentry') out.push(`Set a ${SENTRIES[x][0]}. For <b>${SENTRIES[x][1]}</b> turns it ${SENTRIES[x][4]}.`);
    else if (op === 'summon') out.push(`The Wisp gains <b>${n}</b> health.`);
    else if (op === 'dmgWisp') out.push("Deal damage equal to the Wisp's health.");
    else if (op === 'dmgWispAll') out.push(`ALL foes take <b>${n}%</b> of the Wisp's health.`);
    else if (op === 'forge') out.push(`Forge <b>${n}</b>.`);
    else if (op === 'brew') out.push(`Brew ${n > 1 ? `<b>${n}</b> random potions` : 'a random potion'}, if your belt has room.`);
    else if (op === 'relic') out.push('After this battle, if you win it, gain a random relic.');
    else if (op === 'playAll') out.push(`Play ${PLAY_ALL_TEXT[n]} in your ${x === 'draw' ? 'draw pile' : x === 'discard' ? 'discard pile' : 'hand'}, for free.`);
    else if (op === 'blockMissing') out.push(`Gain Block equal to <b>${n}%</b> of your missing health.`);
    else if (op === 'doubleMarks') out.push("Double the target's Burn, Wet, Oil, Chill and Poison.");
    else if (op === 'make') out.push(`Add <b>${n}</b> ${n > 1 ? CARDS[x].plural : CARDS[x].name} to your hand.`);
    else if (op === 'dmgAllPerHand') out.push(`Deal <b>${n}</b> damage to ALL foes for each other card in your hand.`);
    else if (op === 'shave') out.push(`ALL foes lose <b>${n}%</b> of their health (at most 30 each).`);
    else if (op === 'keepHand') out.push('Keep your hand this turn.');
    else if (op === 'discount') out.push(n > 1 ? `Your next <b>${n}</b> cards cost 1 less.` : 'Your next card costs 1 less.');
    else if (op === 'discard') out.push(`Toss <b>${n}</b> card at random.`);
    else if (op === 'cycle') out.push(`Toss your hand. Draw that many${n ? ' plus ' + n : ''}.`);
    else if (op === 'empowerHand') out.push(`Attacks in your hand deal <b>${n}</b> more for the rest of the battle.`);
    else if (op === 'delay') out.push('Next turn: ' + cardText({ ...card, fx: n, choose: null, exhaust: false, retain: false, grow: 0, ramp: 0, onDiscard: null }, calc));
    else if (op === 'doubleBurn') out.push("Double the target's Burn.");
    else if (op === 'vuln') out.push(`Apply <b>${n}</b> Exposed.`);
    else if (op === 'weak') out.push(`Apply <b>${n}</b> Weakened.`);
    else if (op === 'weakAll') out.push(`Apply <b>${n}</b> Weakened to ALL foes.`);
    else if (op === 'str') out.push(`Gain <b>${n}</b> Might.`);
    else if (op === 'draw') out.push(`Draw <b>${n}</b> ${plural(n, 'card')}.`);
    else if (op === 'energy') out.push(`Gain <b>${n}</b> Energy.`);
    else if (op === 'heal') out.push(`Heal <b>${n}</b> HP.`);
    else if (op === 'power') out.push(POWERS[x][1].replace('{n}', `<b>${n}</b>`));
  }
  if (card.onDiscard) out.push('When tossed: ' + cardText({ ...card, fx: card.onDiscard, exhaust: false, ethereal: false, fleeting: false, retain: false, grow: 0, onDiscard: null }, calc));
  if (card.sooty) out.push('Deals double. Leaves Soot in your discard pile.');
  if (card.opener) out.push('Deals double on the first turn.');
  if (card.cleave) out.push('Half its damage also hits every other foe.');
  if (card.pierce) out.push('Ignores Block.');
  if (card.twin) out.push('The first time each battle, it takes effect twice.');
  if (card.gilt) out.push(`The first time each battle, gain <b>${card.gilt}</b> gold.`);
  if (card.feed) out.push(`The first time each battle, heal <b>${card.feed}</b> HP.`);
  if (card.mirror) out.push('Leaves a copy in your discard pile.');
  if (card.tossPlay) out.push('When tossed: it plays itself.');
  if (card.fickle) out.push('Costs 0 to 2, rolled each time it is drawn.');
  if (card.when) out.push(`${WHEN[card.when]}, it plays itself for free from wherever it lies. Once a turn.`);
  if (card.innate) out.push('Starts in your opening hand.');
  if (card.auto) out.push('Plays itself when the battle begins.');
  if (card.ramp) out.push(`Gains <b>${card.ramp}</b> each time it is played this battle.`);
  if (card.cheaper) out.push('Costs 1 less for each card you played this turn.');
  if (card.retain) out.push('Stays in hand.');
  if (card.grow) out.push(`${card.type === 'attack' ? 'Deals' : 'Gives'} <b>${card.grow}</b> more each turn it is held.`);
  if (card.consume) out.push('Then this card is gone from your deck for good.');
  if (card.unplayable) out.push('Unplayable.');
  if (card.fleeting) out.push('Fleeting: gone once played, tossed or left in hand.');
  else { if (card.ethereal) out.push('Fades at end of turn.'); if (card.exhaust) out.push('Exhaust.'); }
  return out.join(' ');
}

// Foes. `moves` are intents; `pattern` cycles through them (a random phase is picked at spawn).
// Move fields: atk, times, block, str, weak, vuln, heal, daze (junk cards into your discard pile).
const F = (key, name, hp, model, tier, moves, pattern, extra = {}) => ({ key, name, hp, model, tier, moves, pattern, ...extra });
export const FOES = Object.fromEntries([
  F('slime', 'Gloom Slime', [17, 22], 'slime', 1, [{ n: 'Slap', atk: 5 }, { n: 'Ooze', atk: 3, weak: 1 }, { n: 'Harden', block: 6 }], [0, 1, 0, 2], { weak: 'storm' }),
  F('rattler', 'Bone Rattler', [22, 27], 'skeleton', 1, [{ n: 'Hack', atk: 7 }, { n: 'Rattle', atk: 3, times: 2 }, { n: 'Shield Up', block: 5, atk: 4 }], [0, 1, 2]),
  F('bat', 'Dusk Bat', [12, 15], 'bat', 1, [{ n: 'Nip', atk: 3, times: 2 }, { n: 'Screech', weak: 2 }, { n: 'Dive', atk: 7 }], [0, 2, 1], { weak: 'storm' }),
  F('wolf', 'Mire Wolf', [22, 26], 'wolf', 1, [{ n: 'Bite', atk: 7 }, { n: 'Howl', str: 2 }, { n: 'Maul', atk: 5, times: 2 }], [1, 0, 2, 0]),
  F('spore', 'Sporeling', [19, 23], 'shroom', 1, [{ n: 'Spores', daze: 1, atk: 3 }, { n: 'Bonk', atk: 6 }, { n: 'Rot', vuln: 2 }], [1, 0, 2], { weak: 'fire' }),
  F('knight', 'Rust Knight', [48, 54], 'knight', 2, [{ n: 'Bulwark', block: 10 }, { n: 'Cleave', atk: 12 }, { n: 'Sunder', atk: 7, vuln: 2 }], [1, 0, 2], { weak: 'storm' }),
  F('spider', 'Cave Spider', [36, 40], 'spider', 2, [{ n: 'Fangs', atk: 5, times: 2 }, { n: 'Web', weak: 2, atk: 4 }, { n: 'Pounce', atk: 11 }], [0, 1, 2], { weak: 'fire' }),
  F('cultist', 'Gloom Acolyte', [36, 40], 'cultist', 2, [{ n: 'Dark Rite', str: 3 }, { n: 'Dagger', atk: 6 }, { n: 'Dagger', atk: 6 }], [0, 1, 2], { fixedStart: true }),
  F('wraith', 'Wraith', [32, 36], 'wraith', 2, [{ n: 'Chill Touch', atk: 8, chill: 1, el: 'frost' }, { n: 'Drain', atk: 6, heal: 6 }, { n: 'Wail', weak: 1, vuln: 1 }], [2, 0, 1], { weak: 'fire', resist: 'frost' }),
  F('golem', 'Stone Golem', [60, 66], 'golem', 2, [{ n: 'Brace', block: 12 }, { n: 'Wind Up', block: 6, str: 1 }, { n: 'Crush', atk: 17 }], [0, 1, 2], { weak: 'water', resist: 'storm' }),
  F('troll', 'Bog Troll', [74, 80], 'troll', 3, [{ n: 'Club', atk: 14 }, { n: 'Regrow', heal: 8, block: 8 }, { n: 'Rampage', atk: 8, times: 2 }], [0, 2, 1], { weak: 'fire' }),
  F('drakeling', 'Ember Drakeling', [62, 68], 'drake', 3, [{ n: 'Claws', atk: 6, times: 3 }, { n: 'Smoke', daze: 2, weak: 1 }, { n: 'Firebreath', atk: 16, burn: 2, el: 'fire' }], [1, 0, 2], { weak: 'frost', resist: 'fire' }),
  F('mage', 'Dread Mage', [54, 60], 'mage', 3, [{ n: 'Hex', vuln: 2, weak: 1 }, { n: 'Bolt', atk: 13 }, { n: 'Dark Pact', strAll: 2, block: 8 }], [0, 1, 1, 2], { weak: 'storm' }),
  F('spiderling', 'Spiderling', [11, 14], 'spider', 1, [{ n: 'Nip', atk: 4 }, { n: 'Web', weak: 1 }], [0, 0, 1], { weak: 'fire' }),
  // the mire, the barrows, the cinder marches, the rimewaste, the thunder steps and the hollow have foes of their own
  F('tarslime', 'Tar Slime', [34, 38], 'tarslime', 2, [{ n: 'Tar Spit', atk: 6, daze: 1 }, { n: 'Engulf', atk: 10 }, { n: 'Thicken', block: 9 }], [0, 1, 2], { weak: 'fire' }),
  F('boghag', 'Bog Hag', [38, 42], 'boghag', 2, [{ n: 'Hex', vuln: 2 }, { n: 'Bog Bolt', atk: 9 }, { n: 'Leech Brew', atk: 5, heal: 7 }], [0, 1, 2, 1], { weak: 'storm' }),
  F('graveknight', 'Grave Knight', [50, 56], 'graveknight', 2, [{ n: 'Grave Chill', atk: 8, chill: 1, el: 'frost' }, { n: 'Bone Wall', block: 12 }, { n: 'Reap', atk: 13 }], [1, 0, 2], { weak: 'fire' }),
  F('cinderimp', 'Cinder Imp', [22, 26], 'cinderimp', 2, [{ n: 'Fire Spit', atk: 5, burn: 2, el: 'fire' }, { n: 'Dive', atk: 9 }, { n: 'Cackle', strAll: 1 }], [0, 1, 0, 2], { weak: 'frost', resist: 'fire' }),
  F('magmagolem', 'Magma Golem', [68, 74], 'magmagolem', 3, [{ n: 'Harden', block: 14 }, { n: 'Molten Fist', atk: 14, burn: 2, el: 'fire' }, { n: 'Erupt', atk: 6, times: 3, el: 'fire' }], [0, 1, 2], { weak: 'water', resist: 'fire' }),
  F('frosthound', 'Frost Hound', [28, 32], 'frosthound', 2, [{ n: 'Frostbite', atk: 7, chill: 1, el: 'frost' }, { n: 'Howl', str: 2 }, { n: 'Maul', atk: 6, times: 2 }], [1, 0, 2, 0], { weak: 'fire', resist: 'frost' }),
  F('rimeknight', 'Rime Knight', [60, 66], 'rimeknight', 3, [{ n: 'Ice Bulwark', block: 14 }, { n: 'Glacial Cleave', atk: 14, chill: 1, el: 'frost' }, { n: 'Shatter', atk: 9, vuln: 2 }], [1, 0, 2], { weak: 'fire', resist: 'frost' }),
  F('stormcrow', 'Storm Crow', [20, 24], 'stormcrow', 2, [{ n: 'Shock', atk: 4, times: 2, el: 'storm' }, { n: 'Screech', weak: 2 }, { n: 'Dive', atk: 9 }], [0, 2, 1], { weak: 'frost', resist: 'storm' }),
  F('thundergolem', 'Thunder Golem', [66, 72], 'thundergolem', 3, [{ n: 'Gather Charge', block: 10, str: 2 }, { n: 'Thunder Fist', atk: 17, el: 'storm' }, { n: 'Static', atk: 6, vuln: 1, el: 'storm' }], [0, 1, 2], { weak: 'water', resist: 'storm' }),
  F('gloomknight', 'Gloom Knight', [68, 74], 'gloomknight', 3, [{ n: 'Gloom Ward', block: 14, str: 1 }, { n: 'Dark Cleave', atk: 16 }, { n: 'Sunder', atk: 9, vuln: 2 }], [1, 0, 2], { weak: 'storm' }),
  F('shade', 'Shade', [42, 46], 'shade', 3, [{ n: 'Drain', atk: 9, heal: 9 }, { n: 'Dread', weak: 2, vuln: 1 }, { n: 'Soul Rend', atk: 14 }], [1, 0, 2], { weak: 'fire' }),
  // sigil wardens
  F('rimewyrm', 'The Rime Wyrm', [184, 184], 'rimewyrm', 4, [{ n: 'Inhale', block: 12, str: 2 }, { n: 'Frost Breath', atk: 23, chill: 2, el: 'frost' }, { n: 'Tail Lash', atk: 7, times: 3 }, { n: 'Hail', daze: 2, atk: 5, times: 2, el: 'frost' }], [0, 1, 2, 3], { fixedStart: true, elite: true, weak: 'fire', resist: 'frost' }),
  F('tempest', 'The Tempest Seer', [142, 142], 'tempest', 4, [{ n: 'Gather Storm', str: 2, block: 12 }, { n: 'Chain Bolt', atk: 6, times: 4, el: 'storm' }, { n: 'Static Veil', block: 14, weak: 2 }, { n: 'Thunderclap', atk: 20, vuln: 1, el: 'storm' }], [0, 1, 2, 3], { fixedStart: true, elite: true, weak: 'frost', resist: 'storm', size: 2.1 }),
  F('colossus', 'The Bone Colossus', [140, 140], 'colossus', 4, [{ n: 'Grave Call', str: 2, block: 14 }, { n: 'Bone Rain', atk: 4, times: 4 }, { n: 'Crush', atk: 19 }, { n: 'Dread', vuln: 2, daze: 1 }], [0, 1, 3, 2], { fixedStart: true, elite: true, weak: 'frost' }),
  F('broodmother', 'Mother of Webs', [160, 160], 'broodmother', 4, [{ n: 'Cocoon', weak: 2, daze: 2 }, { n: 'Frenzy', atk: 5, times: 5 }, { n: 'Venom', atk: 20, vuln: 2 }, { n: 'Molt', block: 14, str: 2 }], [0, 1, 2, 3], { fixedStart: true, elite: true, weak: 'fire' }),
  F('ashdrake', 'The Ashen Drake', [174, 174], 'ashdrake', 4, [{ n: 'Inhale', block: 12, str: 2 }, { n: 'Inferno', atk: 22, burn: 4, el: 'fire' }, { n: 'Tail Lash', atk: 7, times: 3 }, { n: 'Cinders', daze: 2, atk: 5, times: 2 }], [0, 1, 2, 3], { fixedStart: true, elite: true, weak: 'water', resist: 'fire' }),
  // the end
  F('king', 'The Gloom King', [330, 330], 'king', 5, [
    { n: 'Decree', str: 1, block: 16 }, { n: 'Royal Cleave', atk: 18 }, { n: 'Thousand Cuts', atk: 5, times: 4 },
    { n: 'Snuff the Light', daze: 2, vuln: 2 }, { n: 'Eclipse', atk: 26 }], [0, 1, 2, 3, 1, 4], { fixedStart: true, boss: true, enrage: { at: 0.5, str: 3 } }),
].map((f) => [f.key, f]));

// Rival heroes: heralds of the Gloom who ride the map as you do. In battle a herald draws its moves
// like cards from a shuffled deck, carries relics it has gathered, and grows by level.
export const HERALDS = {
  ash: { name: 'Ash Herald', look: 'ash', weak: 'water', resist: 'fire', hp: 54, moves: [
    { n: 'Cinder Lash', atk: 7, burn: 2, el: 'fire' }, { n: 'Smoke Veil', block: 10, weak: 1 }, { n: 'Stoke', str: 2, block: 4 }, { n: 'Pyre', atk: 13, el: 'fire' }, { n: 'Ember Rain', atk: 3, times: 3, el: 'fire' }] },
  gale: { name: 'Storm Herald', look: 'gale', weak: 'frost', resist: 'storm', hp: 48, moves: [
    { n: 'Jolt', atk: 8, el: 'storm' }, { n: 'Static Veil', block: 8, vuln: 1 }, { n: 'Gather Charge', str: 2, block: 5 }, { n: 'Thunderclap', atk: 15, el: 'storm' }, { n: 'Forked Bolt', atk: 5, times: 2, el: 'storm' }] },
  hoar: { name: 'Frost Herald', look: 'hoar', weak: 'fire', resist: 'frost', hp: 60, moves: [
    { n: 'Rime Edge', atk: 7, chill: 1, el: 'frost' }, { n: 'Ice Wall', block: 13 }, { n: 'Deep Cold', chill: 2, weak: 1 }, { n: 'Glacier', atk: 14, el: 'frost' }, { n: 'Hail', atk: 4, times: 3, el: 'frost' }] },
};
export const HERALD_RELICS = ['whetstone', 'tinshield', 'heartstone'];
// The foe a herald is in battle, from what it is on the map: { cls, level, relics }.
export function heraldDef(r) {
  const h = HERALDS[r.cls], hp = h.hp + 18 * r.level;
  return { key: 'herald', herald: true, elite: true, shuffle: true, tier: 3, name: `${h.name} (level ${r.level})`, model: 'hero', look: h.look, hp: [hp, hp], might: Math.floor(r.level / 2),
    moves: h.moves, pattern: h.moves.map((_, i) => i), weak: h.weak, resist: h.resist, relics: r.relics };
}

// Levels. Each level lets the hero raise one of these.
// Primary stats: one rises by itself at every level, weighted by the hero (HEROES[cls].growth).
export const BOONS = {
  atk: ['Attack', 'Your Attack cards deal 1 more damage per point.', 'sword'],
  def: ['Defense', 'Whenever a card gives you Block, gain 1 more per point.', 'shield'],
  lore: ['Lore', 'Every Burn, Wet, Oil and Chill you apply is 1 larger per point.', 'star'],
};
// Secondary skills: at every level you choose one of two to learn or deepen, up to Expert.
export const SKILLS = {
  vigor: ['Vigor', '+6 max health per rank.', 'heart'],
  logistics: ['Logistics', '+2 movement a day per rank.', 'boot'],
  scouting: ['Scouting', 'See 1 tile farther per rank.', 'eye'],
  estates: ['Estates', '+6 gold each dawn per rank.', 'coin'],
  mending: ['Mending', 'Heal 2 more after every victory per rank.', 'up'],
  tactics: ['Tactics', 'Draw 1 more card on your first turn per rank.', 'deck'],
  armorer: ['Armorer', 'Start each battle with 3 Block per rank.', 'shield'],
  fortune: ['Fortune', 'Find 10% more gold per rank.', 'gem'],
};
export const RANKS = ['', 'Basic', 'Advanced', 'Expert'];
export const xpToNext = (level) => 40 + 20 * level;

// What can be raised at the Keep, and what each building does once it stands.
export const BUILDINGS = {
  forge: { name: 'Forge', cost: 110, text: 'Temper a card here for 45 gold, as often as you can pay.' },
  library: { name: 'Library', cost: 140, text: 'Each week, study one of three cards and keep it.' },
  stables: { name: 'Stables', cost: 100, text: 'Move 4 farther each day.' },
  exchange: { name: 'Exchange', cost: 90, text: 'Trade a card for one of three of the same rarity, 25 gold a time.' },
  apothecary: { name: 'Apothecary', cost: 110, text: 'Three potions for sale, new ones every week.' },
  scriptorium: { name: 'Scriptorium', cost: 150, text: 'Enchant a card you choose with one of three enchantments, 70 gold a time.' },
};

// Houses: small places with a choice inside. Each option is [label, effects, needs].
// Effects are run by World.applyFx; the ones ending in "Pick" ask which card.
export const EVENTS = [
  { id: 'tinker', title: "The Tinker's Hut", text: 'Gears and half-mended blades cover every surface. The tinker squints at your pack.',
    options: [['Pay 40 gold: upgrade two cards at random', [['gold', -40], ['upRandom', 2]], { gold: 40 }], ['Hold the bellows (lose 6 HP): upgrade a card you choose', [['hp', -6], ['upPick', 1]]]] },
  { id: 'gambler', title: 'The Dice House', text: 'One table, one candle, one grinning stranger. "Even odds, warden. Double or dust."',
    options: [['Wager 50 gold (half the time you win 110)', [['gamble', 50, 110]], { gold: 50 }], ['Wager your blood: lose 8 HP, or gain 12 max HP', [['gambleHp', 8, 12]]]] },
  { id: 'brew', title: "The Herbwife's Cottage", text: 'A pot simmers, black and sweet-smelling. "It mends the body. The mind, less so."',
    options: [['Drink deep: +9 max HP, and Soot settles in your deck', [['maxHp', 9], ['addCard', 'soot']]], ['Sip: heal 15 HP', [['hp', 15]]]] },
  { id: 'shrine', title: 'The Roadside Chapel', text: 'A small chapel, its offering bowl still full. The lantern above the door is cold.',
    options: [['Light the lantern and pray: heal 22 HP', [['hp', 22]]], ['Take the offerings: 80 gold, lose 9 HP to the curse', [['gold', 80], ['hp', -9]]]] },
  { id: 'veteran', title: 'The Old Sergeant', text: 'A grey soldier sits sharpening a notched sword. "Show me what the Keep teaches these days."',
    options: [['Spar with her: lose 10 HP, gain 30 experience', [['hp', -10], ['xp', 30]]], ['Share your rations (30 gold): she parts with a rare card', [['gold', -30], ['addRarity', 'rare']], { gold: 30 }]] },
  { id: 'scholar', title: "The Hermit's Study", text: 'Scrolls to the rafters. "Bring me something dull and I will show you what it could have been."',
    options: [['Hand over a card: it becomes one of a higher rarity', [['transformPick', 1]]], ['Copy a card from your deck (25 gold for ink)', [['gold', -25], ['dupPick', 1]], { gold: 25 }]] },
  { id: 'smuggler', title: "The Smuggler's Cellar", text: 'Crates stamped with the Gloom King\'s seal. The smuggler shrugs. "Fell off a wagon."',
    options: [['Buy an unmarked crate (75 gold): a relic', [['gold', -75], ['relic', 1]], { gold: 75 }], ['Rob him: 70 gold, but word reaches the heralds and each gains a level', [['gold', 70], ['rivalLevel', 1]]]] },
  { id: 'bed', title: 'The Empty Inn', text: 'No innkeeper, no guests, one made bed and a fire laid ready.',
    options: [['Sleep: heal half your health, and today is over', [['healHalf', 1], ['endMove', 1]]], ['Search the rooms: 35 gold', [['gold', 35]]]] },
  { id: 'well', title: 'The Still Well', text: 'The water is black and perfectly calm. Something at the bottom gives off a pale light.',
    options: [['Drop a card in (lose 5 HP to the cold): it is gone for good', [['hp', -5], ['removePick', 1]]], ['Reach for the light: lose 7 HP, gain 1 Lore', [['hp', -7], ['boon', 'lore']]]] },
  { id: 'reliquary', title: 'The Reliquary Keeper', text: 'An old woman polishes empty shelves. "Leave me something worth keeping and I will teach you what I know."',
    options: [['Hone yourself on her stories: lose 6 max HP, gain a level', [['maxHp', -6], ['xp', 'level']]], ['Buy her last trinket (90 gold): a relic', [['gold', -90], ['relic', 1]], { gold: 90 }], ['Sit a while: heal 10 HP', [['hp', 10]]]] },
  { id: 'oilman', title: "The Lamp Oiler's Shed", text: 'Barrels stacked to the roof. "Wardens get it at cost. Mind the candle."',
    options: [['Buy a flask (20 gold): add Oil Flask to your deck', [['gold', -20], ['addCard', 'oil']], { gold: 20 }], ['Help him roll barrels: lose the rest of today, gain 40 gold', [['endMove', 1], ['gold', 40]]]] },
  { id: 'scrivener', title: "The Scrivener's Cell", text: 'Ink that moves on the page. "Every card is a sentence, warden. I can add a word to one of yours."',
    options: [['Pay 45 gold: enchant a card you choose', [['gold', -45], ['enchantPick', 1]], { gold: 45 }], ['Let her choose: a random card is enchanted', [['enchantRandom', 1]]]] },
  { id: 'lightningtree', title: 'The Split Oak', text: 'Lightning opened this oak years ago and it has not stopped humming. Your pack hums back.',
    options: [['Hold your deck to the wood: two random cards are enchanted, and you lose 8 HP', [['hp', -8], ['enchantRandom', 2]]], ['Cut a splinter: gain 1 Lore', [['boon', 'lore']]]] },
  { id: 'hexwright', title: "The Hexwright's Tent", text: 'Charms on strings, most of them looking back at you. "A blessing and a curse are the same stitch."',
    options: [['Buy a blessing (60 gold): enchant a card you choose', [['gold', -60], ['enchantPick', 1]], { gold: 60 }], ['Take the free one: a random card is enchanted, and Soot settles in your deck', [['enchantRandom', 1], ['addCard', 'soot']]]] },
  { id: 'cartographer', title: "The Mapmaker's Loft", text: 'Charts pinned over every wall, most of them wrong. "The roads move. I only draw where they were."',
    options: [['Buy her newest chart (35 gold): the land around is revealed', [['gold', -35], ['reveal', 14]], { gold: 35 }], ['Trade stories: gain 20 experience', [['xp', 20]]]] },
  { id: 'duelist', title: 'The Fencing Yard', text: 'A masked duelist salutes with two blades. "First blood. If you bleed, you pay. If I bleed, I teach."',
    options: [['Duel: half the time gain 1 Attack, otherwise lose 12 HP', [['gambleBoon', 'atk', 12]]], ['Watch from the rail: add Quick Jab to your deck', [['addCard', 'jab']]]] },
  { id: 'mason', title: "The Wallwright's Yard", text: 'Half a rampart stands in a field, built for nobody. The mason does not look up.',
    options: [['Carry stone for a day: gain 1 Defense, and today is over', [['boon', 'def'], ['endMove', 1]]], ['Buy a pattern (30 gold): add Rampart to your deck', [['gold', -30], ['addCard', 'rampart']], { gold: 30 }]] },
  { id: 'bonepicker', title: "The Bonepicker's Cart", text: 'A cart heaped with what the battlefields left. "Everything gets used, warden. Everything."',
    options: [['Buy a charm of knucklebones (25 gold): add Bone Burst to your deck', [['gold', -25], ['addCard', 'boneburst']], { gold: 25 }], ['Sell him your scars: lose 5 max HP, gain 60 gold', [['maxHp', -5], ['gold', 60]]]] },
  { id: 'stormglass', title: 'The Weather Tower', text: 'Copper rods crown a leaning tower. Every hair on your arms stands up.',
    options: [['Stand under the rods: lose 9 HP, gain 1 Lore', [['hp', -9], ['boon', 'lore']]], ['Take a charged jar: add Jolt to your deck', [['addCard', 'jolt']]], ['Leave quickly: gain 15 experience for the wisdom', [['xp', 15]]]] },
  { id: 'twins', title: 'The Mirror Sisters', text: 'Two women finish each other\'s sentences. "One card." "Twice." "Or two." "Once."',
    options: [['Copy a card from your deck (lose 6 HP)', [['hp', -6], ['dupPick', 1]]], ['Take two common cards', [['addRarity', 'common'], ['addRarity', 'common']]]] },
  { id: 'gravedigger', title: 'The Open Grave', text: 'A fresh grave, a spade, and no one in sight. Something glints under the loose soil.',
    options: [['Dig: a relic, and Soot settles in your deck', [['relic', 1], ['addCard', 'soot']]], ['Fill it in and say the words: heal 12 HP', [['hp', 12]]]] },
  { id: 'toll', title: 'The Toll Bridge', text: 'A troll in a tax collector\'s hat holds out a ledger. "Road upkeep," it rumbles.',
    options: [['Pay 45 gold: it stamps your papers, and you gain a level', [['gold', -45], ['xp', 'level']], { gold: 45 }], ['Argue the rate: lose 8 HP, gain 45 gold', [['hp', -8], ['gold', 45]]]] },
  { id: 'beekeeper', title: 'The Glowing Hives', text: 'Bees the size of thumbs, each with a small light in it. The keeper offers a dripping comb.',
    options: [['Eat the comb: +6 max HP', [['maxHp', 6]]], ['Buy a jar (40 gold): heal fully', [['gold', -40], ['hp', 999]], { gold: 40 }]] },
  { id: 'deserter', title: 'The Deserter', text: 'A herald\'s soldier, armour thrown in a ditch. "I know how they fight. I know where they keep things."',
    options: [['Pay for what he knows (50 gold): each herald loses a level', [['gold', -50], ['rivalLevel', -1]], { gold: 50 }], ['Take his kit: an upgraded uncommon card', [['addRarity', 'uncommon'], ['upRandom', 1]]]] },
];

// What a stack on the map can be made of, by tier.
export const GROUPS = {
  1: [['slime', 'slime'], ['rattler'], ['bat', 'bat'], ['wolf'], ['spore', 'slime'], ['rattler', 'bat'], ['wolf', 'bat']],
  2: [['knight'], ['spider', 'spiderling'], ['cultist', 'rattler'], ['wraith', 'bat'], ['golem'], ['cultist', 'slime'], ['wolf', 'wolf'], ['spider', 'spore'], ['knight', 'bat']],
  3: [['troll'], ['drakeling', 'bat'], ['mage', 'rattler'], ['golem', 'cultist'], ['troll', 'spore'], ['mage', 'wraith'], ['drakeling', 'spiderling'], ['knight', 'wraith']],
  colossus: [['colossus', 'rattler']],
  broodmother: [['spiderling', 'broodmother', 'spiderling']],
  ashdrake: [['cinderimp', 'ashdrake']],
  rimewyrm: [['frosthound', 'rimewyrm']],
  tempest: [['stormcrow', 'tempest', 'stormcrow']],
  king: [['shade', 'king']], // no warden and no king fights alone: there is always someone to fall first
};
// Regions of the map. Each has foes of its own, a look of its own (worldview.js, battle.js) and, away
// from the two ends, a sigil warden. `tier` sets what a fight there pays and how rich its finds are;
// `rank` is how much harder the land itself makes its foes (combat.js: Might and health).
export const BIOMES = {
  vale: { name: 'The Lantern Vale', tier: 1, rank: 0, groups: GROUPS[1] },
  mire: { name: 'The Drowned Mire', tier: 2, rank: 1, lair: 'broodmother', groups: [['spider', 'spiderling'], ['tarslime', 'slime'], ['boghag', 'spore'], ['spider', 'spore'], ['wolf', 'wolf'], ['tarslime', 'spiderling'], ['boghag', 'bat']] },
  barrow: { name: 'The Bone Barrows', tier: 2, rank: 1, lair: 'colossus', groups: [['knight'], ['cultist', 'rattler'], ['wraith', 'bat'], ['graveknight'], ['cultist', 'slime'], ['wraith', 'rattler'], ['knight', 'bat'], ['golem']] },
  ash: { name: 'The Cinder Marches', tier: 3, rank: 2, lair: 'ashdrake', groups: [['drakeling', 'cinderimp'], ['magmagolem'], ['troll', 'cinderimp'], ['cinderimp', 'cinderimp', 'cinderimp'], ['mage', 'cinderimp'], ['magmagolem', 'cultist'], ['drakeling', 'spiderling']] },
  frost: { name: 'The Rimewaste', tier: 3, rank: 2, lair: 'rimewyrm', groups: [['rimeknight'], ['frosthound', 'frosthound'], ['wraith', 'frosthound'], ['rimeknight', 'wraith'], ['troll', 'frosthound'], ['mage', 'wraith'], ['golem', 'frosthound']] },
  storm: { name: 'The Thunder Steps', tier: 3, rank: 3, lair: 'tempest', groups: [['thundergolem'], ['stormcrow', 'stormcrow', 'stormcrow'], ['mage', 'stormcrow'], ['thundergolem', 'stormcrow'], ['knight', 'mage'], ['troll', 'stormcrow']] },
  hollow: { name: 'The Hollow', tier: 3, rank: 4, groups: [['gloomknight', 'shade'], ['shade', 'shade'], ['gloomknight', 'mage'], ['troll', 'shade'], ['gloomknight', 'cultist'], ['mage', 'wraith', 'shade']] },
};
// How each region looks. `ground` is three shades for each terrain, in the order of world.js T (grass,
// road, dirt, water, rock, forest floor); `water` is what fills the low ground (in the Cinder Marches it
// glows: that is lava); `trees`, `mountain` and `small` name models, `mote` is what drifts in the air
// ([colour, how it moves]) and `fire` is the colour of its braziers.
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
export const LAIRS = Object.values(BIOMES).filter((b) => b.lair).map((b) => b.lair);

// Relics: passive trinkets. `hook` is read by combat.js and world code.
// What a hero wears: slot -> [name, how many it holds, icon]. Worn relics work; the rest wait in the pack.
export const SLOTS = { sig: ['Signature', 1, 'star'], head: ['Head', 1, 'helm'], weapon: ['Weapon', 1, 'sword'], offhand: ['Off hand', 1, 'shield'], charm: ['Charm', 2, 'gem'], belt: ['Belt', 3, 'pouch'], feet: ['Feet', 1, 'boot'] };
const R = (slot, id, name, text, art, extra = {}) => ({ id, slot, name, text, art, ...extra });
export const RELICS = Object.fromEntries([
  R('weapon', 'whetstone', "Warden's Whetstone", 'Start each battle with 1 Might.', 'sword'),
  R('offhand', 'tinshield', 'Tin Shield', 'Start each battle with 9 Block.', 'shield'),
  R('charm', 'sunshard', 'Sun Shard', 'Gain 1 extra Energy on your first turn.', 'star'),
  R('belt', 'emberbag', 'Bag of Embers', 'Start each battle by applying 3 Burn to every foe.', 'fire'),
  R('belt', 'kit', "Healer's Kit", 'Heal 5 more HP after every battle.', 'heart'),
  R('belt', 'spyglass', 'Spyglass', 'See 3 tiles farther on the map.', 'eye'),
  R('feet', 'boots', 'Swift Boots', 'Move 5 farther each day.', 'feather'),
  R('charm', 'idol', 'Golden Idol', 'Find 30% more gold.', 'coin'),
  R('charm', 'charm', 'Thorn Charm', 'Start each battle with 3 Thorns.', 'thorn'),
  R('belt', 'map', "Scout's Map", 'Draw 2 extra cards on your first turn.', 'eye'),
  R('charm', 'heartstone', 'Heartstone', 'Raise your max HP by 12.', 'heart'),
  R('head', 'crown', 'Crown Shard', 'Gain 1 extra Energy every turn. Foes start with 1 Might.', 'crown', { warden: true }),
  R('offhand', 'censer', 'Censer', 'Whenever you Exhaust a card, gain 3 Block.', 'candle'),
  R('belt', 'anvil', 'Pocket Anvil', 'Cards you find after battle are sometimes upgraded.', 'hammer'),
  R('weapon', 'flint', 'Flint and Steel', 'Explosions deal 50% more damage.', 'burst'),
  R('weapon', 'rod', 'Copper Rod', 'Conducted lightning arcs to the others at full strength.', 'bolt'),
  R('weapon', 'pick', 'Ice Pick', 'Shattering a Frozen foe deals triple damage instead of double.', 'flake'),
  R('head', 'hood', 'Shadow Hood', 'Your first Attack each battle deals double damage.', 'hood'),
  R('head', 'circlet', "Seer's Circlet", 'Every Burn, Wet, Oil and Chill you apply is 1 larger.', 'crown'),
  R('head', 'helm', 'Iron Helm', 'Whenever a card gives you Block, gain 1 more.', 'helm'),
  R('feet', 'treads', 'Stone Treads', 'Every kind of ground rides like a road.', 'boot'),
  R('feet', 'spurs', 'Silver Spurs', 'Winning a battle gives back 3 movement.', 'boot'),
  R('weapon', 'cleaver', "Butcher's Cleaver", 'Whenever a foe dies, gain 1 Energy.', 'axe'),
  R('offhand', 'banner', 'War Banner', 'Every foe starts each battle Exposed for 1 turn.', 'paint'),
  R('charm', 'hourglass', 'Hourglass', 'Every third turn, gain 1 extra Energy.', 'hourglass'),
  R('charm', 'chime', 'Wind Chime', 'Whenever a card is tossed from your hand, gain 2 Block.', 'bell'),
  R('belt', 'bandolier', 'Bandolier', 'Start each battle with 2 Throwing Knives in hand.', 'knife'),
  R('belt', 'prism', 'Prism', 'Whenever one of your cards sets off a reaction, gain 3 Block.', 'burst'),
  R('belt', 'ledger', 'Tax Ledger', 'Gain 5 more gold each dawn.', 'coin'),
  R('belt', 'gearbox', "Tinker's Gearbox", 'Your sentries fire 1 more turn before they fall apart.', 'totem'),
  R('charm', 'wispjar', 'Wisp Jar', 'Start each battle with the Wisp at 8 health.', 'lantern'),
  R('belt', 'satchel', "Alchemist's Satchel", 'Carry 2 more potions.', 'flask'),
  R('weapon', 'gauntlet', "Ogre's Gauntlet", 'Your Attacks that cost 2 or more deal 50% more damage.', 'fist'),
  R('belt', 'flywheel', 'Flywheel', 'Whenever you play a card that costs 3 or more, gain 1 Energy.', 'drum'),
  R('belt', 'cell', 'Storm Cell', 'Energy you do not spend is kept for your next turn, up to 3.', 'orb'),
  R('charm', 'dynamo', 'Brass Dynamo', 'Gain 1 more Energy every turn.', 'vortex', { rare: true }),
  // rare relics: they play cards for you
  R('charm', 'clockwork', 'Clockwork Heart', 'At the start of each turn, play the top card of your draw pile for free.', 'hourglass', { rare: true }),
  R('offhand', 'baton', "Conductor's Baton", 'The first Attack you play each turn is played twice.', 'bell', { rare: true }),
  R('offhand', 'standard', 'Battle Standard', 'Whenever a foe dies, play the top card of your draw pile for free.', 'paint', { rare: true }),
  R('belt', 'mirror', 'Mirror of Echoes', 'The first Power you play each battle is played twice.', 'rings', { rare: true }),
  // signature relics: one per hero, never found on the road. `mods` change cards by element or type.
  R('sig', 'lantern', "Wardens' Lantern", 'Your Fire cards deal 2 more damage and apply 1 more Burn.', 'lantern', { hero: true, mods: [{ el: 'fire', dmg: 2, burn: 1 }] }),
  R('sig', 'stormglass', 'Storm Glass', 'Your Storm cards deal 3 more damage. Playing a Water or Storm card grants 3 Block.', 'bolt', { hero: true, mods: [{ el: 'storm', dmg: 3 }, { el: 'water', blockOnPlay: 3 }, { el: 'storm', blockOnPlay: 3 }] }),
  R('sig', 'sheath', 'Nightjar Sheath', 'Your Air cards deal 2 more damage. Start each battle with a Throwing Knife in hand.', 'knife', { hero: true, mods: [{ el: 'air', dmg: 2 }] }),
  R('sig', 'aegis', 'Rime Aegis', 'Your Skills grant 1 more Block. Your Frost cards apply 1 more Chill.', 'shield', { hero: true, mods: [{ type: 'skill', block: 1 }, { el: 'frost', chill: 1 }] }),
].map((r) => [r.id, r]));

export const RARITY_WEIGHT = { common: 60, uncommon: 32, rare: 8 };

// Offer `n` distinct reward cards.
// `lean` is the hero's elements: their cards turn up more often, other elements less.
export function rollCards(rng, n, { rareBoost = 0, upChance = 0, rare = 0, lean = null, only = null, enchChance = 0 } = {}) {
  const w = (c) => (RARITY_WEIGHT[c.rarity] + (c.rarity === 'rare' ? rareBoost : 0)) * (!lean || !c.el ? 1 : lean.includes(c.el) ? 2.2 : 0.45);
  const all = Object.values(CARDS).filter((c) => RARITY_WEIGHT[c.rarity] && (!only || c.rarity === only)), rares = all.filter((c) => c.rarity === 'rare');
  // In an offer of three or more, the last card is from outside the hero's elements: something to combine with, or to turn to.
  const far = lean && n >= 3 ? all.filter((c) => c.el && !lean.includes(c.el)) : [];
  const out = [];
  while (out.length < n) {
    const pool = out.length < rare ? rares : out.length === n - 1 && far.length ? far : all; // the first `rare` cards are guaranteed rare
    const total = pool.reduce((s, c) => s + w(c), 0);
    let r = rng.next() * total, pick = pool[0];
    for (const c of pool) { r -= w(c); if (r <= 0) { pick = c; break; } }
    if (out.some((o) => o.id === pick.id)) continue;
    const card = { id: pick.id, up: rng.chance(upChance) };
    if (enchChance && rng.chance(enchChance)) { const e = rollEnchants(rng, card, 1)[0]; if (e) card.ench = e; }
    out.push(card);
  }
  return out;
}

// Relics marked `warden` are only ever offered by a beaten sigil warden.
export function rollRelics(rng, n, owned, { warden = false } = {}) {
  const pool = Object.keys(RELICS).filter((id) => !owned.includes(id) && (warden || !RELICS[id].warden) && !RELICS[id].hero && (!RELICS[id].rare || warden || rng.chance(0.3))); // rare relics turn up seldom, except on a warden
  rng.shuffle(pool);
  return pool.slice(0, n);
}

export const CARD_PRICE = { common: 45, uncommon: 70, rare: 140 };
