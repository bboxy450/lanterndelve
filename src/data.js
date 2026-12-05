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
  C('flare', 'Lantern Flare', 'attack', 1, 'starter', 'lantern', [['dmg', 4], ['burn', 3]], { fx: [['dmg', 5], ['burn', 5]] }, E),
  C('shove', 'Shove', 'attack', 1, 'starter', 'parry', [['dmg', 5], ['weak', 1]], { fx: [['dmg', 7], ['weak', 2]] }, E),
  // attacks
  C('shatter', 'Shatter', 'attack', 2, 'common', 'mace', [['dmg', 11], ['vuln', 1]], { fx: [['dmg', 14], ['vuln', 2]] }, E),
  C('arc', 'Wide Arc', 'attack', 1, 'common', 'axe', [['dmgAll', 6]], { fx: [['dmgAll', 9]] }),
  C('fangs', 'Twin Fangs', 'attack', 1, 'common', 'daggers', [['dmg', 4, 2]], { fx: [['dmg', 6, 2]] }, E),
  C('lash', 'Ember Lash', 'attack', 1, 'common', 'whip', [['dmg', 3, 2], ['burn', 2]], { fx: [['dmg', 4, 2], ['burn', 3]] }, E),
  C('heavy', 'Heavy Swing', 'attack', 2, 'common', 'hammer', [['dmg', 16]], { fx: [['dmg', 21]] }, E),
  C('hilt', 'Hilt Knock', 'attack', 1, 'common', 'sword', [['dmg', 7], ['draw', 1]], { fx: [['dmg', 9], ['draw', 2]] }, E),
  C('sweep', 'Sweeping Light', 'attack', 1, 'common', 'ray', [['dmgAll', 4], ['weakAll', 1]], { fx: [['dmgAll', 6], ['weakAll', 2]] }),
  C('headlong', 'Headlong', 'attack', 0, 'common', 'horn', [['dmg', 9], ['selfDmg', 3]], { fx: [['dmg', 13], ['selfDmg', 3]] }, E),
  C('rush', 'Bulwark Rush', 'attack', 1, 'uncommon', 'shieldspike', [['dmgBlock', 1]], { cost: 0 }, E),
  C('flurry', 'Flurry', 'attack', 1, 'uncommon', 'daggers', [['dmg', 2, 4]], { fx: [['dmg', 2, 6]] }, E),
  C('wildfire', 'Wildfire', 'attack', 2, 'uncommon', 'fire', [['dmgAll', 4], ['burnAll', 5]], { fx: [['dmgAll', 6], ['burnAll', 7]] }),
  C('cinder', 'Cinder Burst', 'attack', 1, 'uncommon', 'burst', [['dmgPerBurn', 2]], { fx: [['dmgPerBurn', 3]] }, E),
  C('harvest', 'Harvest Light', 'attack', 2, 'rare', 'scythe', [['leechAll', 5]], { fx: [['leechAll', 7]] }, { exhaust: true }),
  C('skyfall', 'Skyfall', 'attack', 3, 'rare', 'star', [['dmg', 30]], { fx: [['dmg', 40]] }, E),
  // skills
  C('brace', 'Brace', 'skill', 2, 'common', 'tower', [['block', 13]], { fx: [['block', 17]] }),
  C('breath', 'Catch Breath', 'skill', 1, 'common', 'feather', [['block', 7], ['draw', 1]], { fx: [['block', 10], ['draw', 1]] }),
  C('parry', 'Parry', 'skill', 1, 'common', 'parry', [['block', 7], ['weak', 1]], { fx: [['block', 9], ['weak', 2]] }, E),
  C('oil', 'Oil Flask', 'skill', 1, 'common', 'flask', [['burn', 5]], { fx: [['burn', 7]] }, E),
  C('expose', 'Expose', 'skill', 0, 'common', 'eye', [['vuln', 2]], { fx: [['vuln', 3]] }, { ...E, exhaust: true }),
  C('scout', 'Scout Ahead', 'skill', 0, 'uncommon', 'eye', [['block', 3], ['draw', 1]], { fx: [['block', 5], ['draw', 1]] }),
  C('rally', 'Rally', 'skill', 0, 'uncommon', 'horn', [['draw', 2]], { fx: [['draw', 3]] }, { exhaust: true }),
  C('paint', 'War Paint', 'skill', 1, 'uncommon', 'paint', [['str', 2]], { fx: [['str', 3]] }, { exhaust: true }),
  C('glare', 'Glare', 'skill', 0, 'uncommon', 'skull', [['weakAll', 1]], { fx: [['weakAll', 2]] }, { exhaust: true }),
  C('fan', 'Fan the Flames', 'skill', 1, 'uncommon', 'bellows', [['doubleBurn', 1]], { cost: 0 }, { ...E, exhaust: true }),
  C('wick', 'Trim the Wick', 'skill', 1, 'uncommon', 'candle', [['energy', 2]], { fx: [['energy', 3]] }, { exhaust: true }),
  C('mend', 'Mend', 'skill', 1, 'rare', 'heart', [['heal', 6]], { fx: [['heal', 9]] }, { exhaust: true }),
  C('vow', 'Iron Vow', 'skill', 2, 'rare', 'tower', [['block', 22]], { fx: [['block', 30]] }, { exhaust: true }),
  // powers
  C('thornmail', 'Thornmail', 'power', 1, 'uncommon', 'thorn', [['power', 3, 'thorns']], { fx: [['power', 5, 'thorns']] }),
  C('aura', 'Burning Aura', 'power', 1, 'uncommon', 'fire', [['power', 2, 'ember']], { fx: [['power', 3, 'ember']] }),
  C('vigil', 'Vigil', 'power', 1, 'uncommon', 'candle', [['power', 3, 'vigil']], { fx: [['power', 5, 'vigil']] }),
  C('kindling', 'Kindling', 'power', 1, 'uncommon', 'bellows', [['power', 1, 'kindle']], { fx: [['power', 2, 'kindle']] }),
  C('innerfire', 'Inner Fire', 'power', 2, 'rare', 'heart', [['power', 1, 'fury']], { cost: 1 }),
  C('stalwart', 'Stalwart', 'power', 2, 'rare', 'shieldspike', [['power', 1, 'stalwart']], { cost: 1 }),
  C('clarity', 'Clarity', 'power', 1, 'rare', 'star', [['power', 1, 'clarity']], { cost: 0 }),
  // junk that foes shuffle into your deck
  C('soot', 'Soot', 'status', -1, 'status', 'fog', [], null, { unplayable: true, ethereal: true }),
].map((c) => [c.id, c]));

export const STARTER_DECK = ['slash', 'slash', 'slash', 'slash', 'ward', 'ward', 'ward', 'ward', 'flare', 'shove'];

export const POWERS = {
  thorns: ['Thorns', 'When a foe hits you, it takes {n} damage.'],
  ember: ['Burning Aura', 'At the start of your turn, apply {n} Burn to every foe.'],
  vigil: ['Vigil', 'At the start of your turn, gain {n} Block.'],
  kindle: ['Kindling', 'Your attacks apply {n} Burn.'],
  fury: ['Inner Fire', 'At the start of your turn, gain {n} Might.'],
  stalwart: ['Stalwart', 'Your Block no longer fades between turns.'],
  clarity: ['Clarity', 'Draw {n} more card each turn.'],
};

export const STATUS = {
  str: ['Might', 'Attacks deal {n} more damage.'],
  weak: ['Weakened', 'Deals 25% less attack damage for {n} turn(s).'],
  vuln: ['Exposed', 'Takes 50% more attack damage for {n} turn(s).'],
  burn: ['Burn', 'Takes {n} damage at the start of its turn, then Burn drops by 1.'],
};

// The view of a card with its upgrade applied.
export function cardView(inst) {
  const base = CARDS[inst.id];
  if (!inst.up || !base.up) return { ...base, upgraded: false };
  return { ...base, ...base.up, name: base.name + '+', upgraded: true };
}

const plural = (n, w) => (n === 1 ? w : w + 's');
// Card rules text. `calc` lets the battle screen show live numbers (Strength, Weak, Vulnerable).
export function cardText(card, calc) {
  const d = (n) => (calc ? calc.dmg(n) : n), b = (n) => (calc ? calc.block(n) : n);
  const hi = (base, now) => (now > base ? `<b class="up">${now}</b>` : now < base ? `<b class="down">${now}</b>` : `<b>${now}</b>`);
  const out = [];
  for (const [op, n, x] of card.fx) {
    if (op === 'dmg') out.push(`Deal ${hi(n, d(n))} damage${x > 1 ? ` ${x} times` : ''}.`);
    else if (op === 'dmgAll') out.push(`Deal ${hi(n, d(n))} damage to ALL foes.`);
    else if (op === 'dmgBlock') out.push('Deal damage equal to your Block.');
    else if (op === 'dmgPerBurn') out.push(`Deal ${n}x the target's Burn as damage.`);
    else if (op === 'leechAll') out.push(`Deal ${hi(n, d(n))} damage to ALL foes. Heal what gets through.`);
    else if (op === 'selfDmg') out.push(`Lose ${n} HP.`);
    else if (op === 'block') out.push(`Gain ${hi(n, b(n))} Block.`);
    else if (op === 'burn') out.push(`Apply <b>${n}</b> Burn.`);
    else if (op === 'burnAll') out.push(`Apply <b>${n}</b> Burn to ALL foes.`);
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
  if (card.unplayable) out.push('Unplayable.');
  if (card.ethereal) out.push('Fades at end of turn.');
  if (card.exhaust) out.push('Exhaust.');
  return out.join(' ');
}

// Foes. `moves` are intents; `pattern` cycles through them (a random phase is picked at spawn).
// Move fields: atk, times, block, str, weak, vuln, heal, daze (junk cards into your discard pile).
const F = (key, name, hp, model, tier, moves, pattern, extra = {}) => ({ key, name, hp, model, tier, moves, pattern, ...extra });
export const FOES = Object.fromEntries([
  F('slime', 'Gloom Slime', [17, 22], 'slime', 1, [{ n: 'Slap', atk: 5 }, { n: 'Ooze', atk: 3, weak: 1 }, { n: 'Harden', block: 6 }], [0, 1, 0, 2]),
  F('rattler', 'Bone Rattler', [22, 27], 'skeleton', 1, [{ n: 'Hack', atk: 7 }, { n: 'Rattle', atk: 3, times: 2 }, { n: 'Shield Up', block: 5, atk: 4 }], [0, 1, 2]),
  F('bat', 'Dusk Bat', [12, 15], 'bat', 1, [{ n: 'Nip', atk: 3, times: 2 }, { n: 'Screech', weak: 2 }, { n: 'Dive', atk: 7 }], [0, 2, 1]),
  F('wolf', 'Mire Wolf', [22, 26], 'wolf', 1, [{ n: 'Bite', atk: 7 }, { n: 'Howl', str: 2 }, { n: 'Maul', atk: 5, times: 2 }], [1, 0, 2, 0]),
  F('spore', 'Sporeling', [19, 23], 'shroom', 1, [{ n: 'Spores', daze: 1, atk: 3 }, { n: 'Bonk', atk: 6 }, { n: 'Rot', vuln: 2 }], [1, 0, 2]),
  F('knight', 'Rust Knight', [48, 54], 'knight', 2, [{ n: 'Bulwark', block: 10 }, { n: 'Cleave', atk: 12 }, { n: 'Sunder', atk: 7, vuln: 2 }], [1, 0, 2]),
  F('spider', 'Cave Spider', [36, 40], 'spider', 2, [{ n: 'Fangs', atk: 5, times: 2 }, { n: 'Web', weak: 2, atk: 4 }, { n: 'Pounce', atk: 11 }], [0, 1, 2]),
  F('cultist', 'Gloom Acolyte', [36, 40], 'cultist', 2, [{ n: 'Dark Rite', str: 3 }, { n: 'Dagger', atk: 6 }, { n: 'Dagger', atk: 6 }], [0, 1, 2], { fixedStart: true }),
  F('wraith', 'Wraith', [32, 36], 'wraith', 2, [{ n: 'Chill Touch', atk: 9 }, { n: 'Drain', atk: 6, heal: 6 }, { n: 'Wail', weak: 1, vuln: 1 }], [2, 0, 1]),
  F('golem', 'Stone Golem', [60, 66], 'golem', 2, [{ n: 'Brace', block: 12 }, { n: 'Wind Up', block: 6, str: 1 }, { n: 'Crush', atk: 17 }], [0, 1, 2]),
  F('troll', 'Bog Troll', [74, 80], 'troll', 3, [{ n: 'Club', atk: 14 }, { n: 'Regrow', heal: 8, block: 8 }, { n: 'Rampage', atk: 8, times: 2 }], [0, 2, 1]),
  F('drakeling', 'Ember Drakeling', [62, 68], 'drake', 3, [{ n: 'Claws', atk: 6, times: 3 }, { n: 'Smoke', daze: 2, weak: 1 }, { n: 'Firebreath', atk: 18 }], [1, 0, 2]),
  F('mage', 'Dread Mage', [54, 60], 'mage', 3, [{ n: 'Hex', vuln: 2, weak: 1 }, { n: 'Bolt', atk: 13 }, { n: 'Dark Pact', strAll: 2, block: 8 }], [0, 1, 1, 2]),
  F('spiderling', 'Spiderling', [11, 14], 'spider', 1, [{ n: 'Nip', atk: 4 }, { n: 'Web', weak: 1 }], [0, 0, 1]),
  // sigil wardens
  F('colossus', 'The Bone Colossus', [124, 124], 'colossus', 4, [{ n: 'Grave Call', str: 2, block: 14 }, { n: 'Bone Rain', atk: 5, times: 4 }, { n: 'Crush', atk: 19 }, { n: 'Dread', vuln: 2, daze: 1 }], [0, 1, 3, 2], { fixedStart: true, elite: true }),
  F('broodmother', 'Mother of Webs', [112, 112], 'broodmother', 4, [{ n: 'Cocoon', weak: 2, daze: 2 }, { n: 'Frenzy', atk: 5, times: 3 }, { n: 'Venom', atk: 15, vuln: 1 }, { n: 'Molt', block: 14, str: 2 }], [0, 1, 2, 3], { fixedStart: true, elite: true }),
  F('ashdrake', 'The Ashen Drake', [136, 136], 'ashdrake', 4, [{ n: 'Inhale', block: 12, str: 2 }, { n: 'Inferno', atk: 22 }, { n: 'Tail Lash', atk: 8, times: 2 }, { n: 'Cinders', daze: 2, atk: 6 }], [0, 1, 2, 3], { fixedStart: true, elite: true }),
  // the end
  F('king', 'The Gloom King', [300, 300], 'king', 5, [
    { n: 'Decree', str: 1, block: 16 }, { n: 'Royal Cleave', atk: 18 }, { n: 'Thousand Cuts', atk: 5, times: 4 },
    { n: 'Snuff the Light', daze: 2, vuln: 2 }, { n: 'Eclipse', atk: 26 }], [0, 1, 2, 3, 1, 4], { fixedStart: true, boss: true, enrage: { at: 0.5, str: 2 } }),
].map((f) => [f.key, f]));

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
const R = (id, name, text, art, extra = {}) => ({ id, name, text, art, ...extra });
export const RELICS = Object.fromEntries([
  R('whetstone', "Warden's Whetstone", 'Start each battle with 1 Might.', 'sword'),
  R('tinshield', 'Tin Shield', 'Start each battle with 9 Block.', 'shield'),
  R('sunshard', 'Sun Shard', 'Gain 1 extra Energy on your first turn.', 'star'),
  R('emberbag', 'Bag of Embers', 'Start each battle by applying 3 Burn to every foe.', 'fire'),
  R('kit', "Healer's Kit", 'Heal 5 more HP after every battle.', 'heart'),
  R('spyglass', 'Spyglass', 'See 3 tiles farther on the map.', 'eye'),
  R('boots', 'Swift Boots', 'Move 5 farther each day.', 'feather'),
  R('idol', 'Golden Idol', 'Find 30% more gold.', 'coin'),
  R('charm', 'Thorn Charm', 'Start each battle with 3 Thorns.', 'thorn'),
  R('map', "Scout's Map", 'Draw 2 extra cards on your first turn.', 'eye'),
  R('heartstone', 'Heartstone', 'Raise your max HP by 12.', 'heart'),
  R('crown', 'Crown Shard', 'Gain 1 extra Energy every turn. Foes start with 1 Might.', 'crown', { warden: true }),
  R('censer', 'Censer', 'Whenever you Exhaust a card, gain 3 Block.', 'candle'),
  R('anvil', 'Pocket Anvil', 'Cards you find after battle are sometimes upgraded.', 'hammer'),
].map((r) => [r.id, r]));

export const RARITY_WEIGHT = { common: 60, uncommon: 32, rare: 8 };

// Offer `n` distinct reward cards.
export function rollCards(rng, n, { rareBoost = 0, upChance = 0, rare = 0 } = {}) {
  const all = Object.values(CARDS).filter((c) => RARITY_WEIGHT[c.rarity]), rares = all.filter((c) => c.rarity === 'rare');
  const out = [];
  while (out.length < n) {
    const pool = out.length < rare ? rares : all; // the first `rare` cards are guaranteed rare
    const total = pool.reduce((s, c) => s + RARITY_WEIGHT[c.rarity] + (c.rarity === 'rare' ? rareBoost : 0), 0);
    let r = rng.next() * total, pick = pool[0];
    for (const c of pool) { r -= RARITY_WEIGHT[c.rarity] + (c.rarity === 'rare' ? rareBoost : 0); if (r <= 0) { pick = c; break; } }
    if (out.some((o) => o.id === pick.id)) continue;
    out.push({ id: pick.id, up: rng.chance(upChance) });
  }
  return out;
}

// Relics marked `warden` are only ever offered by a beaten sigil warden.
export function rollRelics(rng, n, owned, { warden = false } = {}) {
  const pool = Object.keys(RELICS).filter((id) => !owned.includes(id) && (warden || !RELICS[id].warden));
  rng.shuffle(pool);
  return pool.slice(0, n);
}

export const CARD_PRICE = { common: 45, uncommon: 70, rare: 140 };
