/* Battle Draw – unit & terrain definitions */
(function () {
  'use strict';

  var CATS = [
    { id: 'army',     name: 'Army',     color: '#c6554b' },
    { id: 'animals',  name: 'Animals',  color: '#4f9a57' },
    { id: 'mythical', name: 'Mythical', color: '#8657c9' },
    { id: 'terrain',  name: 'Terrain',  color: '#8a6a45' }
  ];

  /* attack types:
     slash, stab, arrow, sniper, bomb, flame, pilum, orb, breath, sweep, bite, claw */
  var UNITS = {
    /* ---------------- ARMY ---------------- */
    soldier: {
      id: 'soldier', name: 'Soldier', cat: 'army', kind: 'unit',
      hp: 62, dmg: 11, range: 34, cd: 0.78, speed: 46, r: 11,
      attack: 'slash', keep: 0, color: '#7f8da3', body: '#6f87b5', trim: '#c9d2de'
    },
    archer: {
      id: 'archer', name: 'Archer', cat: 'army', kind: 'unit',
      hp: 40, dmg: 10, range: 185, cd: 1.15, speed: 42, r: 10,
      attack: 'arrow', keep: 82, projSpeed: 330, color: '#5f9e63', body: '#4f8f58', trim: '#e7d9a8'
    },
    sniper: {
      id: 'sniper', name: 'Sniper', cat: 'army', kind: 'unit',
      hp: 32, dmg: 26, range: 330, cd: 3.3, speed: 36, r: 10,
      attack: 'sniper', keep: 140, projSpeed: 950, color: '#3f7f8c', body: '#3d6b64', trim: '#23302e'
    },
    grenadier: {
      id: 'grenadier', name: 'Grenadier', cat: 'army', kind: 'unit',
      hp: 60, dmg: 28, range: 180, cd: 2.3, speed: 38, r: 11,
      attack: 'bomb', keep: 105, projSpeed: 230, splash: 44, color: '#c07a3a', body: '#8a6a3f', trim: '#e2b24c'
    },
    flamethrower: {
      id: 'flamethrower', name: 'Flamer', cat: 'army', kind: 'unit',
      hp: 64, dmg: 5, range: 92, cd: 0.14, speed: 36, r: 11,
      attack: 'flame', keep: 52, color: '#e0662f', body: '#7d4a34', trim: '#ff9b30'
    },
    roman: {
      id: 'roman', name: 'Roman', cat: 'army', kind: 'unit',
      hp: 74, dmg: 11, range: 36, cd: 0.82, speed: 44, r: 11,
      attack: 'slash', pilumDmg: 18, color: '#b23a3a', body: '#a83232', trim: '#e3c05a'
    },
    cavalry: {
      id: 'cavalry', name: 'Cavalry', cat: 'army', kind: 'unit',
      hp: 112, dmg: 16, range: 42, cd: 0.9, speed: 82, r: 15, space: 34,
      attack: 'stab', charge: 2.0, color: '#8a5fb8', body: '#6f4a9a', trim: '#d9c7ee'
    },
    ninja: {
      id: 'ninja', name: 'Ninja', cat: 'army', kind: 'unit',
      hp: 42, dmg: 12, range: 32, cd: 0.55, speed: 72, r: 10,
      attack: 'slash', dodge: 0.15, color: '#454b5c', body: '#2f3442', trim: '#e0544b'
    },
    knight: {
      id: 'knight', name: 'Knight', cat: 'army', kind: 'unit',
      hp: 100, dmg: 12, range: 36, cd: 0.85, speed: 38, r: 12,
      attack: 'slash', armor: 0.3, color: '#4f6fb8', body: '#4a67a8', trim: '#cfd8ea'
    },
    zombie: {
      id: 'zombie', name: 'Zombie', cat: 'army', kind: 'unit',
      hp: 46, dmg: 7, range: 30, cd: 1.05, speed: 27, r: 11,
      attack: 'claw', color: '#6e9c4c', body: '#7fa35a', trim: '#4d6b3c'
    },

    /* ---------------- ANIMALS ---------------- */
    wolf: {
      id: 'wolf', name: 'Wolf', cat: 'animals', kind: 'unit',
      hp: 36, dmg: 9, range: 28, cd: 0.55, speed: 86, r: 10,
      attack: 'bite', color: '#8f7a63', body: '#8b857c', trim: '#5a554f'
    },
    bear: {
      id: 'bear', name: 'Bear', cat: 'animals', kind: 'unit',
      hp: 165, dmg: 21, range: 38, cd: 1.15, speed: 48, r: 15, space: 36,
      attack: 'claw', knock: 150, splash: 34, color: '#8b5a35', body: '#8a5a36', trim: '#5f3c22'
    },
    eagle: {
      id: 'eagle', name: 'Eagle', cat: 'animals', kind: 'unit',
      hp: 36, dmg: 10, range: 30, cd: 0.55, speed: 92, r: 10,
      attack: 'claw', flying: true, dodge: 0.15, color: '#d8a52b', body: '#b3742a', trim: '#f4f1e6'
    },

    /* ---------------- MYTHICAL ---------------- */
    dragon: {
      id: 'dragon', name: 'Dragon', cat: 'mythical', kind: 'unit',
      hp: 240, dmg: 6, range: 112, cd: 0.2, speed: 56, r: 22, space: 74,
      attack: 'breath', keep: 72, flying: true, color: '#c93a3a', body: '#b63636', trim: '#f2b23a'
    },
    giant: {
      id: 'giant', name: 'Giant', cat: 'mythical', kind: 'unit',
      hp: 440, dmg: 42, range: 58, cd: 1.7, speed: 34, r: 24, space: 58,
      attack: 'sweep', splash: 62, knock: 230, color: '#7a7a86', body: '#8a7f72', trim: '#5b5148'
    },
    mage: {
      id: 'mage', name: 'Mage', cat: 'mythical', kind: 'unit',
      hp: 50, dmg: 18, range: 175, cd: 1.7, speed: 35, r: 11,
      attack: 'orb', keep: 100, projSpeed: 185, splash: 30, color: '#7a55d6', body: '#5e42a8', trim: '#ffd044'
    },
    ghost: {
      id: 'ghost', name: 'Ghost', cat: 'mythical', kind: 'unit',
      hp: 56, dmg: 12, range: 34, cd: 0.8, speed: 54, r: 11,
      attack: 'slash', dodge: 0.25, phasing: true, color: '#93b6c9', body: '#cfe3ee', trim: '#6f95aa'
    },

    /* ---------------- TERRAIN ---------------- */
    tree: {
      id: 'tree', name: 'Tree', cat: 'terrain', kind: 'terrain', type: 'tree',
      r: 17, blocksMove: true, blocksShot: false, hp: 0
    },
    rock: {
      id: 'rock', name: 'Rock', cat: 'terrain', kind: 'terrain', type: 'rock',
      r: 19, blocksMove: true, blocksShot: true, hp: 0
    },
    water: {
      id: 'water', name: 'Water', cat: 'terrain', kind: 'terrain', type: 'water',
      r: 27, blocksMove: true, blocksShot: false, hp: 0
    },
    lava: {
      id: 'lava', name: 'Lava', cat: 'terrain', kind: 'terrain', type: 'lava',
      r: 25, blocksMove: true, blocksShot: false, hp: 0, burn: 14
    }
  };

  var ORDER = [
    'soldier', 'archer', 'sniper', 'grenadier', 'flamethrower', 'roman', 'cavalry', 'ninja', 'knight', 'zombie',
    'wolf', 'bear', 'eagle',
    'dragon', 'giant', 'mage', 'ghost',
    'tree', 'rock', 'water', 'lava'
  ];

  window.BD_DATA = { CATS: CATS, UNITS: UNITS, ORDER: ORDER };
})();
