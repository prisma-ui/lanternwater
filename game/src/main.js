// Lanternwater in the browser: input, the frame loop, and small sounds
// synthesised on the spot. All rules live in world.js; all paint in render.js.

import { World, PHASE } from './world.js';
import { render, noteEvents, chooseLayout, VIEW_W, VIEW_H } from './render.js';
import { stageShot } from './shots.js';
import { seedFromText } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = params.has('seed') ? seedFromText(params.get('seed')) : (Math.random() * 1e9) | 0;
let world = new World(seed);
if (shot) stageShot(shot, world);

// --- sound: tiny WebAudio voices, no files, mutable with M ---
let audio = null;
let muted = false;
function ensureAudio() {
  if (!audio && !muted) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
  if (!audio || muted) return;
  const t0 = audio.currentTime;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}
const SOUNDS = {
  cast: () => tone(620, 0.28, 'sine', 0.05, 210),
  plop: () => tone(240, 0.16, 'sine', 0.14, 90),
  hook: () => { tone(880, 0.14, 'triangle', 0.16); tone(1320, 0.2, 'triangle', 0.12); },
  land: () => [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.13), i * 95)),
  snap: () => tone(1400, 0.2, 'sawtooth', 0.1, 160),
  scare: () => tone(340, 0.22, 'sine', 0.09, 170),
  escape: () => tone(300, 0.26, 'sine', 0.08, 150),
  empty: () => tone(220, 0.2, 'sine', 0.06, 180),
  coin: () => { tone(1180, 0.1, 'square', 0.05); tone(1560, 0.16, 'square', 0.045); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.14), i * 130)),
  turn: () => tone(196, 0.18, 'triangle', 0.07),
  leap: () => tone(500, 0.22, 'sine', 0.08, 950),
  wind: () => tone(160, 0.7, 'sine', 0.05, 260),
  dusk: () => tone(392, 0.8, 'sine', 0.09, 262),
  step: () => tone(180, 0.08, 'sine', 0.05, 140),
  swing: () => tone(420, 0.16, 'sine', 0.04, 700),
};
function playEvents(events) {
  for (const e of events) if (SOUNDS[e]) SOUNDS[e]();
}

// --- input: keyboard and mouse speak the same verbs ---
function pressAction() {
  ensureAudio();
  if (world.phase === PHASE.TITLE) world.startDay();
  else if (world.phase === PHASE.CHOOSE) world.pressCast();
  else if (world.phase === PHASE.WAITING) world.strike();
  else if (world.phase === PHASE.FIGHT) world.setReeling(true);
  else if (world.phase === PHASE.REVEAL) world.dismissReveal();
  else if (world.phase === PHASE.OVER) restart();
}
function releaseAction() {
  if (world.phase === PHASE.AIMING) world.releaseCast();
  if (world.phase === PHASE.FIGHT) world.setReeling(false);
}
function restart() {
  seed = (seed * 1103515245 + 12345) >>> 0;
  world = new World(seed);
  world.startDay();
}

addEventListener('keydown', (ev) => {
  if (ev.repeat) return;
  const k = ev.key.toLowerCase();
  if (k === ' ' || k === 'enter') { ev.preventDefault(); pressAction(); }
  else if (k >= '1' && k <= '4') world.selectSpot(Number(k) - 1);
  else if (k === 'q') world.selectBait((world.baitIndex + 2) % 3);
  else if (k === 'e') world.selectBait((world.baitIndex + 1) % 3);
  else if (k === 'b') { ensureAudio(); world.buy('bait'); }
  else if (k === 'r') { ensureAudio(); world.buy('rod'); }
  else if (k === 'l') { ensureAudio(); world.buy('line'); }
  else if (k === 'm') { muted = !muted; world.say(muted ? 'Sound off.' : 'Sound on.'); }
});
addEventListener('keyup', (ev) => {
  if (ev.key === ' ') releaseAction();
});

function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
  const ox = (rect.width - VIEW_W * scale) / 2;
  const oy = (rect.height - VIEW_H * scale) / 2;
  return { x: (ev.clientX - rect.left - ox) / scale, y: (ev.clientY - rect.top - oy) / scale };
}
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

canvas.addEventListener('pointerdown', (ev) => {
  ensureAudio();
  const p = toLogical(ev);
  if (world.phase === PHASE.CHOOSE) {
    const L = chooseLayout();
    const si = L.spots.findIndex((r) => inside(p, r));
    const bi = L.baits.findIndex((r) => inside(p, r));
    if (si >= 0) { world.selectSpot(si); return; }
    if (bi >= 0) { world.selectBait(bi); return; }
    if (inside(p, L.shop.bait)) { world.buy('bait'); return; }
    if (inside(p, L.shop.rod)) { world.buy('rod'); return; }
    if (inside(p, L.shop.line)) { world.buy('line'); return; }
  }
  pressAction();
});
addEventListener('pointerup', releaseAction);

// --- frame loop: letterboxed 1280x720, clock-clamped steps ---
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
}
addEventListener('resize', resize);
resize();

let last = performance.now();
let statusT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = shot ? 12.34 : now / 1000;
  if (!shot) {
    world.update(dt);
    const events = world.events.splice(0);
    if (events.length) { noteEvents(world, events); playEvents(events); }
    statusT -= dt;
    if (statusT <= 0) {
      statusT = 1;
      status.textContent = `${world.phase}, creel ${world.totalKg.toFixed(2)} kilos, ${world.message}`;
    }
  }
  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#101826';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);
  render(ctx, world, t);
}
requestAnimationFrame(frame);
