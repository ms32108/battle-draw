/* Battle Draw v2 – roster, stats and terrain definitions (aligned with the web game) */
(function () {
  'use strict';

  var CATS = [
    { id: 'army',      name: 'Army',     color: '#c6554b' },
    { id: 'creatures', name: 'Animals',  color: '#4f9a57' },
    { id: 'mythical',  name: 'Mythical', color: '#8657c9' },
    { id: 'terrain',   name: 'Terrain',  color: '#8a6a45' }
  ];

  /* World radius includes the 1.1x view scale used by the web game. */
  var UNITS = {
    /* ------------------------------ ARMY ------------------------------ */
    soldier: {
      id: 'soldier', name: 'Soldier', cat: 'army', kind: 'unit', ai: 'rifle',
      brushSpacing: 21.12, color: '#3a6ed8', r: 9.5, hp: 100, mass: 1,
      walk: 106, run: 152, accel: 780, strength: 0.6, sight: 360, keep: 110,
      range: 235, cd: 0.62, dmg: 9, proj: 'bullet', projSpeed: 760, iceGrip: 0.15, flammability: 0.3
    },
    flamethrower: {
      id: 'flamethrower', name: 'Flamethrower', cat: 'army', kind: 'unit', ai: 'flame',
      brushSpacing: 21.12, color: '#2c2d33', r: 9.5, hp: 100, mass: 1.1,
      walk: 99, run: 145, accel: 720, strength: 0.9, sight: 260, keep: 55,
      range: 108, cone: 0.52, dps: 30, cd: 0.12, iceGrip: 0.15, flammability: 0
    },
    sniper: {
      id: 'sniper', name: 'Sniper', cat: 'army', kind: 'unit', ai: 'sniper',
      brushSpacing: 21.12, color: '#b8a06c', r: 9.5, hp: 80, mass: 1,
      walk: 73, run: 112, accel: 480, strength: 0.5, sight: 480, keep: 250,
      range: 440, cd: 3.0, dmg: 70, proj: 'bullet', projSpeed: 2600, iceGrip: 0.15, flammability: 0.3
    },
    roman: {
      id: 'roman', name: 'Roman', cat: 'army', kind: 'unit', ai: 'roman',
      brushSpacing: 18.98, color: '#bd282d', r: 9.5, hp: 130, mass: 1.4,
      walk: 59, run: 119, accel: 360, strength: 0.9, sight: 330, keep: 0,
      range: 28, cd: 0.75, dmg: 12.5, shield: 0.45, pilumDmg: 26, pilumRange: 155,
      iceGrip: 0.15, flammability: 0.25
    },
    grenadier: {
      id: 'grenadier', name: 'Grenadier', cat: 'army', kind: 'unit', ai: 'grenade',
      brushSpacing: 21.12, color: '#60acb2', r: 9.5, hp: 100, mass: 1,
      walk: 92, run: 145, accel: 660, strength: 0.7, sight: 360, keep: 135,
      range: 215, minRange: 95, cd: 3.0, dmg: 66, splash: 52, projSpeed: 260,
      iceGrip: 0.15, flammability: 0.3
    },
    archer: {
      id: 'archer', name: 'Archer', cat: 'army', kind: 'unit', ai: 'arrow',
      brushSpacing: 21.12, color: '#ab87c4', r: 9.5, hp: 80, mass: 1,
      walk: 99, run: 145, accel: 700, strength: 0.55, sight: 400, keep: 175,
      range: 250, cd: 1.15, dmg: 9, proj: 'arrow', projSpeed: 430, iceGrip: 0.15, flammability: 0.35
    },
    cavalry: {
      id: 'cavalry', name: 'Cavalry', cat: 'army', kind: 'unit', ai: 'cavalry',
      brushSpacing: 34, color: '#8a5fb8', r: 14.8, hp: 200, mass: 4.5,
      walk: 82, run: 200, maxSpeed: 330, accel: 340, turn: 2.2, strength: 1.8, sight: 400,
      keep: 0, range: 38, cd: 0.8, dmg: 22, chargeBonus: 1.5, knock: 170,
      iceGrip: 0.05, flammability: 0.4
    },
    ninja: {
      id: 'ninja', name: 'Ninja', cat: 'army', kind: 'unit', ai: 'ninja',
      brushSpacing: 21.12, color: '#383a48', r: 9, hp: 55, mass: 0.85,
      walk: 121, run: 215, accel: 1200, strength: 0.8, sight: 400, keep: 0,
      range: 26, cd: 0.42, dmg: 10, starDmg: 7, starCd: 1.0, starRange: 165,
      evade: 0.15, iceGrip: 0.15, flammability: 0.35
    },

    /* ---------------------------- ANIMALS ----------------------------- */
    boar: {
      id: 'boar', name: 'Boar', cat: 'creatures', kind: 'unit', ai: 'boar',
      brushSpacing: 38.4, color: '#906241', r: 14.8, hp: 260, mass: 4,
      walk: 24, run: 175, maxSpeed: 290, accel: 270, turn: 1.6, strength: 1.0, sight: 420,
      keep: 0, range: 34, cd: 0.75, dmg: 13, chargeBonus: 1.6, knock: 200,
      iceGrip: 0.15, flammability: 0.9
    },
    rat: {
      id: 'rat', name: 'Rat', cat: 'creatures', kind: 'unit', ai: 'rat',
      brushSpacing: 11, color: '#7c7068', r: 5.1, hp: 22, mass: 0.3,
      walk: 66, run: 132, accel: 700, strength: 0.25, sight: 300, keep: 0,
      range: 16, cd: 0.42, dmg: 3.4, plague: 7, swims: true, iceGrip: 0.15, flammability: 1
    },
    ant: {
      id: 'ant', name: 'Ant', cat: 'creatures', kind: 'unit', ai: 'ant',
      brushSpacing: 14, color: '#963a28', r: 5.7, hp: 30, mass: 0.6,
      walk: 53, run: 110, accel: 600, strength: 0.3, sight: 230, keep: 0,
      range: 16, cd: 0.5, dmg: 4.2, swims: true, iceGrip: 0.15, flammability: 0.8
    },
    ape: {
      id: 'ape', name: 'Ape', cat: 'creatures', kind: 'unit', ai: 'ape',
      brushSpacing: 28, color: '#8b8a96', r: 14.8, hp: 210, mass: 2.2,
      walk: 99, run: 204, accel: 900, strength: 1.6, sight: 360, keep: 0,
      range: 32, cd: 0.75, dmg: 22, rockDmg: 16, rockCd: 2.6, rockRange: 200,
      iceGrip: 1, flammability: 0.7
    },
    alligator: {
      id: 'alligator', name: 'Alligator', cat: 'creatures', kind: 'unit', ai: 'gator',
      brushSpacing: 50, color: '#5c743e', r: 16.5, hp: 380, mass: 3,
      walk: 37, run: 150, lungeSpeed: 210, accel: 700, strength: 1.7, sight: 300, keep: 0,
      range: 34, cd: 0.75, dmg: 24, swims: true, waterSpeed: 1.25,
      iceGrip: 0.15, flammability: 0.2
    },
    piranha: {
      id: 'piranha', name: 'Piranha', cat: 'creatures', kind: 'unit', ai: 'piranha',
      brushSpacing: 9, color: '#808a96', r: 4.6, hp: 18, mass: 0.3,
      walk: 24, run: 165, accel: 600, strength: 0.3, sight: 240, keep: 0,
      range: 15, cd: 0.28, dmg: 4.5, aquatic: true, swims: true, waterSpeed: 1.35,
      iceGrip: 0.15, flammability: 0
    },
    snake: {
      id: 'snake', name: 'Snake', cat: 'creatures', kind: 'unit', ai: 'snake',
      brushSpacing: 38, color: '#8fa25f', r: 6, hp: 70, mass: 0.8,
      walk: 69, run: 174, accel: 750, strength: 0.7, sight: 360, keep: 0,
      range: 24, cd: 0.6, dmg: 9, poison: 4, swims: true, iceGrip: 0.15, flammability: 0.5
    },
    cheetah: {
      id: 'cheetah', name: 'Cheetah', cat: 'creatures', kind: 'unit', ai: 'cheetah',
      brushSpacing: 38.6, color: '#e2ac4a', r: 14, hp: 170, mass: 1.6,
      walk: 52, run: 360, accel: 950, turn: 4, strength: 0.9, sight: 480, keep: 0,
      range: 30, cd: 0.5, dmg: 13, stalk: 210, iceGrip: 0.6, flammability: 0.7
    },

    /* ---------------------------- MYTHICAL ---------------------------- */
    zombie: {
      id: 'zombie', name: 'Zombie', cat: 'mythical', kind: 'unit', ai: 'zombie',
      brushSpacing: 21.12, color: '#6a9658', r: 9.5, hp: 160, mass: 1,
      walk: 72, run: 185, accel: 330, strength: 0.5, sight: 300, keep: 0,
      range: 26, cd: 0.85, dmg: 8.5, infect: true, undead: true, faction: 'undead',
      iceGrip: 0.15, flammability: 0.6
    },
    slime: {
      id: 'slime', name: 'Slime', cat: 'mythical', kind: 'unit', ai: 'slime',
      brushSpacing: 32, color: '#ec68a8', r: 14.3, hp: 220, mass: 2,
      walk: 60, run: 185, accel: 1400, strength: 0.8, sight: 300, keep: 0,
      range: 32, cd: 0.8, dmg: 11, split: true, iceGrip: 0.15, flammability: 0.15
    },
    mage: {
      id: 'mage', name: 'Mage', cat: 'mythical', kind: 'unit', ai: 'mage',
      brushSpacing: 22, color: '#9642b0', r: 9.5, hp: 75, mass: 1,
      walk: 66, run: 121, accel: 500, strength: 0.9, sight: 360, keep: 185,
      range: 280, cd: 1.9, dmg: 26, splash: 38, projSpeed: 260,
      iceGrip: 0.15, flammability: 0.35
    },
    giant: {
      id: 'giant', name: 'Giant', cat: 'mythical', kind: 'unit', ai: 'giant',
      brushSpacing: 52, color: '#d69884', r: 21, hp: 2200, mass: 12,
      walk: 51, run: 82, accel: 220, strength: 6, sight: 340, keep: 0,
      range: 48, cd: 1.45, dmg: 72, splash: 74, knock: 230, breaksWalls: true,
      iceGrip: 1, flammability: 0.3
    },
    dragon: {
      id: 'dragon', name: 'Dragon', cat: 'mythical', kind: 'unit', ai: 'dragon',
      brushSpacing: 85, color: '#a8342e', r: 21, hp: 2600, mass: 14,
      walk: 42, run: 94, accel: 260, strength: 7, sight: 400, keep: 95,
      range: 165, cone: 0.46, dps: 58, biteDmg: 80, biteCd: 1.2, flying: true,
      fireImmune: true, iceGrip: 1, flammability: 0
    },
    necromancer: {
      id: 'necromancer', name: 'Necromancer', cat: 'mythical', kind: 'unit', ai: 'necro',
      brushSpacing: 22, color: '#3a284e', r: 9.5, hp: 60, mass: 1,
      walk: 55, run: 110, accel: 450, strength: 0.3, sight: 330, keep: 220,
      range: 230, cd: 1.1, dmg: 8, raiseCd: 3.4, raiseRange: 460,
      proj: 'bone', projSpeed: 380, iceGrip: 0.15, flammability: 0.5
    },
    yeti: {
      id: 'yeti', name: 'Yeti', cat: 'mythical', kind: 'unit', ai: 'yeti',
      brushSpacing: 30, color: '#608cc8', r: 15.4, hp: 340, mass: 3,
      walk: 77, run: 165, accel: 700, strength: 1.8, sight: 370, keep: 0,
      range: 34, cd: 0.8, dmg: 25, knock: 140, iceGrip: 1, fireImmune: 'lava',
      iceImmune: true, flammability: 0.5
    },

    /* ----------------------------- PROPS ------------------------------ */
    barrel: {
      id: 'barrel', name: 'Barrel', cat: 'terrain', kind: 'unit', ai: 'barrel', prop: true,
      brushSpacing: 19, color: '#c8342a', r: 9.9, hp: 45, mass: 40,
      walk: 0, run: 0, accel: 0, sight: 0, explode: 58, explodeDmg: 85, knock: 260,
      iceGrip: 0.15, flammability: 0.9, hideCount: true
    },
    tree: {
      id: 'tree', name: 'Tree', cat: 'terrain', kind: 'unit', ai: 'tree', prop: true,
      brushSpacing: 30, color: '#549246', r: 8, hp: 700, mass: 999,
      walk: 0, run: 0, accel: 0, sight: 0, flammable: true,
      iceGrip: 1, flammability: 0.45, hideCount: true
    },
    anthill: {
      id: 'anthill', name: 'Anthill', cat: 'ant', kind: 'unit', ai: 'anthill', prop: true, hidden: true,
      brushSpacing: 40, color: '#a87c54', r: 9.5, hp: 150, mass: 999,
      walk: 0, run: 0, accel: 0, sight: 0, spawnCd: 1.7, maxAnts: 14,
      iceGrip: 1, flammability: 0.35, hideCount: true, faction: 'ant'
    },

    /* --------------------------- TERRAIN TOOLS ------------------------ */
    wall:  { id: 'wall',  name: 'Wall',  cat: 'terrain', kind: 'terrain', ttype: 'wall',  brushSpacing: 16, color: '#666462' },
    water: { id: 'water', name: 'Water', cat: 'terrain', kind: 'terrain', ttype: 'water', brushSpacing: 16, color: '#4a96d6' },
    ice:   { id: 'ice',   name: 'Ice',   cat: 'terrain', kind: 'terrain', ttype: 'ice',   brushSpacing: 16, color: '#96cdeb' },
    lava:  { id: 'lava',  name: 'Lava',  cat: 'terrain', kind: 'terrain', ttype: 'lava',  brushSpacing: 16, color: '#ec601c' },
    mines: { id: 'mines', name: 'Mines', cat: 'terrain', kind: 'terrain', ttype: 'mines', brushSpacing: 26, color: '#606846' },
    peel:  { id: 'peel',  name: 'Banana Peel', cat: 'terrain', kind: 'terrain', ttype: 'peel', brushSpacing: 34, color: '#fadb1a' }
  };

  var ORDER = [
    'soldier', 'flamethrower', 'sniper', 'roman', 'grenadier', 'archer', 'cavalry', 'ninja',
    'boar', 'rat', 'ant', 'ape', 'alligator', 'piranha', 'snake', 'cheetah',
    'zombie', 'slime', 'mage', 'giant', 'dragon', 'necromancer', 'yeti',
    'wall', 'water', 'ice', 'lava', 'mines', 'peel', 'barrel', 'tree'
  ];

  /* Factions used in free-for-all. Types not listed fight as their own faction;
     every zombie variant joins the undead. */
  var FACTION_NAMES = {
    undead: 'Undead', ant: 'Ants', soldier: 'Soldiers', flamethrower: 'Flamethrowers',
    sniper: 'Snipers', roman: 'Romans', grenadier: 'Grenadiers', archer: 'Archers',
    cavalry: 'Cavalry', ninja: 'Ninjas', boar: 'Boars', rat: 'Rats', ape: 'Apes',
    alligator: 'Alligators', piranha: 'Piranhas', snake: 'Snakes', cheetah: 'Cheetahs',
    slime: 'Slimes', mage: 'Mages', giant: 'Giants', dragon: 'Dragons',
    necromancer: 'Necromancers', yeti: 'Yetis'
  };

  var PLURAL = {
    soldier: 'Soldiers', flamethrower: 'Flamethrowers', sniper: 'Snipers', roman: 'Romans',
    grenadier: 'Grenadiers', archer: 'Archers', cavalry: 'Cavalry', ninja: 'Ninjas',
    boar: 'Boars', rat: 'Rats', ant: 'Ants', ape: 'Apes', alligator: 'Alligators',
    piranha: 'Piranhas', snake: 'Snakes', cheetah: 'Cheetahs', zombie: 'Zombies',
    slime: 'Slimes', mage: 'Mages', giant: 'Giants', dragon: 'Dragons',
    necromancer: 'Necromancers', yeti: 'Yetis', undead: 'Undead'
  };

  window.BD_DATA = {
    CATS: CATS, UNITS: UNITS, ORDER: ORDER,
    FACTION_NAMES: FACTION_NAMES, PLURAL: PLURAL,
    TEAM_COLORS: ['#f74444', '#4580f7'],
    TEAM_NAMES: ['Red team', 'Blue team']
  };
})();
