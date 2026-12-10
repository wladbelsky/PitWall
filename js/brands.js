'use strict';
/* ===== Companies of this world: all invented =====
   Pure. On the boards round the track, the sponsors a team signs, the names on the cars. `L` the logo (js/logos.js): [a mark of
   LOGO.M, a style: 0 the name alone, 1 a bar under it, 2 a frame, 3 a square after it]; `ac` the mark's colour where it is not fg;
   `face` a lettering (LOGO.FACE). The first 24 are the old ones (the user: theirs a logo too), then twelve more.            */
const BRANDS = [
  { name: 'KORVEXA', what: 'tyres', bg: 0xf2c21a, fg: 0x14161a, L: ['tyre', 0], face: 0 }, { name: 'OSTMERIN', what: 'bank', bg: 0x123a5e, fg: 0xf4f6f8, ac: 0xd9b45a, L: ['bank', 1], face: 2 },
  { name: 'VELDRANE', what: 'fuel', bg: 0xd0241f, fg: 0xffffff, ac: 0xffd21a, L: ['flame', 0], face: 1 }, { name: 'TANDRILO', what: 'tools', bg: 0x17191d, fg: 0xff7a1a, L: ['gear', 3], face: 0 },
  { name: 'PELLWICKE', what: 'watches', bg: 0x0f3d2e, fg: 0xe8d9a8, L: ['crown', 2], face: 2 }, { name: 'BRUMLOO', what: 'drinks', bg: 0x2f9be0, fg: 0xffffff, L: ['bubbles', 0], face: 3 },
  { name: 'NIMBRAQ', what: 'cloud', bg: 0xf4f6f8, fg: 0x2b4fd0, ac: 0x52b8f0, L: ['cloud', 1], face: 1 }, { name: 'QUARZELLO', what: 'optics', bg: 0xf4f6f8, fg: 0x17191d, ac: 0x2b9bd0, L: ['eye', 0], face: 2 },
  { name: 'DRAYVONT', what: 'oil', bg: 0x0d4f9e, fg: 0xffd21a, L: ['drop', 1], face: 1 }, { name: 'SOLVIKKO', what: 'energy', bg: 0xff8a1f, fg: 0x17191d, ac: 0xfff2c0, L: ['sun', 0], face: 0 },
  { name: 'MARROBEY', what: 'hotels', bg: 0x6a1f3c, fg: 0xf2e2cf, ac: 0xe0b45a, L: ['star', 2], face: 2 }, { name: 'FENNIKKO', what: 'phones', bg: 0x17191d, fg: 0x52e0c0, L: ['signal', 3], face: 3 },
  { name: 'RYDALINE', what: 'airline', bg: 0xf4f6f8, fg: 0xc01f34, ac: 0x123a6e, L: ['wing', 1], face: 1 }, { name: 'TORVANTE', what: 'brakes', bg: 0xb8141c, fg: 0xffffff, L: ['disc', 0], face: 1 },
  { name: 'GLIMWOODE', what: 'furniture', bg: 0x24583a, fg: 0xf4f6f8, ac: 0x9bd06a, L: ['leaf', 0], face: 3 }, { name: 'HEXLEIGH', what: 'insurance', bg: 0x3a2a6a, fg: 0xf4f6f8, ac: 0xb8a6f0, L: ['hex', 2], face: 2 },
  { name: 'ZUNDARRO', what: 'coffee', bg: 0x3a2217, fg: 0xf0c98a, L: ['bean', 3], face: 0 }, { name: 'ARKTIVVA', what: 'outdoor', bg: 0xf4f6f8, fg: 0x0f6b5a, L: ['mountain', 1], face: 0 },
  { name: 'PIXMOORE', what: 'games', bg: 0x7a1fd0, fg: 0xffffff, ac: 0x52e0c0, L: ['pad', 3], face: 3 }, { name: 'LUMBRIKA', what: 'building', bg: 0xe8e2d4, fg: 0xb8441f, ac: 0x24272c, L: ['blocks', 1], face: 0 },
  { name: 'CADENZZO', what: 'audio', bg: 0x17191d, fg: 0xf4f6f8, ac: 0xe0322a, L: ['eq', 0], face: 1 }, { name: 'WOLLSTRIM', what: 'electrics', bg: 0xffd21a, fg: 0x123a5e, L: ['bolt', 2], face: 0 },
  { name: 'YARRICKS', what: 'freight', bg: 0x1f6fb8, fg: 0xffffff, ac: 0xffd21a, L: ['arrows', 0], face: 1 }, { name: 'OLLIVERNE', what: 'food', bg: 0x7fb02a, fg: 0x14301a, ac: 0xf4f6f8, L: ['olive', 1], face: 3 },
  { name: 'AURELLIX', what: 'aerospace', bg: 0x0b1630, fg: 0xf4f6f8, ac: 0x52a8ff, L: ['orbit', 0], face: 1 }, { name: 'HALVORN', what: 'shipping', bg: 0xf4f6f8, fg: 0x0d3a6e, ac: 0xc8201c, L: ['anchor', 1], face: 2 },
  { name: 'NAVORRI', what: 'navigation', bg: 0x0f5a4c, fg: 0xf4f6f8, ac: 0xf0c040, L: ['compass', 3], face: 0 }, { name: 'SKJOLDEN', what: 'security', bg: 0x24272c, fg: 0xf4f6f8, ac: 0x3fa0e0, L: ['shield', 2], face: 0 },
  { name: 'GEMMARO', what: 'jewellery', bg: 0xf4f0e6, fg: 0x6a1f5c, ac: 0x2fa0c0, L: ['gem', 0], face: 2 }, { name: 'VORTELLA', what: 'cooling', bg: 0x5ec8e8, fg: 0x0b2a44, L: ['spiral', 1], face: 3 },
  { name: 'DELTRAQ', what: 'engineering', bg: 0xe0322a, fg: 0xffffff, ac: 0x17191d, L: ['delta', 3], face: 0 }, { name: 'CASKOVA', what: 'racewear', bg: 0x17191d, fg: 0xf4c534, L: ['helmet', 0], face: 1 },
  { name: 'VINDARRA', what: 'wine', bg: 0x4a1430, fg: 0xf2d9a8, ac: 0x9bd06a, L: ['grape', 2], face: 2 }, { name: 'AMPLOVA', what: 'charging', bg: 0x1fa86a, fg: 0xffffff, L: ['plug', 1], face: 3 },
  { name: 'FALDRIX', what: 'couriers', bg: 0xff7a1a, fg: 0x17191d, L: ['bird', 0], face: 1 }, { name: 'MAREVO', what: 'surfwear', bg: 0xf4f6f8, fg: 0x1f6fb8, ac: 0x2fc0c0, L: ['wave', 3], face: 1 },
  // the second of every trade (the user, 2026-12-10: one a trade was too few): a word of the trade and an ending of a name — no -O, not too far from what they do
  { name: 'GRIPMOOR', what: 'tyres', bg: 0x24272c, fg: 0xf4f6f8, ac: 0xff8a1f, L: ['tread', 1], face: 1 }, { name: 'MINTRIDGE', what: 'bank', bg: 0x0f5a4c, fg: 0xf4f0e6, ac: 0xd9b45a, L: ['coin', 0], face: 2 },
  { name: 'PETRAVALE', what: 'fuel', bg: 0x0d6b3a, fg: 0xffffff, ac: 0xffd21a, L: ['pump', 3], face: 0 }, { name: 'SPANNERWICK', what: 'tools', bg: 0xd0241f, fg: 0xffffff, L: ['wrench', 1], face: 3 },
  { name: 'TICKHURST', what: 'watches', bg: 0x0b1630, fg: 0xe8d9a8, ac: 0xc0c6cc, L: ['dial', 0], face: 2 }, { name: 'FIZZHOLM', what: 'drinks', bg: 0xe0457b, fg: 0xffffff, ac: 0xffd21a, L: ['bottle', 3], face: 3 },
  { name: 'BYTEMERE', what: 'cloud', bg: 0x123a5e, fg: 0xf4f6f8, ac: 0x52e0c0, L: ['server', 0], face: 0 }, { name: 'PRISMDALE', what: 'optics', bg: 0x3a2a6a, fg: 0xf4f6f8, ac: 0x52e0c0, L: ['prism', 3], face: 0 },
  { name: 'SLICKMOOR', what: 'oil', bg: 0xf2c21a, fg: 0x17191d, L: ['oilcan', 2], face: 0 }, { name: 'BRIGHTHOLM', what: 'energy', bg: 0xf4f6f8, fg: 0x1f6fb8, ac: 0x7fb02a, L: ['turbine', 1], face: 3 },
  { name: 'STAYFORD', what: 'hotels', bg: 0x0f3d2e, fg: 0xf2e2cf, ac: 0xe0b45a, L: ['key', 0], face: 2 }, { name: 'VOXHAVEN', what: 'phones', bg: 0x7a1fd0, fg: 0xffffff, ac: 0xffd21a, L: ['phone', 1], face: 3 },
  { name: 'CLOUDWING', what: 'airline', bg: 0x2f9be0, fg: 0xffffff, L: ['plane', 0], face: 1 }, { name: 'HALTWICK', what: 'brakes', bg: 0xf4f6f8, fg: 0x17191d, ac: 0xe0322a, L: ['caliper', 2], face: 0 },
  { name: 'TIMBERLY', what: 'furniture', bg: 0x5a3a1f, fg: 0xf2e2cf, ac: 0xe0b45a, L: ['drawers', 2], face: 2 }, { name: 'SAFEMERE', what: 'insurance', bg: 0xf4f6f8, fg: 0x123a6e, ac: 0xe0322a, L: ['umbrella', 0], face: 0 },
  { name: 'BEANHOLM', what: 'coffee', bg: 0xf2e2cf, fg: 0x3a2217, ac: 0x8a4a2a, L: ['cup', 1], face: 1 }, { name: 'TRAILCREST', what: 'outdoor', bg: 0x24583a, fg: 0xf4f6f8, ac: 0xf0c040, L: ['tent', 3], face: 0 },
  { name: 'QUESTFIELD', what: 'games', bg: 0x17191d, fg: 0x52e0c0, ac: 0xe0322a, L: ['joystick', 0], face: 1 }, { name: 'BEAMSTEAD', what: 'building', bg: 0xff8a1f, fg: 0x17191d, L: ['beam', 1], face: 0 },
  { name: 'TONEBRIDGE', what: 'audio', bg: 0xf4f6f8, fg: 0x17191d, ac: 0x7a1fd0, L: ['speaker', 1], face: 1 }, { name: 'SPARKWELL', what: 'electrics', bg: 0x17191d, fg: 0xffd21a, L: ['bulb', 0], face: 3 },
  { name: 'HAULSTONE', what: 'freight', bg: 0x24583a, fg: 0xffffff, ac: 0xf0c040, L: ['container', 0], face: 0 }, { name: 'BUNLEY', what: 'fast food', bg: 0x8a1f24, fg: 0xfff2c0, ac: 0xf2b31f, L: ['burger', 0], face: 0 },
  { name: 'ASTRAVALE', what: 'aerospace', bg: 0xf4f6f8, fg: 0x0b1630, ac: 0xe0322a, L: ['rocket', 3], face: 1 }, { name: 'KEELHAVEN', what: 'shipping', bg: 0x0f5a4c, fg: 0xf4f6f8, ac: 0xf0c040, L: ['helm', 1], face: 2 },
  { name: 'WAYCREST', what: 'navigation', bg: 0xe0322a, fg: 0xffffff, L: ['pin', 1], face: 3 }, { name: 'WATCHDOG', what: 'security', bg: 0xf4f6f8, fg: 0x17191d, ac: 0xe0322a, L: ['cctv', 3], face: 0 },
  { name: 'GOLDHURST', what: 'jewellery', bg: 0x17191d, fg: 0xe0b45a, L: ['ring', 2], face: 2 }, { name: 'FROSTWICK', what: 'cooling', bg: 0xf4f6f8, fg: 0x1f6fb8, ac: 0x5ec8e8, L: ['flake', 0], face: 1 },
  { name: 'FORGEWELL', what: 'engineering', bg: 0x24272c, fg: 0xff8a1f, ac: 0xf4f6f8, L: ['anvil', 1], face: 0 }, { name: 'SLIPSTEAD', what: 'racewear', bg: 0xe0322a, fg: 0xffffff, ac: 0x17191d, L: ['glove', 0], face: 1 },
  { name: 'CORKSBY', what: 'wine', bg: 0x7a1f2e, fg: 0xf2e2cf, ac: 0xe0b45a, L: ['corkscrew', 1], face: 1 }, { name: 'AMPWORTH', what: 'charging', bg: 0x123a5e, fg: 0xffffff, ac: 0x52e0c0, L: ['battery', 0], face: 3 },
  { name: 'DASHBY', what: 'couriers', bg: 0xffd21a, fg: 0xc01f34, L: ['parcel', 0], face: 1 }, { name: 'TIDECREST', what: 'surfwear', bg: 0x2fc0c0, fg: 0x0b2a44, ac: 0xff7a1a, L: ['board', 1], face: 0 },
];
/* the series everybody races in: its name and its two partners (BRANDS) are on the number plate of every car */
const SERIES = { name: 'ORBENTA GT', bg: 0x14161a, fg: 0xffffff, mark: 0xe0301e, by: [0, 2] };
