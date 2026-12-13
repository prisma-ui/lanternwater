// Screenshot scenes (?shot=cover|dawn|catch|ledger): real world states,
// staged at the day's most telling moments and painted by the real renderer,
// so each frame is the game exactly as a player meets it.

import { PHASE } from './world.js';
import { speciesById } from './config.js';

function seedCatches(world, rows) {
  world.catches = rows.map(([speciesId, kg, coins, hour, spotId]) =>
    ({ speciesId, kg, coins, hour, spotId }));
  world.totalKg = Math.round(rows.reduce((a, r) => a + r[1], 0) * 100) / 100;
  world.earned = rows.reduce((a, r) => a + r[2], 0);
  world.stats.casts = rows.length + 4;
  world.stats.landed = rows.length;
}

export function stageShot(name, world) {
  world.startDay();
  world.banner = '';
  world.bannerT = 0;
  world.message = '';
  world.messageT = 0;
  if (name === 'choose') {
    // Mid-morning at the dock: spot cards, bait tin and shop on show.
    world.hour = 10.35;
    world.spotIndex = 1;
    world.baitIndex = 0;
    world.baitStock = [4, 5, 2];
    world.coins = 67;
    world.spotPressure = [1.5, 0.4, 0, 0.8];
    seedCatches(world, [
      ['minnow', 0.31, 3, 5.9, 'reeds'], ['perch', 0.74, 9, 7.2, 'reeds'],
      ['trout', 1.08, 21, 8.4, 'open'],
    ]);
    world.phase = PHASE.CHOOSE;
    return;
  }
  if (name === 'dawn') {
    // First light in the shallows: a perch is worrying the bobber.
    world.hour = 6.42;
    world.spotIndex = 0;
    world.baitIndex = 1;
    world.baitStock = [6, 4, 3];
    world.coins = 41;
    seedCatches(world, [['minnow', 0.31, 3, 5.9, 'reeds']]);
    world.phase = PHASE.WAITING;
    world.landing = world.spot.sweet;
    world.quality = 0.96;
    world.candidate = speciesById('perch');
    world.waitT = 3.1;
    world.biteAt = 4.6;
    world.nibbles = [3.0];
    world.say('Something is down there…');
    return;
  }
  if (name === 'catch') {
    // Golden hour at the dock: Old Bramble Bass, counted toward the creel.
    world.hour = 17.86;
    world.spotIndex = 1;
    world.baitIndex = 1;
    world.baitStock = [3, 2, 2];
    world.coins = 96;
    world.rodTier = 1;
    seedCatches(world, [
      ['perch', 0.74, 9, 7.2, 'reeds'], ['trout', 1.08, 21, 8.4, 'open'],
      ['carp', 1.52, 17, 11.6, 'dock'], ['catfish', 2.31, 35, 14.3, 'deep'],
      ['pike', 1.44, 24, 16.1, 'open'], ['bass', 2.04, 33, 17.86, 'dock'],
    ]);
    world.lastCatch = world.catches[world.catches.length - 1];
    world.phase = PHASE.REVEAL;
    world.landing = 0.52;
    return;
  }
  if (name === 'ledger') {
    // Last light: the day's ledger, grade and all.
    world.hour = 20.0;
    world.spotIndex = 3;
    world.baitIndex = 2;
    world.baitStock = [2, 1, 0];
    world.coins = 118;
    world.rodTier = 1;
    world.lineTier = 1;
    seedCatches(world, [
      ['minnow', 0.31, 3, 5.9, 'reeds'], ['perch', 0.74, 9, 7.2, 'reeds'],
      ['trout', 1.08, 21, 8.4, 'open'], ['carp', 1.52, 17, 11.6, 'dock'],
      ['catfish', 2.31, 35, 14.3, 'deep'], ['pike', 1.44, 24, 16.1, 'open'],
      ['bass', 2.04, 33, 17.86, 'dock'], ['lantern', 4.62, 197, 19.4, 'deep'],
    ]);
    world.won = true;
    world.stats.casts = 16;
    world.stats.snapped = 1;
    world.stats.scared = 2;
    world.stats.empty = 2;
    world.phase = PHASE.OVER;
    return;
  }
  // Cover: dusk in the Deep Hole, the Lanternback surging on a singing line.
  world.hour = 18.72;
  world.spotIndex = 3;
  world.baitIndex = 2;
  world.baitStock = [3, 2, 1];
  world.coins = 88;
  world.rodTier = 1;
  world.lineTier = 1;
  seedCatches(world, [
    ['perch', 0.74, 9, 7.2, 'reeds'], ['trout', 1.08, 21, 8.4, 'open'],
    ['carp', 1.52, 17, 11.6, 'dock'], ['catfish', 2.31, 35, 14.3, 'deep'],
    ['bass', 2.04, 33, 17.86, 'dock'],
  ]);
  world.phase = PHASE.FIGHT;
  world.landing = 0.84;
  world.fight = {
    species: speciesById('lantern'), kg: 4.9, distance: 17.5,
    tension: 71, slackT: 0, stamina: 0.72,
    state: 'surge', stateT: 0.62, surgePower: 0.95, leaps: 2,
  };
  world.say('The Lanternback! Ease off the surge!');
}
