// Lanternwater — the lake's cast of characters, in data.
// Every species names the spots it haunts, the baits it cannot resist, and the
// hours it feeds, so spot + bait + clock genuinely decide what bites.

export const DAY_START = 5.5; // 05:30, first light
export const DAY_END = 20.0; // 20:00, last light
export const DAY_SECONDS = 320; // one full day of play, a little over five minutes
export const TARGET_KG = 12.0; // the creel weight that wins the day
export const START_COINS = 34;

export const BAITS = [
  { id: 'crumb', name: 'Breadcrumb', short: 'Crumb', price: 10, pack: 5,
    blurb: 'Cheap and cheerful. Surface fish love it.', color: '#e8c98a' },
  { id: 'worm', name: 'Nightcrawler', short: 'Worm', price: 14, pack: 5,
    blurb: 'The honest all-rounder. Bottom fish swear by it.', color: '#c96f5a' },
  { id: 'glow', name: 'Glow Grub', short: 'Glow', price: 20, pack: 4,
    blurb: 'Phosphor-bright. Hunters and legends notice it.', color: '#9fe8c0' },
];

export const SPOTS = [
  { id: 'reeds', name: 'Reed Shallows', depth: 'knee-deep', travelMin: 10,
    hint: 'Minnows flicker at dawn; perch patrol the stems.',
    sweet: 0.34, water: '#3d7d84' },
  { id: 'dock', name: 'Sunken Dock', depth: 'shadowed posts', travelMin: 12,
    hint: 'Carp nose the old pilings; a bass owns the shade.',
    sweet: 0.52, water: '#33697c' },
  { id: 'open', name: 'Open Water', depth: 'wind-ruffled', travelMin: 14,
    hint: 'Trout rise here when the light is low and kind.',
    sweet: 0.68, water: '#2c5f7e' },
  { id: 'deep', name: 'The Deep Hole', depth: 'cold and dark', travelMin: 16,
    hint: 'Catfish by day. Something lantern-lit at dusk…',
    sweet: 0.84, water: '#22455f' },
];

// feed: [fromHour, toHour] of peak appetite; outside it the fish still bite,
// just slower. fight: surge strength 0..1. value: coins per kilo.
export const SPECIES = [
  { id: 'minnow', name: 'Ember Minnow', spots: ['reeds'], baits: ['crumb'],
    feed: [5.5, 10], kg: [0.08, 0.38], fight: 0.08, value: 9, rarity: 'common',
    body: '#e8a34c', belly: '#f7dc9e', fin: '#c96f2e', pattern: 'stripe',
    note: 'A living coal, gone in a flicker.' },
  { id: 'perch', name: 'Reed Perch', spots: ['reeds', 'dock'], baits: ['worm', 'crumb'],
    feed: [6, 12], kg: [0.3, 0.9], fight: 0.28, value: 12, rarity: 'common',
    body: '#7fae56', belly: '#e9e4b8', fin: '#d97b3f', pattern: 'bars',
    note: 'Striped like a fence post, twice as stubborn.' },
  { id: 'carp', name: 'Sunscale Carp', spots: ['dock', 'open'], baits: ['crumb', 'worm'],
    feed: [10, 17], kg: [0.45, 1.25], fight: 0.42, value: 11, rarity: 'common',
    body: '#c9973f', belly: '#efd9a0', fin: '#a8742c', pattern: 'scales',
    note: 'Slow gold. It fights like a full bucket.' },
  { id: 'pike', name: 'Glass Pike', spots: ['open', 'reeds'], baits: ['glow'],
    feed: [7, 11], kg: [0.7, 1.8], fight: 0.62, value: 17, rarity: 'uncommon',
    body: '#8fb8a4', belly: '#e6f0dd', fin: '#5d8a74', pattern: 'spots',
    note: 'You see the water bend before you see the fish.' },
  { id: 'trout', name: 'Moon Trout', spots: ['open'], baits: ['glow', 'crumb'],
    feed: [5.5, 9], kg: [0.45, 1.25], fight: 0.55, value: 19, rarity: 'uncommon',
    body: '#b9c4d6', belly: '#f2e9ee', fin: '#e58aa5', pattern: 'spots',
    note: 'Silver-pink, and it leaps for the sheer joy of it.' },
  { id: 'bass', name: 'Old Bramble Bass', spots: ['dock', 'reeds'], baits: ['worm', 'glow'],
    feed: [15, 20], kg: [0.85, 2.1], fight: 0.66, value: 16, rarity: 'uncommon',
    body: '#5d7d4a', belly: '#dfe3b4', fin: '#425c33', pattern: 'stripe',
    note: 'The dock shade has a landlord, and this is him.' },
  { id: 'catfish', name: 'Velvet Catfish', spots: ['deep', 'dock'], baits: ['worm'],
    feed: [12, 20], kg: [1.0, 2.8], fight: 0.74, value: 15, rarity: 'rare',
    body: '#5a5f7d', belly: '#b9bcd0', fin: '#3f4360', pattern: 'plain',
    note: 'Whiskers first, opinions later. All muscle.' },
  { id: 'lantern', name: 'The Lanternback', spots: ['deep'], baits: ['glow'],
    feed: [18.2, 20], kg: [3.6, 5.6], fight: 0.95, value: 34, rarity: 'legendary',
    body: '#2e4a5e', belly: '#7fd8c8', fin: '#1d3242', pattern: 'glowdots',
    note: 'Its flank lights the deep like a row of harbour lamps.' },
];

export const ROD_TIERS = [
  { name: 'Cane Rod', price: 0, strikeWindow: 0.85, castCalm: 1.0 },
  { name: 'Split-Bamboo Rod', price: 55, strikeWindow: 1.05, castCalm: 0.72 },
  { name: 'Lanternwood Rod', price: 120, strikeWindow: 1.3, castCalm: 0.5 },
];

export const LINE_TIERS = [
  { name: 'Cotton Line', price: 0, tensionRise: 1.0, reelSpeed: 1.0 },
  { name: 'Braided Line', price: 45, tensionRise: 0.78, reelSpeed: 1.12 },
  { name: 'Silksteel Line', price: 105, tensionRise: 0.58, reelSpeed: 1.25 },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id);
}

export function formatClock(hour) {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function dayPart(hour) {
  if (hour < 7.5) return 'dawn';
  if (hour < 11) return 'morning';
  if (hour < 15) return 'midday';
  if (hour < 17.8) return 'afternoon';
  if (hour < 19.2) return 'golden hour';
  return 'dusk';
}
