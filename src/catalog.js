// ParkPilot catalog: every buildable item and park goal in one place.

export const GRID_W = 22;
export const GRID_D = 22;
export const ENTRANCE_TILES = [
  { x: 10, z: 21 },
  { x: 11, z: 21 },
];
export const SEAT_Y = 0.1;
export const BULLDOZE = '__bulldoze__';

export const CATEGORIES = [
  { id: 'rides', label: 'Rides', icon: 'rides' },
  { id: 'shops', label: 'Shops', icon: 'shops' },
  { id: 'scenery', label: 'Scenery', icon: 'scenery' },
  { id: 'paths', label: 'Paths', icon: 'paths' },
];

/**
 * kind: ride | stall | decor | path
 * w/d: footprint in tiles before rotation
 * price: default ticket / item price (null for decor and paths)
 * value: how much guests think it is worth (used for their price limit)
 * serves: need satisfied by a shop
 * fun: how much boredom a ride removes
 * duration: seconds a guest stays on a ride
 * unlock: star rating needed (unlocks stay unlocked once reached)
 */
export const ITEMS = {
  // ---------------- Rides ----------------
  teacups: {
    id: 'teacups', kind: 'ride', name: 'Teacups', category: 'rides', icon: 'teacups', model: 'teacups',
    tagline: 'A dizzy little spin for all ages.', w: 2, d: 2, cost: 320, price: 2, value: 4,
    fun: 11, happiness: 8, duration: 7, appeal: 9, unlock: 0, accent: '#ff7eb6',
  },
  carousel: {
    id: 'carousel', kind: 'ride', name: 'Carousel', category: 'rides', icon: 'carousel', model: 'carousel',
    tagline: 'Painted horses and a jaunty tune.', w: 3, d: 3, cost: 420, price: 3, value: 5,
    fun: 14, happiness: 10, duration: 9, appeal: 12, unlock: 0, accent: '#ff9d45',
  },
  'coaster-mini': {
    id: 'coaster-mini', kind: 'ride', name: 'Mini Coaster', category: 'rides', icon: 'coaster-mini', model: 'coaster-mini',
    tagline: 'Big hills, tiny thrills.', w: 5, d: 4, cost: 1200, price: 6, value: 9,
    fun: 24, happiness: 15, duration: 10, appeal: 20, unlock: 0, accent: '#ff6b5e',
  },
  ferris: {
    id: 'ferris', kind: 'ride', name: 'Ferris Wheel', category: 'rides', icon: 'ferris', model: 'ferris',
    tagline: 'Slow spins and sky-high views.', w: 3, d: 3, cost: 1450, price: 5, value: 7,
    fun: 20, happiness: 13, duration: 12, appeal: 18, unlock: 1, accent: '#39a9c8',
  },
  swinger: {
    id: 'swinger', kind: 'ride', name: 'Wave Swinger', category: 'rides', icon: 'swinger', model: 'swinger',
    tagline: 'Chairs that fly out in a wide swirl.', w: 3, d: 3, cost: 950, price: 4, value: 6,
    fun: 18, happiness: 12, duration: 9, appeal: 15, unlock: 1.5, accent: '#f0b129',
  },
  'coaster-loop': {
    id: 'coaster-loop', kind: 'ride', name: 'Thunder Loop', category: 'rides', icon: 'coaster-loop', model: 'coaster-loop',
    tagline: 'A full loop for brave riders.', w: 6, d: 4, cost: 2600, price: 9, value: 11,
    fun: 34, happiness: 20, duration: 13, appeal: 27, unlock: 2, accent: '#4a8fe7',
  },
  droptower: {
    id: 'droptower', kind: 'ride', name: 'Drop Tower', category: 'rides', icon: 'droptower', model: 'droptower',
    tagline: 'Up slowly. Down very fast.', w: 2, d: 2, cost: 1900, price: 6, value: 8,
    fun: 25, happiness: 16, duration: 9, appeal: 17, unlock: 2.5, accent: '#7a6cf0',
  },

  // ---------------- Shops ----------------
  burger: {
    id: 'burger', kind: 'stall', name: 'Burger Bar', category: 'shops', icon: 'burger', model: 'burger',
    tagline: 'Hot burgers for hungry guests.', w: 1, d: 1, cost: 180, price: 4, value: 7,
    serves: 'food', happiness: 9, appeal: 5, unlock: 0, accent: '#ff7a45',
  },
  lemonade: {
    id: 'lemonade', kind: 'stall', name: 'Lemonade', category: 'shops', icon: 'lemonade', model: 'lemonade',
    tagline: 'Cold, sweet and refreshing.', w: 1, d: 1, cost: 120, price: 3, value: 6,
    serves: 'drink', happiness: 7, appeal: 4, unlock: 0, accent: '#e8a51b',
  },
  icecream: {
    id: 'icecream', kind: 'stall', name: 'Ice Cream', category: 'shops', icon: 'icecream', model: 'icecream',
    tagline: 'A scoop of happy on a cone.', w: 1, d: 1, cost: 150, price: 3, value: 7,
    serves: 'food', extra: 'sweet', happiness: 10, appeal: 5, unlock: 0, accent: '#ef6fa8',
  },
  gift: {
    id: 'gift', kind: 'stall', name: 'Gift Shop', category: 'shops', icon: 'gift', model: 'gift',
    tagline: 'Souvenirs guests love to take home.', w: 1, d: 1, cost: 240, price: 4, value: 7,
    serves: 'gift', happiness: 12, appeal: 6, unlock: 1, accent: '#886bea',
  },
  restroom: {
    id: 'restroom', kind: 'stall', name: 'Restroom', category: 'shops', icon: 'restroom', model: 'restroom',
    tagline: 'A little comfort goes a long way.', w: 1, d: 1, cost: 100, price: 1, value: 3,
    serves: 'bathroom', happiness: 4, appeal: 2, unlock: 0, accent: '#2ea1a8',
  },

  // ---------------- Scenery ----------------
  tree: {
    id: 'tree', kind: 'decor', name: 'Shade Tree', category: 'scenery', icon: 'tree', model: 'tree',
    tagline: 'A leafy friend for your paths.', w: 1, d: 1, cost: 25, price: null, value: 0,
    appeal: 3, unlock: 0, accent: '#37a86b',
  },
  flowers: {
    id: 'flowers', kind: 'decor', name: 'Flower Bed', category: 'scenery', icon: 'flowers', model: 'flowers',
    tagline: 'A splash of color by the path.', w: 1, d: 1, cost: 15, price: null, value: 0,
    appeal: 1.5, unlock: 0, accent: '#ee6a9a',
  },
  bench: {
    id: 'bench', kind: 'decor', name: 'Park Bench', category: 'scenery', icon: 'bench', model: 'bench',
    tagline: 'A quiet spot to rest little legs.', w: 1, d: 1, cost: 35, price: null, value: 0,
    appeal: 2, unlock: 0, accent: '#b77b45',
  },
  lamp: {
    id: 'lamp', kind: 'decor', name: 'Glow Lamp', category: 'scenery', icon: 'lamp', model: 'lamp',
    tagline: 'Warm light for evening strolls.', w: 1, d: 1, cost: 40, price: null, value: 0,
    appeal: 2.5, unlock: 0, accent: '#e4a62a',
  },
  balloons: {
    id: 'balloons', kind: 'decor', name: 'Balloon Bunch', category: 'scenery', icon: 'balloons', model: 'balloons',
    tagline: 'A cheerful landmark that bobs.', w: 1, d: 1, cost: 55, price: null, value: 0,
    appeal: 4, unlock: 0, accent: '#ff6b7c',
  },
  fountain: {
    id: 'fountain', kind: 'decor', name: 'Fountain', category: 'scenery', icon: 'fountain', model: 'fountain',
    tagline: 'The sparkling heart of a plaza.', w: 2, d: 2, cost: 280, price: null, value: 0,
    appeal: 12, unlock: 1, accent: '#39a9d6',
  },

  // ---------------- Paths ----------------
  'path-cobble': {
    id: 'path-cobble', kind: 'path', name: 'Cobble Path', category: 'paths', icon: 'path-cobble', model: 'path',
    tagline: 'Classic cream paving stones.', w: 1, d: 1, cost: 4, price: null, value: 0,
    style: 'cobble', unlock: 0, accent: '#c99a5e',
  },
  'path-plaza': {
    id: 'path-plaza', kind: 'path', name: 'Sunny Plaza', category: 'paths', icon: 'path-plaza', model: 'path',
    tagline: 'Warm terracotta with a pretty inlay.', w: 1, d: 1, cost: 6, price: null, value: 0,
    style: 'plaza', unlock: 0, accent: '#e57f4c',
  },
};

export const ITEM_ORDER = Object.keys(ITEMS);

export const GOALS = [
  { id: 'first-ride', label: 'Open your first ride', target: 1, reward: 150, icon: 'rides', unit: 'ride' },
  { id: 'snack-stall', label: 'Open a snack stall', target: 1, reward: 100, icon: 'shops', unit: 'stall' },
  { id: 'paths', label: 'Lay 6 path tiles', target: 6, reward: 80, icon: 'paths', unit: 'tile' },
  { id: 'decor', label: 'Add 4 scenery pieces', target: 4, reward: 120, icon: 'scenery', unit: 'piece' },
  { id: 'two-stars', label: 'Reach a 2-star park', target: 2, reward: 400, icon: 'trophy', unit: 'star' },
];

export const UNLOCK_TIERS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export const ITEM_BY_MODEL = Object.fromEntries(Object.values(ITEMS).map((item) => [item.model, item]));
