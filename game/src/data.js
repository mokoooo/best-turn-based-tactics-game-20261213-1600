// data.js — every table the game is built from: terrain, the six
// lantern-keeper classes, the ash-spirit bestiary, their skills, and the
// three hand-drawn campaign maps. Pure data; engine.js gives it rules.

// Terrain: move cost to enter (Infinity = impassable), avoid = hit-chance
// penalty for attackers shooting into it, def = damage soaked, notes for UI.
export const TERRAIN = {
  '.': { key: 'plain', name: 'Lantern Grass', cost: 1, avoid: 0, def: 0,
         note: 'Open ground. No cover.' },
  'F': { key: 'forest', name: 'Ember Pines', cost: 2, avoid: 20, def: 1,
         note: 'Cover: +20 avoid, +1 def. Costs 2 to enter (scouts: 1).' },
  'H': { key: 'high', name: 'High Stone', cost: 2, avoid: 10, def: 0,
         note: 'High ground: ranged weapons reach +1 and hit +10.' },
  'W': { key: 'water', name: 'Skywater', cost: Infinity, avoid: 0, def: 0,
         note: 'A river of cloud. Nobody crosses but at a bridge.' },
  'B': { key: 'bridge', name: 'Rope Bridge', cost: 1, avoid: 0, def: 0,
         note: 'Planks over the skywater. A choke point — hold it.' },
  '#': { key: 'ruin', name: 'Broken Ruin', cost: Infinity, avoid: 0, def: 0,
         note: 'Fallen masonry. Blocks movement.' },
  'S': { key: 'shrine', name: 'Lantern Shrine', cost: 1, avoid: 10, def: 0,
         note: 'Restores 6 HP at the start of your phase. +10 avoid.' },
  'G': { key: 'gate', name: 'Ninth Gate', cost: 1, avoid: 10, def: 1,
         note: 'End a keeper\u2019s turn here to seize the gate.' },
};

// Skills: one per class, on a cooldown. kind damage/heal, power adds to
// attack (or is the heal amount), range overrides weapon range when set,
// aoe 'cross' splashes orthogonal neighbours, status applies on a hit.
export const SKILLS = {
  emberArc: { name: 'Ember Arc', kind: 'damage', power: 4, cooldown: 3,
    desc: '+4 damage and sets the foe burning (3/turn, 2 turns).', status: 'burn' },
  lunge: { name: 'Sky Lunge', kind: 'damage', power: 2, cooldown: 3, range: [2, 2],
    desc: 'Strike from 2 tiles away for +2 damage. No counter from blades.' },
  volley: { name: 'Pinning Volley', kind: 'damage', power: 1, cooldown: 3, range: [2, 4],
    desc: 'Range 2–4, +1 damage, and slows the foe (move −2, 1 turn).', status: 'slow' },
  firestorm: { name: 'Firestorm', kind: 'damage', power: 3, cooldown: 4, aoe: 'cross',
    desc: '+3 magic damage; flames splash to neighbours and burn.', status: 'burn' },
  radiance: { name: 'Radiance', kind: 'heal', power: 12, cooldown: 0, range: [1, 2],
    desc: 'Mend an ally within 2 tiles for 12 HP.' },
  venom: { name: 'Ash Venom', kind: 'damage', power: 1, cooldown: 3,
    desc: '+1 damage and poisons (2/turn, 3 turns). Crits often.', status: 'poison', critBonus: 25 },
  cinderBreath: { name: 'Cinder Breath', kind: 'damage', power: 2, cooldown: 3, range: [1, 2],
    desc: 'A cone of cinders at range 1–2 that sets keepers burning.', status: 'burn' },
  graveChill: { name: 'Grave Chill', kind: 'damage', power: 2, cooldown: 3,
    desc: '+2 damage and slows the keeper (move −2, 1 turn).', status: 'slow' },
};

// The six keepers. atk already includes their weapon; range is Manhattan
// distance; magic damage ignores half the defender's def.
export const CLASSES = {
  warden: { name: 'Warden', keeper: 'Mira', weapon: 'Dawnbrand blade', hp: 34, atk: 11, def: 6,
    spd: 7, mov: 5, range: [1, 1], magic: false, skill: 'emberArc', color: '#e8b34b',
    blurb: 'Captain of the keepers. If Mira falls, the lanterns go out.' },
  lancer: { name: 'Lancer', keeper: 'Tomas', weapon: 'Sky-pike', hp: 29, atk: 10, def: 4,
    spd: 6, mov: 6, range: [1, 1], magic: false, skill: 'lunge', color: '#7fb069',
    blurb: 'Long pike, longer stride. Lunges past the front line.' },
  archer: { name: 'Archer', keeper: 'Sable', weapon: 'Yew longbow', hp: 23, atk: 10, def: 2,
    spd: 8, mov: 5, range: [2, 3], magic: false, skill: 'volley', color: '#5aa9e6',
    blurb: 'Cannot shoot point-blank. Deadly from the high stone.' },
  pyromancer: { name: 'Pyromancer', keeper: 'Odile', weapon: 'Cinder staff', hp: 21, atk: 12, def: 1,
    spd: 6, mov: 4, range: [1, 2], magic: true, skill: 'firestorm', color: '#ef6461',
    blurb: 'Magic halves armour. Firestorm punishes a clump.' },
  mender: { name: 'Mender', keeper: 'Pell', weapon: 'Dawn bell', hp: 24, atk: 7, def: 2,
    spd: 7, mov: 5, range: [1, 2], magic: true, skill: 'radiance', color: '#f2e6c9',
    blurb: 'Mends 12 HP at range. Keep Pell behind the line.' },
  scout: { name: 'Scout', keeper: 'Wren', weapon: 'Twin daggers', hp: 25, atk: 9, def: 3,
    spd: 11, mov: 7, range: [1, 1], magic: false, skill: 'venom', color: '#9b7ede',
    blurb: 'Fastest feet on the isles; slips through pines for 1.' },
};
export const ROSTER = ['warden', 'lancer', 'archer', 'pyromancer', 'mender', 'scout'];

// The ash spirits. Boss included; all are original to this game.
export const ENEMIES = {
  husk: { name: 'Ash Husk', weapon: 'Cinder claws', hp: 20, atk: 8, def: 2, spd: 5, mov: 4,
    range: [1, 1], magic: false, skill: null, xp: 34, color: '#8d8577',
    blurb: 'What is left of a keeper who let the light die.' },
  imp: { name: 'Cinder Imp', weapon: 'Ember spit', hp: 16, atk: 9, def: 1, spd: 8, mov: 5,
    range: [2, 2], magic: true, skill: null, xp: 38, color: '#e07a3f',
    blurb: 'Spits embers from exactly two tiles. Corner it.' },
  brute: { name: 'Gloam Brute', weapon: 'Ruin maul', hp: 30, atk: 11, def: 5, spd: 3, mov: 3,
    range: [1, 1], magic: false, skill: null, xp: 55, color: '#6b705c',
    blurb: 'Slow, armoured, and it hits like a falling wall.' },
  wraith: { name: 'Pale Wraith', weapon: 'Grave chill', hp: 19, atk: 9, def: 1, spd: 10, mov: 6,
    range: [1, 1], magic: true, skill: 'graveChill', xp: 48, color: '#b8c4d4',
    blurb: 'Drifts over the pines. Its touch slows the blood.' },
  regent: { name: 'Vesskar, Ashen Regent', weapon: 'Sceptre of Cinders', hp: 40, atk: 12, def: 4,
    spd: 7, mov: 4, range: [1, 2], magic: true, skill: 'cinderBreath', xp: 160, boss: true,
    color: '#c94f4f', blurb: 'He snuffed eight lanterns. He has come for the ninth.' },
};

// Three hand-designed maps, 12x8. Legend in TERRAIN above.
export const MAPS = [
  {
    id: 'emberfall', name: 'I. Emberfall Steps', objective: 'rout',
    objectiveText: 'Rout the ash spirits — defeat every enemy.',
    intro: 'Ash is falling on the lowest isle. Mira lights the first lantern and the husks come shuffling out of the pines.',
    rows: [
      '..F....F....',
      '.H...##...F.',
      '....F....H..',
      '..S......F..',
      '.....FF.....',
      '.F......##..',
      '....H...F...',
      '..F......S..',
    ],
    players: [[1, 3], [1, 4], [0, 2], [0, 5], [1, 6], [2, 5]],
    enemies: [
      ['husk', 8, 2], ['husk', 9, 4], ['imp', 10, 1], ['husk', 7, 5],
      ['imp', 10, 6], ['brute', 9, 3], ['wraith', 8, 6],
    ],
  },
  {
    id: 'skywater', name: 'II. The Skywater Crossing', objective: 'seize',
    objectiveText: 'Seize the Ninth Gate (end a turn on it) — or rout them all.',
    intro: 'One rope bridge over a river of cloud, and the gate the spirits mean to hold. Pell counts the planks twice.',
    rows: [
      '....WW..F...',
      '.F..WW....H.',
      '....WW.##...',
      '..H.BB...G..',
      '....WW..F...',
      '.S..WW......',
      '....WW.F..#.',
      '..F.WW....S.',
    ],
    players: [[1, 3], [2, 4], [0, 2], [0, 5], [1, 6], [2, 2]],
    enemies: [
      ['husk', 7, 3], ['imp', 9, 2], ['husk', 7, 5], ['brute', 9, 4],
      ['wraith', 10, 5], ['imp', 10, 1], ['husk', 8, 6],
    ],
    reinforcements: { turn: 5, list: [['wraith', 11, 0], ['husk', 11, 7]] },
  },
  {
    id: 'ninth', name: 'III. The Ninth Lantern', objective: 'boss',
    objectiveText: 'Defeat Vesskar, the Ashen Regent, before the ninth lantern dies.',
    intro: 'The last lantern burns on the highest isle. Vesskar is already here, and he is smiling with somebody else\u2019s face.',
    rows: [
      '..F..##..F..',
      '.H...SS...H.',
      '....F..F....',
      '.#........#.',
      '....H..H....',
      '..F......F..',
      '.H...##...H.',
      '....F..F....',
    ],
    players: [[5, 7], [4, 6], [3, 7], [7, 7], [6, 7], [8, 6]],
    enemies: [
      ['regent', 6, 2], ['brute', 4, 2], ['brute', 7, 2], ['imp', 2, 1],
      ['imp', 9, 1], ['wraith', 3, 3], ['wraith', 8, 3],
    ],
  },
];

export const BOARD_W = 12;
export const BOARD_H = 8;
export const STATUS_INFO = {
  burn: { name: 'Burning', color: '#ef7d3c', note: 'Loses 3 HP at the start of its side\u2019s phase (2 turns).' },
  poison: { name: 'Poisoned', color: '#9bc53d', note: 'Loses 2 HP at the start of its side\u2019s phase (3 turns).' },
  slow: { name: 'Slowed', color: '#7fc8bc', note: 'Move −2 for 1 turn.' },
};
