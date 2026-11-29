// SPANSMITH — configuration: view, materials, challenges, tuning.
// One clear job: every number the game balances on lives here.

export const VIEW = { w: 1280, h: 720 };
export const GRID = 20;
export const GRAVITY = 900; // px / s^2
export const VALLEY_FLOOR_Y = 700;

// Materials: cost is credits per pixel of beam. A beam breaks when its
// damage (accumulated while strain sits above 70% of breakStrain) passes 1.
export const MATERIALS = {
  wood: {
    key: 'wood', name: 'Wood', cost: 0.35, width: 7, radius: 3.5,
    stiffness: 1.0, breakStrain: 0.10, maxLen: 180,
    color: '#b07a3e', dark: '#7d5527', light: '#d9a55e',
  },
  steel: {
    key: 'steel', name: 'Steel', cost: 0.95, width: 5, radius: 2.5,
    stiffness: 1.0, breakStrain: 0.05, maxLen: 220,
    color: '#8b98ab', dark: '#5d6a7e', light: '#c3cedd',
  },
  rope: {
    key: 'rope', name: 'Rope', cost: 0.18, width: 3, radius: 1.5,
    stiffness: 1.0, breakStrain: 0.18, maxLen: 260, tensionOnly: true,
    color: '#d8c08a', dark: '#a68f57', light: '#efe0ae',
  },
};
export const MATERIAL_KEYS = ['wood', 'steel', 'rope'];

// Challenges: the gap widens, the truck gets heavier, the wind picks up.
export const LEVELS = [
  {
    id: 1, name: 'First Span', gap: [400, 700], budget: 650,
    truck: 'cart', wind: 0, deckY: 560,
    blurb: 'A light cart needs to cross. Wood will do — triangulate!',
    par: 420,
  },
  {
    id: 2, name: 'Heavy Haul', gap: [400, 800], budget: 950,
    truck: 'hauler', wind: 0, deckY: 560,
    blurb: 'A loaded hauler. Mix steel into the chords or it will sag.',
    par: 620,
  },
  {
    id: 3, name: 'The Long Haul', gap: [380, 860], budget: 1250,
    truck: 'rig', wind: 1, deckY: 560,
    blurb: '480 pixels of nothing, a heavy rig, and gusts. Build deep.',
    par: 850,
  },
];

// Deck level and cliff faces, shared by every challenge.
export const DECK_Y = 560;
export const PLATEAU_TOP = 560;

// Trucks: chassis size, wheel radius, drive force, cargo.
export const TRUCKS = {
  cart: { name: 'Cart', w: 74, h: 26, wheelR: 13, drive: 260, mass: 1.0, cargo: 0 },
  hauler: { name: 'Hauler', w: 92, h: 30, wheelR: 15, drive: 300, mass: 1.4, cargo: 1 },
  rig: { name: 'Rig', w: 108, h: 34, wheelR: 16, drive: 340, mass: 1.9, cargo: 2 },
};

export const FREEPLAY = {
  budget: Infinity,
  craneX: 980, craneY: 90, chainLen: 210, ballR: 26,
};
