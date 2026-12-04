'use strict';
/* ===== Companies of this world: all invented =====
   Pure. On the boards round the track now; later the sponsors a team signs and the names on its cars. `mark` a simple logo
   (0 none, 1 disc, 2 bars, 3 chevron, 4 square, 5 ring), `face` a lettering (KIT.atlas).                               */
const BRANDS = [
  { name: 'KORVEXA', what: 'tyres', bg: 0xf2c21a, fg: 0x14161a, mark: 5, face: 0 }, { name: 'OSTMERIN', what: 'bank', bg: 0x123a5e, fg: 0xf4f6f8, mark: 4, face: 2 },
  { name: 'VELDRANE', what: 'fuel', bg: 0xd0241f, fg: 0xffffff, mark: 3, face: 1 }, { name: 'TANDRILO', what: 'tools', bg: 0x17191d, fg: 0xff7a1a, mark: 2, face: 0 },
  { name: 'PELLWICKE', what: 'watches', bg: 0x0f3d2e, fg: 0xe8d9a8, mark: 1, face: 2 }, { name: 'BRUMLOO', what: 'drinks', bg: 0x2f9be0, fg: 0xffffff, mark: 1, face: 3 },
  { name: 'NIMBRAQ', what: 'cloud', bg: 0xf4f6f8, fg: 0x2b4fd0, mark: 5, face: 1 }, { name: 'QUARZELLO', what: 'optics', bg: 0xf4f6f8, fg: 0x17191d, mark: 1, face: 2 },
  { name: 'DRAYVONT', what: 'oil', bg: 0x0d4f9e, fg: 0xffd21a, mark: 2, face: 1 }, { name: 'SOLVIKKO', what: 'energy', bg: 0xff8a1f, fg: 0x17191d, mark: 1, face: 0 },
  { name: 'MARROBEY', what: 'hotels', bg: 0x6a1f3c, fg: 0xf2e2cf, mark: 0, face: 2 }, { name: 'FENNIKKO', what: 'phones', bg: 0x17191d, fg: 0x52e0c0, mark: 4, face: 3 },
  { name: 'RYDALINE', what: 'airline', bg: 0xf4f6f8, fg: 0xc01f34, mark: 3, face: 1 }, { name: 'TORVANTE', what: 'brakes', bg: 0xb8141c, fg: 0xffffff, mark: 0, face: 1 },
  { name: 'GLIMWOODE', what: 'furniture', bg: 0x24583a, fg: 0xf4f6f8, mark: 2, face: 3 }, { name: 'HEXLEIGH', what: 'insurance', bg: 0x3a2a6a, fg: 0xf4f6f8, mark: 4, face: 2 },
  { name: 'ZUNDARRO', what: 'coffee', bg: 0x3a2217, fg: 0xf0c98a, mark: 1, face: 0 }, { name: 'ARKTIVVA', what: 'outdoor', bg: 0xf4f6f8, fg: 0x0f6b5a, mark: 3, face: 0 },
  { name: 'PIXMOORE', what: 'games', bg: 0x7a1fd0, fg: 0xffffff, mark: 4, face: 3 }, { name: 'LUMBRIKA', what: 'building', bg: 0xe8e2d4, fg: 0xb8441f, mark: 4, face: 0 },
  { name: 'CADENZZO', what: 'audio', bg: 0x17191d, fg: 0xf4f6f8, mark: 2, face: 1 }, { name: 'WOLLSTRIM', what: 'electrics', bg: 0xffd21a, fg: 0x123a5e, mark: 3, face: 0 },
  { name: 'YARRICKS', what: 'freight', bg: 0x1f6fb8, fg: 0xffffff, mark: 3, face: 1 }, { name: 'OLLIVERNE', what: 'food', bg: 0x7fb02a, fg: 0x14301a, mark: 1, face: 3 }
];
/* the series everybody races in: its name and its two partners (BRANDS) are on the number plate of every car */
const SERIES = { name: 'ORBENTA GT', bg: 0x14161a, fg: 0xffffff, mark: 0xe0301e, by: [0, 2] };
