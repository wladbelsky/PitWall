'use strict';
/* ===== Biomes: where a circuit lies =====
   Pure data, read by everything that makes or draws the land. A biome is a row here and nothing else; what it leaves out
   comes from BIOME0. Colours are sRGB hex.
     share  how much of the land is woods        up      above it the second tree (conifers…) takes over: low = mostly that one
     rough / hills  × the knolls and the horizon  ridge  0 round … 1 sharp mountains      mesa  m a step of terraced hills
     snow   m over the track where snow begins    farm   how much of the level open land is fields      crops their colours
     lakes  how many    sea true: one side is the sea    towns  villages on the map    style of the houses (js/town.js)    city  true: no villages, a city outside the loop (js/city.js)
     street true: a street circuit — paved verges, little room; with the sea: a quay and a harbour
     tall   × the towers    old  how much of the low city is old houses    lift  what the elevation dial spans    tilt  how much the land falls to the sea
     paint  colours striped over the asphalt run-off    pools  the share of yards with a pool
     mow    the mown strip beside the track 0..1  lone   how often a single tree stands in the open
     veg    [main tree, second tree, bush, lone tree] (js/plants.js)      wx  weather: how often each kind comes up
     rise   how soon the horizon's hills begin (× the map's half)    el  how steeply the whole-track view looks down    head  room over the track in that view, for what is worth seeing there (foot: under it)
     air    haze ×    sky  a tint of the horizon                                                                       */
const BIOME0 = {
  name: '', share: [0.34, 0.62], up: [0.3, 0.62], rough: 1, hills: 1, ridge: 0.25, mesa: 0, snow: 1e5, tuft: 1, soil: [1, 1], heat: 0.45,   // soil: how fast a car gathers its dust, its flies (SIM.soil); heat: how hot its days are, 0..1 (tyres wear faster: SIM.warm); tuft: how much grass in tufts its ground has (TERRAIN)
  farm: 0.5, lakes: [0, 2], sea: false, towns: [2, 4], style: 'gable', mow: 0.82, lone: 0.012, rise: 3.2, el: 36, head: 0, foot: 0, street: false, tall: 1, old: 1, lift: [0, 1], tilt: 0, paint: null, pools: 0, air: 1, sky: null,
  veg: ['oak', 'fir', 'bush', 'oak'], wx: { clear: 3, fair: 4, overcast: 2, rain: 2, storm: 0.5, fog: 0.7 },
  walls: [0xe9e2d2, 0xd9cfba, 0xc9b79a, 0xe4dccb], roofs: [0x8c4a34, 0x7a3f30, 0x5c4a42, 0x6a6460], crops: [0xa8964a, 0x5f7c36, 0x7c6142, 0xc4b046, 0x6d8440, 0x94884a],
  pal: { a: 0x5f7a35, b: 0x4c6a2f, dry: 0x8c8a4c, mown: 0x6f9040, wood: 0x2f3a1e, soil: 0x7a6748, gravel: 0xb9a684, tar: 0x55565a, rock: 0x7d776b, lane: 0x77736c, crown: [0x5d7a34, 0x6b8438, 0x4f6e30, 0x7a8a3c, 0x58752f], alt: [0x35502f, 0x3f5c36, 0x2e482c] }
};
const BIOMES = (() => {
  const B = {
    woods: { name: 'Temperate woods' },
    autumn: { soil: [0.9, 1.1], heat: 0.35, name: 'Autumn woods', share: [0.42, 0.66], up: [0.5, 0.75], wx: { clear: 3, fair: 3, overcast: 3, rain: 2, fog: 2 }, crops: [0x8a7440, 0x6d5338, 0x7d6a3e, 0x64743a, 0x9c7d3c],
      pal: { a: 0x77793a, b: 0x636a32, dry: 0xa08a4a, mown: 0x78903e, wood: 0x57401f, crown: [0xc87a2a, 0xd89a30, 0xa9501f, 0xb88a2c, 0x8c7c30, 0xc45e22] } },
    alpine: { soil: [0.7, 1.2], heat: 0.25, name: 'Alpine valley', share: [0.34, 0.5], up: [0.12, 0.28], rough: 1.45, hills: 1.75, ridge: 1, snow: 170, rise: 2.0, el: 17, head: 0.42, farm: 0.08, lakes: [1, 2], towns: [2, 3], style: 'chalet', lone: 0.008, air: 0.75, wx: { clear: 4, fair: 4, overcast: 2, rain: 1.5, storm: 0.5, fog: 1 },
      walls: [0xe8e0d0, 0x8a6a48, 0x7a5a3c, 0xd8ccb8], roofs: [0x4a3a30, 0x54483e, 0x3e3430],
      pal: { a: 0x5c8436, b: 0x4a7030, dry: 0x86944c, mown: 0x6c9440, wood: 0x2a3820, soil: 0x7c7058, rock: 0x8c8983, gravel: 0xb4aea2, crown: [0x5f8036, 0x527434, 0x6f8c3e], alt: [0x2c4630, 0x34523a, 0x263e2c] } },
    desert: { soil: [3, 0.5], heat: 1, name: 'Red desert', tuft: 0, share: [0.012, 0.03], up: [0.9, 0.95], rough: 1.1, hills: 1.9, ridge: 0.45, mesa: 52, rise: 1.9, el: 19, head: 0.34, farm: 0, lakes: [0, 0], towns: [1, 2], style: 'flat', mow: 0.35, lone: 0.03, air: 1.25, sky: 0xe6c8a0, veg: ['cactus', 'palm', 'shrub', 'cactus'], wx: { clear: 7, fair: 3, overcast: 0.6, storm: 0.3 },
      walls: [0xd2b48c, 0xc49a6c, 0xe0caa6, 0xb88a60], roofs: [0xb89870, 0xa88660],
      pal: { a: 0xc08f5c, b: 0xb07d4e, dry: 0xd0a670, mown: 0xb78a5a, wood: 0xa87a4c, soil: 0xa8683e, gravel: 0xdcc49c, tar: 0x5e5a56, rock: 0xa85a38, lane: 0xc7a67c, crown: [0x6a7c44, 0x5c7040], alt: [0x64803c, 0x74883e] } },
    med: { soil: [1.7, 1.3], heat: 0.8, name: 'Mediterranean hills', tuft: 0.6, el: 27, head: 0.12, share: [0.16, 0.3], up: [0.58, 0.7], rough: 1.1, hills: 1.25, ridge: 0.4, farm: 0.85, lakes: [0, 1], towns: [3, 5], lone: 0.02, air: 1.1, sky: 0xdcd2b8, veg: ['olive', 'cypress', 'shrub', 'umbrella'], wx: { clear: 6, fair: 4, overcast: 1, rain: 0.8, storm: 0.4 },
      walls: [0xecdcb8, 0xe2c89c, 0xd9b184, 0xf0e6d0], roofs: [0xb4603c, 0xa8542f, 0xc07048], crops: [0xb09a50, 0x75698e, 0x6f7c3c, 0xa07848, 0xc0aa58, 0x7a8446, 0xb0a058],
      pal: { a: 0x93924c, b: 0x7c8040, dry: 0xb8a260, mown: 0x82943f, wood: 0x6a6438, soil: 0xa06c42, gravel: 0xd0ba94, rock: 0xb0a48c, lane: 0xb8a482, crown: [0x96a46c, 0xa2ae78, 0x88985e], alt: [0x3c5a36, 0x46643c] } },
    coast: { soil: [1.1, 0.9], heat: 0.6, name: 'Sea coast', share: [0.2, 0.36], up: [0.5, 0.64], rough: 0.8, hills: 0.9, farm: 0.4, lakes: [0, 0], sea: true, el: 24, head: 0.2, towns: [3, 5], lone: 0.01, air: 1.15, veg: ['oak', 'umbrella', 'bush', 'palm'], wx: { clear: 4, fair: 5, overcast: 2, rain: 1.5, storm: 0.8, fog: 1 },
      walls: [0xf2eee4, 0xe8e6de, 0xd8e0e0, 0xf0e2c8], roofs: [0xb4643e, 0x4a6a86, 0x8c4a34],
      pal: { a: 0x708840, b: 0x5e7a38, dry: 0xa89c60, mown: 0x74963f, wood: 0x3c4624, soil: 0xa08a60, gravel: 0xd4c4a0, rock: 0xa09684, crown: [0x62803a, 0x728c40, 0x567638], alt: [0x46663a, 0x50703e] } },
    north: { soil: [0.6, 1.7], heat: 0.2, name: 'Northern lakes', share: [0.52, 0.7], up: [0.38, 0.52], rough: 0.75, hills: 0.7, farm: 0.15, lakes: [5, 8], el: 32, towns: [2, 4], style: 'chalet', air: 0.9, sky: 0xc8d4e0, veg: ['birch', 'fir', 'bush', 'birch'], wx: { clear: 3, fair: 3, overcast: 3, rain: 2, fog: 1.6 },
      walls: [0x9c3426, 0xa83c2a, 0xc8a040, 0xe0dcd0], roofs: [0x3c3c40, 0x4a4644],
      pal: { a: 0x5e7038, b: 0x4c6030, dry: 0x8a8450, mown: 0x6c8a40, wood: 0x35391e, soil: 0x6c604a, gravel: 0xa8a294, rock: 0x84847f, crown: [0x86984a, 0x94a24e, 0x78903f], alt: [0x2a4432, 0x324e3a, 0x243c2c] } },
    city: { soil: [0.5, 0.3], heat: 0.55, name: 'City park', city: true, share: [0.34, 0.46], up: [0.7, 0.85], rough: 0.35, hills: 0.5, farm: 0, lakes: [1, 2], towns: [0, 0], lone: 0.06, el: 22, head: 0.46, air: 1.5, sky: 0xc8ccd0, veg: ['oak', 'birch', 'bush', 'oak'],
      walls: [0xe6d8b8, 0xd9b98a, 0xc98a6a, 0xeee6d6, 0xb8705a, 0xd8cfc0, 0xe0c49a, 0xc4b8a8], roofs: [0x94503a, 0xa05c42, 0x6e4034, 0x56545a, 0x8a5440, 0x6c665e, 0x7c4a3a, 0x4c5058, 0x9a7a5c],
      pal: { a: 0x64843a, b: 0x587a36, dry: 0x7c8c48, mown: 0x6e943e, wood: 0x3c4826, lane: 0xc8b898, crown: [0x5d7a34, 0x6b8438, 0x4f6e30, 0x7a8a3c], alt: [0x7a9048, 0x869a4c] } },
    riviera: { soil: [0.6, 0.35], heat: 0.75, name: 'Riviera harbour', city: true, sea: true, street: true, share: [0.3, 0.4], up: [0.4, 0.6], rough: 0.8, hills: 2.5, ridge: 0.75, rise: 1.75, farm: 0, lakes: [0, 1], towns: [0, 0], lone: 0.05, el: 21, head: 0.46, foot: 0.2, tall: 0.42, lift: [0.35, 1], tilt: 1.5, pools: 0.12, air: 1.05, sky: 0xdcd8cc, veg: ['umbrella', 'palm', 'bush', 'palm'], wx: { clear: 6, fair: 4, overcast: 1, rain: 1, storm: 0.4 },
      walls: [0xf0d6a4, 0xe8b48c, 0xf4ead2, 0xe2a07c, 0xf6f0e0, 0xd8927a, 0xeccf8c, 0xe6c4b0, 0xc9d0c8], roofs: [0xb4603c, 0xa8542f, 0xc07048, 0x9c5238, 0xbc6a44],
      pal: { a: 0x6c8040, b: 0x5c7238, dry: 0xa89c60, mown: 0x9a978f, wood: 0x4a5028, soil: 0x9a8058, gravel: 0xd0c0a0, rock: 0xb0a690, lane: 0xc8b898, tar: 0x55565a, crown: [0x55703a, 0x4a6634, 0x64803e], alt: [0x587a3e, 0x66883f] } },
    marina: { soil: [0.8, 0.3], heat: 0.7, name: 'Marina bay', city: true, sea: true, street: true, share: [0.2, 0.28], up: [0.4, 0.6], rough: 0.12, hills: 0.3, farm: 0, lakes: [2, 3], towns: [0, 0], lone: 0.07, el: 25, head: 0.36, foot: 0.2, tall: 1.15, old: 0.3, lift: [0, 0.2], tilt: 0.3, pools: 0.62, air: 1.5, sky: 0xe2d2b4, paint: [0x2f86a8, 0xd2dade], veg: ['palm', 'palm', 'shrub', 'palm'], wx: { clear: 8, fair: 4, overcast: 0.6, storm: 0.2 },
      walls: [0xf4f1ea, 0xe8dcc4, 0xd8b88c, 0xf8f6f2, 0xc8a884, 0xbfd0d2, 0xe2c8a0], roofs: [0xb8805c, 0xc89870, 0xd8cdb8, 0x8c9aa0],
      pal: { a: 0x86a04e, b: 0x6f9040, dry: 0xc8b484, mown: 0xa8a49a, wood: 0x9a8a5c, soil: 0xbca27a, gravel: 0xdccaa8, rock: 0xb8a68a, lane: 0xd0c4ac, tar: 0x4e5054, crown: [0x5c7e3c, 0x6a8c44], alt: [0x5c7e3c, 0x709248] } }
  };
  for (const k in B) B[k] = Object.assign({}, BIOME0, B[k], { key: k, pal: Object.assign({}, BIOME0.pal, B[k].pal) });
  return B;
})();
const BIOME_KEYS = Object.keys(BIOMES);
