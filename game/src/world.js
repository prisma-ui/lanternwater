// Lanternwater's lake, simulated without a screen: clock, spots, baits,
// the nibble-versus-bite read, and the tension fight. The renderer only
// paints this state and the autopilot only plays it, so what is balanced
// here is exactly what a person plays.

import {
  BAITS, SPOTS, SPECIES, ROD_TIERS, LINE_TIERS,
  DAY_START, DAY_END, DAY_SECONDS, TARGET_KG, START_COINS, dayPart,
} from './config.js';
import { makeRandom } from './random.js';

export const PHASE = {
  TITLE: 'title', CHOOSE: 'choose', AIMING: 'aiming', CASTING: 'casting',
  WAITING: 'waiting', FIGHT: 'fight', REVEAL: 'reveal', OVER: 'over',
};

const RARITY_WEIGHT = { common: 10, uncommon: 4.2, rare: 2.1, legendary: 2.0 };
const SURFACE_FISH = new Set(['minnow', 'perch', 'trout']);
const WIND_FROM = 13.08; // the midday blow, announced when it arrives
const WIND_TO = 14.17;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class World {
  constructor(seed = 1) {
    this.rng = makeRandom(seed);
    this.seed = seed;
    this.phase = PHASE.TITLE;
    this.hour = DAY_START;
    this.spotIndex = 0;
    this.baitIndex = 1;
    this.baitStock = [6, 6, 3];
    this.coins = START_COINS;
    this.earned = 0;
    this.rodTier = 0;
    this.lineTier = 0;
    this.catches = []; // {speciesId, kg, coins, hour, spotId}
    this.totalKg = 0;
    this.won = false;
    this.windAnnounced = false;
    this.windCalmAnnounced = false;
    this.message = '';
    this.messageT = 0;
    this.banner = '';
    this.bannerT = 0;
    this.events = [];
    this.spotPressure = [0, 0, 0, 0]; // worked water goes quiet
    this.stats = { casts: 0, bites: 0, landed: 0, snapped: 0, scared: 0, escaped: 0, empty: 0 };
    this.resetCast();
    this.shadows = this.makeShadows();
  }

  resetCast() {
    this.power = 0;
    this.powerDir = 1;
    this.landing = 0; // 0..1 across the water, where the bobber fell
    this.quality = 0; // cast accuracy 0..1 against the spot's sweet water
    this.castT = 0;
    this.waitT = 0;
    this.biteAt = Infinity;
    this.nibbles = []; // start times of false dips
    this.candidate = null; // the fish that has taken an interest
    this.fight = null;
    this.lastCatch = null;
    this.reeling = false;
  }

  get spot() { return SPOTS[this.spotIndex]; }
  get bait() { return BAITS[this.baitIndex]; }
  get rod() { return ROD_TIERS[this.rodTier]; }
  get line() { return LINE_TIERS[this.lineTier]; }
  get windActive() { return this.hour >= WIND_FROM && this.hour < WIND_TO; }
  get partOfDay() { return dayPart(this.hour); }
  get dayProgress() { return clamp((this.hour - DAY_START) / (DAY_END - DAY_START), 0, 1); }

  say(text, seconds = 3.2) { this.message = text; this.messageT = seconds; }
  announce(text, seconds = 4.5) { this.banner = text; this.bannerT = seconds; }
  emit(type) { this.events.push(type); }

  startDay() {
    if (this.phase !== PHASE.TITLE) return;
    this.phase = PHASE.CHOOSE;
    this.announce(`Dawn on Lanternwater — land ${TARGET_KG.toFixed(1)} kg before last light.`);
    this.say('Pick a spot and a bait, then hold SPACE to cast.');
  }

  makeShadows() {
    const list = [];
    for (let i = 0; i < 5; i += 1) {
      list.push({
        x: this.rng.range(0.15, 0.95), depth: this.rng.range(0.15, 0.85),
        size: this.rng.range(0.5, 1.25), phase: this.rng.range(0, 6.28),
        drift: this.rng.range(-0.008, 0.008),
      });
    }
    return list;
  }

  selectSpot(index) {
    if (this.phase !== PHASE.CHOOSE || index === this.spotIndex) return;
    const from = this.spot;
    this.spotIndex = clamp(index, 0, SPOTS.length - 1);
    // Walking the bank costs daylight: the clock is the real opponent.
    this.hour = Math.min(DAY_END, this.hour + this.spot.travelMin / 60);
    this.shadows = this.makeShadows();
    this.say(`${from.name} → ${this.spot.name}. ${this.spot.hint}`);
    this.emit('step');
    this.checkSunset();
  }

  selectBait(index) {
    if (this.phase !== PHASE.CHOOSE) return;
    this.baitIndex = clamp(index, 0, BAITS.length - 1);
    this.say(`${this.bait.name} on the hook. ${this.bait.blurb}`);
  }

  totalBait() { return this.baitStock.reduce((a, b) => a + b, 0); }

  // The day can never soft-lock on an empty bait tin: the dock keeper
  // extends crumb credit to anyone broke and baitless.
  ensureBait() {
    if (this.totalBait() > 0) return;
    if (this.coins >= BAITS[0].price) {
      this.say('Out of bait! Buy a pack with B (or click the shop).');
    } else {
      this.baitStock[0] += 3;
      this.baitIndex = 0;
      this.announce('The dock keeper slips you 3 breadcrumbs on credit.');
    }
  }

  buy(kind) {
    if (this.phase !== PHASE.CHOOSE) return false;
    if (kind === 'bait') {
      const bait = this.bait;
      if (this.coins < bait.price) { this.say(`A ${bait.name} pack costs ${bait.price} coins.`); return false; }
      this.coins -= bait.price;
      this.baitStock[this.baitIndex] += bait.pack;
      this.say(`+${bait.pack} ${bait.name}. The tin rattles happily.`);
    } else if (kind === 'rod') {
      const next = ROD_TIERS[this.rodTier + 1];
      if (!next) { this.say('Your rod is already the finest on the lake.'); return false; }
      if (this.coins < next.price) { this.say(`${next.name} costs ${next.price} coins.`); return false; }
      this.coins -= next.price;
      this.rodTier += 1;
      this.say(`${next.name}! A calmer cast meter, a kinder strike window.`);
    } else if (kind === 'line') {
      const next = LINE_TIERS[this.lineTier + 1];
      if (!next) { this.say('Your line could tow a rowboat.'); return false; }
      if (this.coins < next.price) { this.say(`${next.name} costs ${next.price} coins.`); return false; }
      this.coins -= next.price;
      this.lineTier += 1;
      this.say(`${next.name}! Tension climbs slower; you reel faster.`);
    } else return false;
    this.emit('coin');
    return true;
  }

  pressCast() {
    if (this.phase !== PHASE.CHOOSE) return;
    this.ensureBait();
    if (this.baitStock[this.baitIndex] <= 0) {
      this.say(`No ${this.bait.name} left — switch bait (Q/E) or buy a pack (B).`);
      return;
    }
    this.phase = PHASE.AIMING;
    this.power = 0;
    this.powerDir = 1;
    this.emit('swing');
  }

  releaseCast() {
    if (this.phase !== PHASE.AIMING) return;
    this.baitStock[this.baitIndex] -= 1;
    this.stats.casts += 1;
    this.spotPressure[this.spotIndex] = Math.min(2.2, this.spotPressure[this.spotIndex] + 0.42);
    let landing = this.power;
    if (this.windActive) landing += Math.sin(this.hour * 40) * 0.07; // gusts shove the cast
    this.landing = clamp(landing, 0.04, 0.98);
    this.quality = clamp(1 - Math.abs(this.landing - this.spot.sweet) * 2.3, 0, 1);
    this.candidate = this.pickCandidate();
    this.phase = PHASE.CASTING;
    this.castT = 0;
    this.emit('cast');
  }

  // Which fish, if any, comes to look. Spot, bait, hour, wind and cast
  // accuracy all vote; the Lanternback only exists in its dusk window.
  pickCandidate() {
    const spotId = this.spot.id;
    const baitId = this.bait.id;
    let total = 0;
    const weights = SPECIES.map((s) => {
      if (s.rarity === 'legendary' &&
          !(spotId === 'deep' && baitId === 'glow' && this.hour >= 18.2)) return 0;
      let w = RARITY_WEIGHT[s.rarity];
      w *= s.spots.includes(spotId) ? 1 : 0.045; // strays wander, rarely
      w *= s.baits.includes(baitId) ? 3.1 : 0.32;
      const feeding = this.hour >= s.feed[0] && this.hour <= s.feed[1];
      w *= feeding ? 2.1 : 0.42;
      if (this.windActive && SURFACE_FISH.has(s.id)) w *= 0.38;
      // Big fish learn: hammering one spot spooks everything but the fry.
      if (s.rarity !== 'common') w /= 1 + this.spotPressure[this.spotIndex] * 2.4;
      w *= 0.35 + this.quality;
      total += w;
      return w;
    });
    // A sloppy cast into dead water often draws nothing at all.
    const emptyWeight = 15.5 * (1.25 - this.quality);
    let roll = this.rng.next() * (total + emptyWeight);
    if (roll > total) return null;
    for (let i = 0; i < SPECIES.length; i += 1) {
      roll -= weights[i];
      if (roll <= 0) return SPECIES[i];
    }
    return SPECIES[0];
  }

  beginWait() {
    this.phase = PHASE.WAITING;
    this.waitT = 0;
    this.nibbles = [];
    if (!this.candidate) {
      this.biteAt = Infinity;
      this.emptyAt = this.rng.range(8, 12);
      return;
    }
    const s = this.candidate;
    const baitMatch = s.baits.includes(this.bait.id);
    const feeding = this.hour >= s.feed[0] && this.hour <= s.feed[1];
    let wait = this.rng.range(4.2, 7.8);
    if (!baitMatch) wait *= 1.7;
    if (!feeding) wait *= 1.45;
    wait *= 1.25 - this.quality * 0.55;
    if (this.windActive && SURFACE_FISH.has(s.id)) wait *= 1.5;
    this.biteAt = wait;
    // False signals: small dips before the real plunge. Reading them apart
    // is the heart of the game, so there are usually one to three.
    const n = this.rng.int(1, 3);
    for (let i = 0; i < n; i += 1) {
      this.nibbles.push(this.rng.range(0.8, Math.max(1.0, wait - 0.7)));
    }
    this.nibbles.sort((a, b) => a - b);
    this.emit('plop');
  }

  get nibbling() {
    return this.phase === PHASE.WAITING &&
      this.nibbles.some((t) => this.waitT >= t && this.waitT < t + 0.45);
  }

  get biting() {
    return this.phase === PHASE.WAITING && this.candidate &&
      this.waitT >= this.biteAt && this.waitT < this.biteAt + this.rod.strikeWindow;
  }

  strike() {
    if (this.phase !== PHASE.WAITING) return;
    if (this.biting) {
      this.stats.bites += 1;
      this.startFight();
      return;
    }
    // Struck at a nibble, or at nothing: the fish bolts and the bait is gone.
    this.stats.scared += 1;
    this.say(this.nibbling
      ? 'That was only a nibble — it bolts! Wait for the plunge.'
      : 'Too eager. The shadow melts away.');
    this.emit('scare');
    this.endCast();
  }

  startFight() {
    const s = this.candidate;
    // Weight skews with cast quality: sweet water holds the bigger fish.
    const skew = clamp(0.12 + this.quality * 0.34 + this.rng.wobble() * 0.52, 0, 1);
    const kg = s.kg[0] + (s.kg[1] - s.kg[0]) * skew;
    this.fight = {
      species: s, kg,
      distance: 11 + this.landing * 17,
      tension: 38, slackT: 0,
      stamina: 0.55 + kg * 0.22 + s.fight * 0.5,
      state: 'calm', stateT: this.rng.range(1.2, 2.4),
      surgePower: 0, leaps: 0,
    };
    this.phase = PHASE.FIGHT;
    this.say(`Hooked! Something ${kg > 2 ? 'heavy' : 'lively'} — reel with SPACE, ease off on the surge!`);
    this.emit('hook');
  }

  setReeling(on) { this.reeling = on; }

  landFish() {
    const f = this.fight;
    const coins = Math.round(f.kg * f.species.value) +
      (f.species.rarity === 'legendary' ? 40 : f.species.rarity === 'rare' ? 8 : 0);
    const record = {
      speciesId: f.species.id, kg: Math.round(f.kg * 100) / 100,
      coins, hour: this.hour, spotId: this.spot.id,
    };
    this.catches.push(record);
    this.lastCatch = record;
    this.totalKg = Math.round((this.totalKg + record.kg) * 100) / 100;
    this.coins += coins;
    this.earned += coins;
    this.stats.landed += 1;
    this.phase = PHASE.REVEAL;
    this.emit('land');
    if (!this.won && this.totalKg >= TARGET_KG) {
      this.won = true;
      this.announce(`${TARGET_KG.toFixed(1)} kg reached — the day is yours! Fish on for glory.`);
      this.emit('win');
    }
  }

  loseFish(reason) {
    if (reason === 'snap') {
      this.stats.snapped += 1;
      this.say('SNAP! The line parts like thread. Ease off when it surges.');
      this.emit('snap');
    } else {
      this.stats.escaped += 1;
      this.say('Slack line… it shakes the hook and is gone.');
      this.emit('escape');
    }
    this.fight = null;
    this.endCast();
  }

  endCast() {
    this.resetCast();
    if (this.hour >= DAY_END) { this.finishDay(); return; }
    this.phase = PHASE.CHOOSE;
    this.ensureBait();
  }

  dismissReveal() {
    if (this.phase !== PHASE.REVEAL) return;
    this.endCast();
  }

  checkSunset() {
    if (this.hour >= DAY_END && this.phase !== PHASE.FIGHT && this.phase !== PHASE.REVEAL) {
      this.finishDay();
    }
  }

  finishDay() {
    this.hour = DAY_END;
    this.phase = PHASE.OVER;
    this.emit(this.won ? 'win' : 'dusk');
  }

  summary() {
    const speciesSeen = new Set(this.catches.map((c) => c.speciesId));
    const legendary = this.catches.some((c) => c.speciesId === 'lantern');
    const score = Math.round(this.totalKg * 100) + this.earned +
      speciesSeen.size * 120 + (legendary ? 500 : 0) + (this.won ? 400 : 0);
    let grade = 'D';
    if (score >= 3300) grade = 'S';
    else if (score >= 2700) grade = 'A';
    else if (score >= 2050) grade = 'B';
    else if (score >= 1250) grade = 'C';
    return {
      won: this.won, totalKg: this.totalKg, targetKg: TARGET_KG,
      coins: this.coins, earned: this.earned, score, grade,
      speciesSeen: speciesSeen.size, legendary,
      catches: this.catches, stats: this.stats,
    };
  }

  update(dt) {
    if (this.messageT > 0) this.messageT -= dt;
    if (this.bannerT > 0) this.bannerT -= dt;
    for (const sh of this.shadows) {
      sh.x += sh.drift * dt * 10;
      if (sh.x < 0.08 || sh.x > 0.98) sh.drift *= -1;
      sh.phase += dt;
    }
    if (this.phase === PHASE.TITLE || this.phase === PHASE.OVER) return;

    const dh = dt * (DAY_END - DAY_START) / DAY_SECONDS;
    this.hour = Math.min(DAY_END, this.hour + dh);
    for (let i = 0; i < 4; i += 1) {
      if (i !== this.spotIndex) this.spotPressure[i] = Math.max(0, this.spotPressure[i] - dh * 0.55);
    }
    if (this.windActive && !this.windAnnounced) {
      this.windAnnounced = true;
      this.announce('The midday wind rises — casts drift, surface fish turn shy.');
      this.emit('wind');
    }
    if (!this.windActive && this.windAnnounced && !this.windCalmAnnounced && this.hour > WIND_TO) {
      this.windCalmAnnounced = true;
      this.announce('The wind drops. The lake exhales.');
    }

    if (this.phase === PHASE.AIMING) {
      const speed = 0.8 * this.rod.castCalm;
      this.power += this.powerDir * speed * dt;
      if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
      if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
    } else if (this.phase === PHASE.CASTING) {
      this.castT += dt;
      if (this.castT >= 0.75) this.beginWait();
    } else if (this.phase === PHASE.WAITING) {
      this.waitT += dt;
      if (!this.candidate && this.waitT >= this.emptyAt) {
        this.stats.empty += 1;
        this.say('Nothing stirs. Wrong spot, wrong bait, or wrong hour?');
        this.emit('empty');
        this.endCast();
      } else if (this.candidate && this.waitT >= this.biteAt + this.rod.strikeWindow) {
        this.stats.escaped += 1;
        this.say('It mouths the bait and drifts off. Strike on the plunge!');
        this.emit('escape');
        this.endCast();
      }
    } else if (this.phase === PHASE.FIGHT) {
      this.updateFight(dt);
    }
    this.checkSunset();
  }

  updateFight(dt) {
    const f = this.fight;
    if (!f) return;
    f.stateT -= dt;
    if (f.stateT <= 0) {
      if (f.state === 'calm') {
        f.state = 'turning'; // the telegraph: read it, ease off
        f.stateT = 0.55;
        this.emit('turn');
      } else if (f.state === 'turning') {
        f.state = 'surge';
        f.surgePower = (0.45 + f.species.fight * 0.75) * clamp(f.stamina, 0.25, 1.15);
        f.stateT = this.rng.range(0.8, 1.5) * (0.6 + f.species.fight);
        if (this.rng.chance(0.4)) { f.leaps += 1; this.emit('leap'); }
      } else {
        f.state = 'calm';
        f.stateT = this.rng.range(1.5, 2.8) / (0.6 + f.species.fight);
      }
    }
    const surging = f.state === 'surge';
    if (this.reeling) {
      const gain = 4.3 * this.line.reelSpeed * (1 - f.species.fight * 0.32) *
        (surging ? 0.25 : 1);
      f.distance -= gain * dt;
      const rise = (12.5 + f.species.fight * 19 + f.kg * 3.0) * this.line.tensionRise;
      f.tension += rise * (surging ? 1 + f.surgePower * 2.1 : 1) * dt;
      f.slackT = 0;
    } else {
      f.tension -= 30 * dt;
      if (surging) f.distance += f.surgePower * 3.1 * dt; // it takes line back
      else f.distance += 0.35 * dt;
      if (f.tension < 5) f.slackT += dt; else f.slackT = 0;
    }
    // Working a fish in the amber zone tires it; surges fade as stamina goes.
    if (f.tension > 42 && f.tension < 88) f.stamina -= dt * 0.09;
    f.tension = clamp(f.tension, 0, 105);
    f.distance = clamp(f.distance, 0, 42);

    if (f.tension >= 100) { this.loseFish('snap'); return; }
    if (f.slackT > 2.4) { this.loseFish('slack'); return; }
    if (f.distance <= 1.6) this.landFish();
  }
}
