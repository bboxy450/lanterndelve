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
  C('heavy', 'Heavy Swing', 'attack', 2, 'common', 'hammer', [['dmg', 16]], { fx: [['dmg', 21]] }, E),
  C('hilt', 'Hilt Knock', 'attack', 1, 'common', 'sword', [['dmg', 7], ['draw', 1]], { fx: [['dmg', 9], ['draw', 2]] }, E),
  C('sweep', 'Sweeping Light', 'attack', 1, 'common', 'ray', [['dmgAll', 4], ['weakAll', 1]], { fx: [['dmgAll', 6], ['weakAll', 2]] }),
  C('headlong', 'Headlong', 'attack', 0, 'common', 'horn', [['dmg', 9], ['selfDmg', 3]], { fx: [['dmg', 13], ['selfDmg', 3]] }, E),
  C('rush', 'Bulwark Rush', 'attack', 1, 'uncommon', 'shieldspike', [['dmgBlock', 1]], { cost: 0 }, E),
  C('flurry', 'Flurry', 'attack', 1, 'uncommon', 'daggers', [['dmg', 2, 4]], { fx: [['dmg', 2, 6]] }, E),
  C('wildfire', 'Wildfire', 'attack', 2, 'uncommon', 'fire', [['dmgAll', 4], ['burnAll', 5]], { fx: [['dmgAll', 6], ['burnAll', 7]] }, { el: 'fire' }),
  C('cinder', 'Cinder Burst', 'attack', 1, 'uncommon', 'burst', [['dmgPerBurn', 2]], { fx: [['dmgPerBurn', 3]] }, { ...E, el: 'fire' }),
  C('harvest', 'Harvest Light', 'attack', 2, 'rare', 'scythe', [['leechAll', 5]], { fx: [['leechAll', 7]] }, { exhaust: true }),
  C('skyfall', 'Skyfall', 'attack', 3, 'rare', 'star', [['dmg', 30]], { fx: [['dmg', 40]] }, E),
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
  C('riptide', 'Riptide', 'attack', 2, 'uncommon', 'wave', [['dmgAll', 7], ['wetAll', 1]], { fx: [['dmgAll', 10], ['wetAll', 2]] }, { el: 'water' }),
  C('jolt', 'Jolt', 'attack', 1, 'common', 'bolt', [['dmg', 6]], { fx: [['dmg', 9]] }, { ...E, el: 'storm' }),
  C('chain', 'Chain Lightning', 'attack', 2, 'uncommon', 'bolt', [['chain', 9, 3]], { fx: [['chain', 12, 3]] }, { ...E, el: 'storm' }),
  C('thunderhead', 'Thunderhead', 'power', 2, 'rare', 'cloud', [['power', 4, 'storm']], { fx: [['power', 6, 'storm']] }, { el: 'storm' }),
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
  C('charge', 'Static Charge', 'skill', 1, 'common', 'bolt', [['empowerHand', 3]], { fx: [['empowerHand', 4]] }, { el: 'storm' }),
  C('overload', 'Overload', 'skill', 0, 'uncommon', 'bolt', [['power', 1, 'surge']], { fx: [['power', 1, 'surge'], ['draw', 1]] }, { el: 'storm', exhaust: true }),
  C('field', 'Static Field', 'attack', 2, 'rare', 'burst', [['shave', 20]], { fx: [['shave', 30]] }, { el: 'storm', exhaust: true }),
  C('meteor', 'Meteor', 'attack', 2, 'rare', 'star', [['delay', [['dmgAll', 22], ['burnAll', 3]]]], { fx: [['delay', [['dmgAll', 30], ['burnAll', 4]]]] }, { el: 'fire' }),
  C('pyre', 'Funeral Pyre', 'power', 1, 'rare', 'skull', [['power', 25, 'pyre']], { fx: [['power', 40, 'pyre']] }, { el: 'fire' }),
  C('resonance', 'Resonance', 'power', 1, 'uncommon', 'ray', [['power', 1, 'resonance']], { cost: 0 }),
  // air is the swift hand: cheap blades, a count of the cards played this turn, and knives that fly when tossed
  C('knife', 'Throwing Knife', 'attack', 0, 'token', 'knife', [['dmg', 4]], null, { ...E, el: 'air', exhaust: true, onDiscard: [['dmgRandom', 4]], plural: 'Throwing Knives', blurb: 'Each costs 0 and deals 4 damage, played or tossed.' }),
  C('palm', 'Palm Knives', 'skill', 1, 'common', 'knife', [['make', 2, 'knife']], { fx: [['make', 3, 'knife']] }, { el: 'air' }),
  C('jab', 'Quick Jab', 'attack', 0, 'common', 'daggers', [['dmg', 5]], { fx: [['dmg', 8]] }, { ...E, el: 'air' }),
  C('sidestep', 'Sidestep', 'skill', 1, 'common', 'feather', [['block', 5], ['discount', 1]], { fx: [['block', 8], ['discount', 1]] }, { el: 'air' }),
  C('dark', 'Knife in the Dark', 'attack', 1, 'uncommon', 'knife', [['dmgUnaware', 9]], { fx: [['dmgUnaware', 12]] }, { ...E, el: 'air' }),
  C('flourish', 'Killing Flourish', 'attack', 1, 'uncommon', 'daggers', [['dmgPerPlayed', 3]], { fx: [['dmgPerPlayed', 4]] }, { ...E, el: 'air' }),
  C('mercy', 'Mercy Stroke', 'attack', 2, 'rare', 'scythe', [['dmgLow', 11]], { fx: [['dmgLow', 14]] }, { ...E, el: 'air' }),
  C('deft', 'Deft Hands', 'power', 1, 'uncommon', 'feather', [['power', 1, 'deft']], { cost: 0 }, { el: 'air' }),
  // earth is the wall: Block that grows while held, pays for holding, and falls on the foe
  C('rampart', 'Rampart', 'skill', 2, 'uncommon', 'tower', [['block', 10]], { fx: [['block', 13]], grow: 5 }, { el: 'earth', retain: true, grow: 4 }),
  C('granite', 'Granite Skin', 'power', 1, 'uncommon', 'stone', [['power', 2, 'granite']], { fx: [['power', 3, 'granite']] }, { el: 'earth' }),
  C('landslide', 'Landslide', 'attack', 2, 'rare', 'stone', [['dmgAllBlock', 1]], { cost: 1 }, { el: 'earth' }),
  // water is the spellbook: Energy, mending, and a card cast twice
  C('wellspring', 'Wellspring', 'power', 1, 'uncommon', 'drop', [['power', 1, 'well']], { cost: 0 }, { el: 'water' }),
  C('ripple', 'Ripple', 'skill', 1, 'rare', 'wave', [['power', 1, 'echo']], { cost: 0 }, { el: 'water', exhaust: true }),
  C('rain', 'Soothing Rain', 'skill', 1, 'uncommon', 'cloud', [['heal', 4], ['wetAll', 2]], { fx: [['heal', 6], ['wetAll', 2]] }, { el: 'water', exhaust: true }),
  // storm is raw damage: lightning that leaps, scatters, and answers every Storm card
  C('ball', 'Ball Lightning', 'attack', 2, 'uncommon', 'bolt', [['dmgRandom', 5, 3]], { fx: [['dmgRandom', 7, 3]] }, { el: 'storm' }),
  C('caller', 'Stormcaller', 'power', 2, 'rare', 'cloud', [['power', 3, 'caller']], { fx: [['power', 5, 'caller']] }, { el: 'storm' }),
  // the fallen: a slain foe leaves its bones, and these cards spend them (`corpse: true`)
  C('boneburst', 'Bone Burst', 'attack', 1, 'uncommon', 'bones', [['dmgAllFallen', 50]], { fx: [['dmgAllFallen', 75]] }, { corpse: true }),
  C('rites', 'Last Rites', 'skill', 0, 'uncommon', 'bones', [['energy', 1], ['draw', 2]], { fx: [['energy', 2], ['draw', 2]] }, { corpse: true }),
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
  ['frost', 'water', 'Freeze', 'Frost on a Wet foe, or Water on a Chilled one: it skips its next action. Wardens only stagger, and nothing freezes twice in a row.'],
  ['frost', null, 'Shatter', 'The next attack on a Frozen foe deals double and breaks the ice.'],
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
  tide: { name: 'Tidecaller', growth: { atk: 3, def: 3, lore: 4 }, hp: 70, relic: 'stormglass', els: ['water', 'storm', 'air'], blurb: 'Drenches the field, then calls the lightning.',
    deck: ['slash', 'slash', 'slash', 'ward', 'ward', 'ward', 'ward', 'splash', 'jolt', 'jolt'] },
  rime: { name: 'Rimeguard', growth: { atk: 3, def: 4, lore: 3 }, hp: 78, relic: 'aegis', els: ['frost', 'water', 'earth'], blurb: 'Stands behind a wall of ice and freezes what comes.',
    deck: ['slash', 'slash', 'slash', 'ward', 'ward', 'ward', 'ward', 'ward', 'nip', 'splash'] },
};
export const STARTER_DECK = HEROES.ember.deck;

export const POWERS = {
  thorns: ['Thorns', 'When a foe hits you, it takes {n} damage.'],
  ember: ['Burning Aura', 'At the start of your turn, apply {n} Burn to every foe.'],
  vigil: ['Vigil', 'At the start of your turn, gain {n} Block.'],
  kindle: ['Kindling', 'Your attacks apply {n} Burn.'],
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
  frozen: ['Frozen', 'Skips its next action. The next attack on it deals double and breaks the ice.'],
};

// The view of a card with its upgrade applied.
export function cardView(inst) {
  const base = CARDS[inst.id];
  if (!inst.up || !base.up) return { ...base, upgraded: false, plus: inst.plus || 0 };
  return { ...base, ...base.up, name: base.name + '+', upgraded: true, plus: inst.plus || 0 };
}

const plural = (n, w) => (n === 1 ? w : w + 's');
// Card rules text. `calc` lets the battle screen show live numbers (Strength, Weak, Vulnerable).
export function cardText(card, calc) {
  const d = (n) => (calc ? calc.dmg(n, card) : n), b = (n) => (calc ? calc.block(n, card) : n);
  const m = (kind, n) => { const now = calc ? n + calc.mod(kind, card) : n; return now > n ? `<b class="up">${now}</b>` : `<b>${now}</b>`; };
  const hi = (base, now) => (now > base ? `<b class="up">${now}</b>` : now < base ? `<b class="down">${now}</b>` : `<b>${now}</b>`);
  const out = card.corpse ? ['Spend a fallen foe.'] : [];
  for (const [op, n, x] of card.fx) {
    if (op === 'dmg') out.push(`Deal ${hi(n, d(n))} damage${x > 1 ? ` ${x} times` : ''}.`);
    else if (op === 'dmgAll') out.push(`Deal ${hi(n, d(n))} damage to ALL foes.`);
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
    else if (op === 'dmgRandom') out.push(`Deal ${hi(n, d(n))} damage to a random foe${x > 1 ? ` ${x} times` : ''}.`);
    else if (op === 'chain') out.push(`Deal ${hi(n, d(n))} damage. It leaps to every other foe, losing <b>${x}</b> each leap.`);
    else if (op === 'dmgUnaware') out.push(`Deal ${hi(n, d(n))} damage. Double if the foe is not about to attack.`);
    else if (op === 'dmgLow') out.push(`Deal ${hi(n, d(n))} damage. Triple if the foe is at half health or less.`);
    else if (op === 'dmgPerPlayed') out.push(`Deal <b>${n}</b> damage for each other card you played this turn.`);
    else if (op === 'dmgAllBlock') out.push('Deal damage equal to your Block to ALL foes.');
    else if (op === 'dmgAllFallen') out.push(`ALL foes take <b>${n}%</b> of its max health.`);
    else if (op === 'make') out.push(`Add <b>${n}</b> ${n > 1 ? CARDS[x].plural : CARDS[x].name} to your hand. ${CARDS[x].blurb}`);
    else if (op === 'dmgAllPerHand') out.push(`Deal <b>${n}</b> damage to ALL foes for each other card in your hand.`);
    else if (op === 'shave') out.push(`ALL foes lose <b>${n}%</b> of their health (at most 30 each).`);
    else if (op === 'keepHand') out.push('Keep your hand this turn.');
    else if (op === 'discount') out.push(n > 1 ? `Your next <b>${n}</b> cards cost 1 less.` : 'Your next card costs 1 less.');
    else if (op === 'discard') out.push(`Toss <b>${n}</b> card at random.`);
    else if (op === 'cycle') out.push(`Toss your hand. Draw that many${n ? ' plus ' + n : ''}.`);
    else if (op === 'empowerHand') out.push(`Attacks in your hand deal <b>${n}</b> more for the rest of the battle.`);
    else if (op === 'delay') out.push('Next turn: ' + cardText({ ...card, fx: n, exhaust: false, retain: false, grow: 0, onDiscard: null }, calc));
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
  if (card.onDiscard) out.push('When tossed: ' + cardText({ ...card, fx: card.onDiscard, exhaust: false, retain: false, grow: 0, onDiscard: null }, calc));
  if (card.retain) out.push('Stays in hand.');
  if (card.grow) out.push(`${card.type === 'attack' ? 'Deals' : 'Gives'} <b>${card.grow}</b> more each turn it is held.`);
  if (card.unplayable) out.push('Unplayable.');
  if (card.ethereal) out.push('Fades at end of turn.');
  if (card.exhaust) out.push('Exhaust.');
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
  // sigil wardens
  F('colossus', 'The Bone Colossus', [140, 140], 'colossus', 4, [{ n: 'Grave Call', str: 2, block: 14 }, { n: 'Bone Rain', atk: 5, times: 4 }, { n: 'Crush', atk: 19 }, { n: 'Dread', vuln: 2, daze: 1 }], [0, 1, 3, 2], { fixedStart: true, elite: true, weak: 'frost' }),
  F('broodmother', 'Mother of Webs', [128, 128], 'broodmother', 4, [{ n: 'Cocoon', weak: 2, daze: 2 }, { n: 'Frenzy', atk: 5, times: 3 }, { n: 'Venom', atk: 15, vuln: 1 }, { n: 'Molt', block: 14, str: 2 }], [0, 1, 2, 3], { fixedStart: true, elite: true, weak: 'fire' }),
  F('ashdrake', 'The Ashen Drake', [152, 152], 'ashdrake', 4, [{ n: 'Inhale', block: 12, str: 2 }, { n: 'Inferno', atk: 19, burn: 3, el: 'fire' }, { n: 'Tail Lash', atk: 8, times: 2 }, { n: 'Cinders', daze: 2, atk: 6 }], [0, 1, 2, 3], { fixedStart: true, elite: true, weak: 'water', resist: 'fire' }),
  // the end
  F('king', 'The Gloom King', [360, 360], 'king', 5, [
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
};
export const RANKS = ['', 'Basic', 'Advanced', 'Expert'];
export const xpToNext = (level) => 40 + 20 * level;

// What can be raised at the Keep, and what each building does once it stands.
export const BUILDINGS = {
  forge: { name: 'Forge', cost: 110, text: 'Temper a card here for 45 gold, as often as you can pay.' },
  library: { name: 'Library', cost: 140, text: 'Each week, study one of three cards and keep it.' },
  stables: { name: 'Stables', cost: 100, text: 'Move 4 farther each day.' },
  exchange: { name: 'Exchange', cost: 90, text: 'Trade a card for one of three of the same rarity, 25 gold a time.' },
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
];

// What a stack on the map can be made of, by tier.
export const GROUPS = {
  1: [['slime', 'slime'], ['rattler'], ['bat', 'bat'], ['wolf'], ['spore', 'slime'], ['rattler', 'bat'], ['wolf', 'bat']],
  2: [['knight'], ['spider', 'spiderling'], ['cultist', 'rattler'], ['wraith', 'bat'], ['golem'], ['cultist', 'slime'], ['wolf', 'wolf'], ['spider', 'spore'], ['knight', 'bat']],
  3: [['troll'], ['drakeling', 'bat'], ['mage', 'rattler'], ['golem', 'cultist'], ['troll', 'spore'], ['mage', 'wraith'], ['drakeling', 'spiderling'], ['knight', 'wraith']],
  colossus: [['colossus', 'rattler']],
  broodmother: [['spiderling', 'broodmother', 'spiderling']],
  ashdrake: [['ashdrake']],
  king: [['king']],
};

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
  // signature relics: one per hero, never found on the road. `mods` change cards by element or type.
  R('sig', 'lantern', "Wardens' Lantern", 'Your Fire cards deal 2 more damage and apply 1 more Burn.', 'lantern', { hero: true, mods: [{ el: 'fire', dmg: 2, burn: 1 }] }),
  R('sig', 'stormglass', 'Storm Glass', 'Your Storm cards deal 3 more damage. Playing a Water card grants 2 Block.', 'bolt', { hero: true, mods: [{ el: 'storm', dmg: 3 }, { el: 'water', blockOnPlay: 2 }] }),
  R('sig', 'aegis', 'Rime Aegis', 'Your Skills grant 1 more Block. Your Frost cards apply 1 more Chill.', 'shield', { hero: true, mods: [{ type: 'skill', block: 1 }, { el: 'frost', chill: 1 }] }),
].map((r) => [r.id, r]));

export const RARITY_WEIGHT = { common: 60, uncommon: 32, rare: 8 };

// Offer `n` distinct reward cards.
// `lean` is the hero's elements: their cards turn up more often, other elements less.
export function rollCards(rng, n, { rareBoost = 0, upChance = 0, rare = 0, lean = null, only = null } = {}) {
  const w = (c) => (RARITY_WEIGHT[c.rarity] + (c.rarity === 'rare' ? rareBoost : 0)) * (!lean || !c.el ? 1 : lean.includes(c.el) ? 2.2 : 0.45);
  const all = Object.values(CARDS).filter((c) => RARITY_WEIGHT[c.rarity] && (!only || c.rarity === only)), rares = all.filter((c) => c.rarity === 'rare');
  const out = [];
  while (out.length < n) {
    const pool = out.length < rare ? rares : all; // the first `rare` cards are guaranteed rare
    const total = pool.reduce((s, c) => s + w(c), 0);
    let r = rng.next() * total, pick = pool[0];
    for (const c of pool) { r -= w(c); if (r <= 0) { pick = c; break; } }
    if (out.some((o) => o.id === pick.id)) continue;
    out.push({ id: pick.id, up: rng.chance(upChance) });
  }
  return out;
}

// Relics marked `warden` are only ever offered by a beaten sigil warden.
export function rollRelics(rng, n, owned, { warden = false } = {}) {
  const pool = Object.keys(RELICS).filter((id) => !owned.includes(id) && (warden || !RELICS[id].warden) && !RELICS[id].hero);
  rng.shuffle(pool);
  return pool.slice(0, n);
}

export const CARD_PRICE = { common: 45, uncommon: 70, rare: 140 };
