// Painting Lanternwater: a layered canvas scene whose sky, water and light
// follow the clock from first pink to last purple. No images, no fonts to
// load — every reed, ripple and fish is drawn from the species data.

import { BAITS, SPOTS, SPECIES, ROD_TIERS, LINE_TIERS, TARGET_KG, formatClock, speciesById } from './config.js';
import { PHASE } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const HORIZON = 332;

// Palette keyframes across the day; everything lerps between neighbours.
const SKY = [
  { h: 5.5, top: '#2e3a5e', mid: '#8a5f7d', bot: '#f2a56b', wTop: '#7d6a7e', wBot: '#2c3e57', sun: '#ffb37a', far: '#4a4668', near: '#2c2f47' },
  { h: 7.5, top: '#5d8fc4', mid: '#a8c8dd', bot: '#f7ddae', wTop: '#6fa3ae', wBot: '#2e5a6e', sun: '#ffd98f', far: '#6d8a8f', near: '#3d5c55' },
  { h: 11, top: '#3f7fc9', mid: '#8fc3e8', bot: '#dff0f2', wTop: '#5ea8b8', wBot: '#25607c', sun: '#fff3c4', far: '#7fa3a0', near: '#46685c' },
  { h: 15, top: '#4a86c2', mid: '#9cc4de', bot: '#f2e3b8', wTop: '#5b9cae', wBot: '#275a74', sun: '#ffe9a8', far: '#75938c', near: '#405f52' },
  { h: 17.8, top: '#5a6fae', mid: '#d99a72', bot: '#ffb36b', wTop: '#8a7a72', wBot: '#2e4a63', sun: '#ffab5e', far: '#5d5a72', near: '#33354d' },
  { h: 19.2, top: '#3a3560', mid: '#a85f6e', bot: '#ff8f5a', wTop: '#6e5a6e', wBot: '#24344f', sun: '#ff8a4d', far: '#453f5e', near: '#262840' },
  { h: 20, top: '#232544', mid: '#5e4460', bot: '#c96a5a', wTop: '#4a4260', wBot: '#1c2a44', sun: '#e8764d', far: '#33304e', near: '#1d1f33' },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const ca = hexRgb(a); const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
export function paletteAt(hour) {
  let i = 0;
  while (i < SKY.length - 2 && hour > SKY[i + 1].h) i += 1;
  const a = SKY[i]; const b = SKY[i + 1];
  const t = Math.min(1, Math.max(0, (hour - a.h) / (b.h - a.h)));
  const out = {};
  for (const k of ['top', 'mid', 'bot', 'wTop', 'wBot', 'sun', 'far', 'near']) out[k] = mix(a[k], b[k], t);
  return out;
}

// Fixed scenery seeds: the same clouds and ripples every visit, drifting.
const CLOUDS = Array.from({ length: 9 }, (_, i) => ({
  x: (i * 173) % 1250, y: 42 + (i * 37) % 150, s: 0.7 + (i % 4) * 0.32, v: 2 + (i % 3),
}));
const RIPPLES = Array.from({ length: 90 }, (_, i) => ({
  x: (i * 149) % 1280, y: 348 + ((i * 83) % 350), w: 14 + (i % 5) * 9, p: i * 1.7,
}));
const REEDS = Array.from({ length: 46 }, (_, i) => ({
  x: 880 + (i * 37) % 390, h: 90 + (i * 53) % 130, lean: ((i * 29) % 21) - 10, head: i % 3 === 0,
}));

function panel(ctx, x, y, w, h, fill = 'rgba(16,24,38,0.78)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#f5ecd7', align = 'left', font = 'Georgia, serif', weight = '') {
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,14,24,0.55)';
  ctx.fillText(str, x + 1.5, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

const SANS = 'system-ui, sans-serif';

// One fish, drawn from its species colours and pattern. len is nose-to-tail.
export function drawFish(ctx, x, y, len, angle, species, opts = {}) {
  const flip = opts.flip ? -1 : 1;
  const hgt = len * (species.id === 'pike' ? 0.2 : species.id === 'catfish' ? 0.3 : 0.34);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(flip, 1);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  const body = opts.silhouette ? 'rgba(18,30,44,0.4)' : species.body;
  const belly = opts.silhouette ? 'rgba(18,30,44,0.4)' : species.belly;
  const fin = opts.silhouette ? 'rgba(18,30,44,0.4)' : species.fin;

  // Tail, wagging when opts.wag is set.
  const wag = Math.sin(opts.wag || 0) * len * 0.05;
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.36, 0);
  ctx.quadraticCurveTo(-len * 0.54, -hgt * 0.55 + wag, -len * 0.58, -hgt * 0.72 + wag);
  ctx.quadraticCurveTo(-len * 0.5, wag, -len * 0.58, hgt * 0.72 + wag);
  ctx.quadraticCurveTo(-len * 0.54, hgt * 0.55 + wag, -len * 0.36, 0);
  ctx.fill();
  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -hgt * 0.42);
  ctx.quadraticCurveTo(0, -hgt * 0.95, len * 0.16, -hgt * 0.4);
  ctx.quadraticCurveTo(0, -hgt * 0.55, -len * 0.18, -hgt * 0.42);
  ctx.fill();
  // Body.
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.72, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.1, -hgt * 0.62, len * 0.28, -hgt * 0.34);
  ctx.quadraticCurveTo(len * 0.5, -hgt * 0.1, len * 0.52, 0);
  ctx.quadraticCurveTo(len * 0.5, hgt * 0.14, len * 0.28, hgt * 0.38);
  ctx.quadraticCurveTo(-len * 0.1, hgt * 0.62, -len * 0.42, 0);
  ctx.fill();

  if (!opts.silhouette) {
    ctx.save();
    ctx.clip();
    if (species.pattern === 'bars') {
      ctx.fillStyle = 'rgba(38,54,30,0.5)';
      for (let i = 0; i < 5; i += 1) ctx.fillRect(-len * 0.3 + i * len * 0.15, -hgt, len * 0.06, hgt * 2);
    } else if (species.pattern === 'stripe') {
      ctx.strokeStyle = 'rgba(30,40,26,0.55)';
      ctx.lineWidth = hgt * 0.16;
      ctx.beginPath();
      ctx.moveTo(-len * 0.42, 0);
      ctx.quadraticCurveTo(0, -hgt * 0.08, len * 0.5, 0);
      ctx.stroke();
    } else if (species.pattern === 'spots') {
      ctx.fillStyle = 'rgba(40,60,70,0.45)';
      for (let i = 0; i < 14; i += 1) {
        const px = -len * 0.36 + ((i * 37) % 80) / 100 * len;
        const py = -hgt * 0.3 + ((i * 53) % 55) / 100 * hgt;
        ctx.beginPath(); ctx.arc(px, py, len * 0.022, 0, 6.29); ctx.fill();
      }
    } else if (species.pattern === 'scales') {
      ctx.strokeStyle = 'rgba(120,80,30,0.4)';
      ctx.lineWidth = 1.6;
      for (let r = 0; r < 3; r += 1) {
        for (let i = 0; i < 7; i += 1) {
          ctx.beginPath();
          ctx.arc(-len * 0.3 + i * len * 0.11 + (r % 2) * len * 0.05, -hgt * 0.25 + r * hgt * 0.28, len * 0.055, 0.2, 2.9);
          ctx.stroke();
        }
      }
    } else if (species.pattern === 'glowdots') {
      for (let i = 0; i < 6; i += 1) {
        const px = -len * 0.34 + i * len * 0.15;
        const glow = ctx.createRadialGradient(px, hgt * 0.05, 0, px, hgt * 0.05, len * 0.06);
        glow.addColorStop(0, 'rgba(160,255,220,0.9)');
        glow.addColorStop(1, 'rgba(160,255,220,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(px, hgt * 0.05, len * 0.06, 0, 6.29); ctx.fill();
      }
    }
    ctx.restore();
    // Pectoral fin, gill, eye, mouth.
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(len * 0.12, hgt * 0.12);
    ctx.quadraticCurveTo(-len * 0.02, hgt * 0.62, len * 0.2, hgt * 0.5);
    ctx.quadraticCurveTo(len * 0.22, hgt * 0.2, len * 0.12, hgt * 0.12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,30,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(len * 0.3, 0, hgt * 0.42, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = '#14202a';
    ctx.beginPath(); ctx.arc(len * 0.38, -hgt * 0.14, Math.max(2.2, len * 0.028), 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(len * 0.39, -hgt * 0.18, Math.max(1, len * 0.011), 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,30,0.55)';
    ctx.beginPath();
    ctx.moveTo(len * 0.52, hgt * 0.02);
    ctx.quadraticCurveTo(len * 0.44, hgt * 0.1, len * 0.4, hgt * 0.06);
    ctx.stroke();
    if (species.id === 'catfish') {
      ctx.strokeStyle = 'rgba(230,230,240,0.8)';
      ctx.lineWidth = 2;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.5, hgt * 0.08 * s);
        ctx.quadraticCurveTo(len * 0.66, hgt * 0.3 * s, len * 0.6, hgt * 0.55 * s);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawSky(ctx, world, t, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.55, pal.mid);
  grad.addColorStop(1, pal.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, HORIZON + 40);

  const p = world.dayProgress;
  const sunX = 150 + p * 980;
  const sunY = HORIZON - 26 - Math.sin(p * Math.PI) * 215;
  const [sr, sg, sb] = pal.sun.match(/\d+/g).map(Number);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 210);
  glow.addColorStop(0, `rgba(${sr},${sg},${sb},0.55)`);
  glow.addColorStop(0.35, `rgba(${sr},${sg},${sb},0.22)`);
  glow.addColorStop(1, `rgba(${sr},${sg},${sb},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sunX, sunY, 210, 0, 6.29); ctx.fill();
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,252,235,0.9)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 23, 0, 6.29); ctx.fill();
  world._sunX = sunX;

  // Clouds, tinted by the hour.
  for (const c of CLOUDS) {
    const x = ((c.x + t * c.v * (world.windActive ? 7 : 1)) % 1420) - 80;
    ctx.fillStyle = 'rgba(255,244,228,0.34)';
    for (const [dx, dy, r] of [[0, 0, 30], [34, 5, 22], [-34, 7, 20], [6, -12, 20]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * c.s, c.y + dy * c.s, r * c.s * 1.45, r * c.s * 0.48, 0, 0, 6.29);
      ctx.fill();
    }
  }
  // Far hills, then the near treeline.
  ctx.fillStyle = pal.far;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON);
  for (let x = 0; x <= VIEW_W; x += 64) {
    ctx.lineTo(x, HORIZON - 46 - Math.sin(x * 0.006 + 2) * 34 - Math.sin(x * 0.017) * 12);
  }
  ctx.lineTo(VIEW_W, HORIZON);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.near;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON + 4);
  for (let x = 0; x <= VIEW_W; x += 26) {
    const hgt = 20 + ((x * 37) % 29);
    ctx.lineTo(x + 13, HORIZON - hgt);
    ctx.lineTo(x + 26, HORIZON + 4);
  }
  ctx.closePath(); ctx.fill();
  // Birds, a loose skein crossing now and then.
  ctx.strokeStyle = 'rgba(30,36,54,0.75)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 5; i += 1) {
    const bx = ((t * 26 + i * 54) % 1500) - 120;
    const by = 92 + i * 17 + Math.sin(t * 2 + i) * 5;
    const flap = Math.sin(t * 7 + i * 1.4) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
}

function drawWater(ctx, world, t, pal) {
  const grad = ctx.createLinearGradient(0, HORIZON, 0, VIEW_H);
  grad.addColorStop(0, pal.wTop);
  grad.addColorStop(0.35, world.spot.water);
  grad.addColorStop(1, pal.wBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, HORIZON, VIEW_W, VIEW_H - HORIZON);

  // The sun's glitter path.
  const sunX = world._sunX || 640;
  for (let i = 0; i < 46; i += 1) {
    const y = HORIZON + 8 + i * 8.4;
    const spread = 16 + i * 3.4;
    const wob = Math.sin(t * 2.4 + i * 1.9) * spread * 0.5;
    ctx.strokeStyle = `rgba(255,214,150,${0.34 - i * 0.005})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sunX + wob - spread * 0.5, y);
    ctx.lineTo(sunX + wob + spread * 0.5, y);
    ctx.stroke();
  }
  // Wind-ruffled ripple strokes everywhere else.
  ctx.lineWidth = 1.6;
  for (const r of RIPPLES) {
    const drift = world.windActive ? (t * 60 + r.p * 40) % 90 : Math.sin(t * 0.9 + r.p) * 7;
    ctx.strokeStyle = `rgba(235,248,250,${0.1 + 0.08 * Math.sin(t * 1.6 + r.p)})`;
    ctx.beginPath();
    ctx.moveTo(r.x + drift, r.y);
    ctx.lineTo(r.x + drift + r.w, r.y);
    ctx.stroke();
  }
  if (world.spot.id === 'deep') {
    const hole = ctx.createRadialGradient(950, 520, 30, 950, 520, 330);
    hole.addColorStop(0, 'rgba(8,20,36,0.72)');
    hole.addColorStop(1, 'rgba(8,20,36,0)');
    ctx.fillStyle = hole;
    ctx.beginPath(); ctx.ellipse(950, 520, 330, 150, 0, 0, 6.29); ctx.fill();
    if (world.hour >= 18.2) { // the Lanternback's lamps, far below
      for (let i = 0; i < 7; i += 1) {
        const gx = 830 + i * 42 + Math.sin(t * 0.8 + i * 2) * 9;
        const gy = 545 + Math.sin(t * 1.1 + i * 1.6) * 12;
        const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 26);
        g.addColorStop(0, 'rgba(150,255,218,0.75)');
        g.addColorStop(1, 'rgba(150,255,218,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(gx, gy, 26, 0, 6.29); ctx.fill();
      }
    }
  }
}

function drawSpotFeatures(ctx, world, t, pal) {
  const spot = world.spot.id;
  if (spot === 'reeds') {
    // Lily pads.
    for (let i = 0; i < 8; i += 1) {
      const x = 560 + (i * 97) % 620;
      const y = 430 + (i * 61) % 210;
      ctx.fillStyle = 'rgba(64,110,66,0.85)';
      ctx.beginPath(); ctx.ellipse(x, y, 30, 10, 0.2, 0.4, 5.9); ctx.fill();
      if (i % 3 === 0) {
        ctx.fillStyle = '#f2a7bb';
        ctx.beginPath(); ctx.arc(x + 8, y - 6, 6, 0, 6.29); ctx.fill();
      }
    }
    drawReeds(ctx, t, world.windActive);
  } else if (spot === 'dock') {
    // Sunken pilings and a drowned plank walk.
    for (let i = 0; i < 6; i += 1) {
      const x = 700 + i * 88;
      const top = 408 + (i % 2) * 26;
      ctx.fillStyle = 'rgba(52,40,32,0.92)';
      ctx.fillRect(x, top, 17, 190);
      ctx.fillStyle = 'rgba(84,64,46,0.95)';
      ctx.beginPath(); ctx.ellipse(x + 8, top, 11, 5, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(235,248,250,0.35)';
      ctx.beginPath(); ctx.ellipse(x + 8, top + 118, 30 + Math.sin(t * 2 + i) * 5, 7, 0, 0, 6.29); ctx.stroke();
    }
    ctx.save();
    ctx.translate(660, 470);
    ctx.rotate(0.045);
    ctx.fillStyle = 'rgba(74,56,40,0.9)';
    ctx.fillRect(0, 0, 520, 15);
    ctx.restore();
  } else if (spot === 'open') {
    // A mooring buoy and a far sail.
    const bx = 1020; const by = 452 + Math.sin(t * 1.8) * 5;
    ctx.fillStyle = '#c94f42';
    ctx.beginPath(); ctx.moveTo(bx - 17, by + 16); ctx.lineTo(bx, by - 24); ctx.lineTo(bx + 17, by + 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5ecd7';
    ctx.fillRect(bx - 10, by - 2, 20, 7);
    ctx.strokeStyle = 'rgba(235,248,250,0.4)';
    ctx.beginPath(); ctx.ellipse(bx, by + 20, 42 + Math.sin(t * 2.2) * 6, 8, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = 'rgba(245,240,228,0.9)';
    ctx.beginPath();
    ctx.moveTo(300, HORIZON - 6); ctx.lineTo(300, HORIZON - 52); ctx.lineTo(326, HORIZON - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.near;
    ctx.fillRect(286, HORIZON - 7, 48, 6);
  } else if (spot === 'deep') {
    const bx = 760; const by = 430 + Math.sin(t * 1.5) * 4;
    ctx.fillStyle = '#33455e';
    ctx.beginPath(); ctx.ellipse(bx, by + 12, 30, 12, 0, 0, 6.29); ctx.fill();
    ctx.fillRect(bx - 3, by - 34, 6, 40);
    const lit = world.hour < 7.5 || world.hour > 17.8;
    const g = ctx.createRadialGradient(bx, by - 42, 0, bx, by - 42, lit ? 36 : 14);
    g.addColorStop(0, lit ? 'rgba(255,196,110,0.9)' : 'rgba(255,220,160,0.35)');
    g.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(bx, by - 42, lit ? 36 : 14, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd98f';
    ctx.beginPath(); ctx.arc(bx, by - 42, 7, 0, 6.29); ctx.fill();
  }
}

function drawReeds(ctx, t, windy) {
  for (const r of REEDS) {
    const sway = Math.sin(t * (windy ? 2.6 : 1.1) + r.x * 0.05) * (windy ? 13 : 5);
    ctx.strokeStyle = 'rgba(46,84,54,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(r.x, 720);
    ctx.quadraticCurveTo(r.x + r.lean * 0.4, 720 - r.h * 0.6, r.x + r.lean + sway, 720 - r.h);
    ctx.stroke();
    if (r.head) {
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.ellipse(r.x + r.lean + sway, 720 - r.h - 12, 6, 20, (r.lean + sway) * 0.01, 0, 6.29);
      ctx.fill();
    }
  }
}

const particles = [];
let lastT = 0;
function splash(x, y, n, color = 'rgba(240,250,252,') {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI - Math.PI;
    particles.push({
      x, y, vx: Math.cos(a) * (30 + Math.random() * 90),
      vy: -60 - Math.random() * 130, life: 0.55 + Math.random() * 0.4, color,
    });
  }
}
export function noteEvents(world, events) {
  const bp = bobberPos(world);
  for (const e of events) {
    if (e === 'plop' || e === 'scare' || e === 'escape') splash(bp.x, bp.y, 14);
    if (e === 'hook' || e === 'leap') splash(bp.x, bp.y, 30);
    if (e === 'land') splash(360, 600, 36, 'rgba(255,220,150,');
    if (e === 'snap') splash(bp.x, bp.y, 22, 'rgba(255,180,150,');
  }
}
function drawParticles(ctx, t) {
  const dt = Math.min(0.05, Math.max(0, t - lastT));
  lastT = t;
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt;
    ctx.fillStyle = `${p.color}${Math.min(0.9, p.life)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, 6.29); ctx.fill();
  }
}

export function bobberPos(world) {
  if (world.phase === PHASE.FIGHT && world.fight) {
    const d = world.fight.distance;
    return { x: 430 + d * 25, y: 588 - d * 4.6 };
  }
  return { x: 480 + world.landing * 700, y: 592 - world.landing * 158 };
}

function drawShadows(ctx, world, t) {
  const generic = speciesById('perch');
  for (const sh of world.shadows) {
    const x = 430 + sh.x * 790;
    const y = 400 + sh.depth * 250;
    drawFish(ctx, x, y, 66 * sh.size, Math.sin(sh.phase * 0.7) * 0.08, generic,
      { silhouette: true, wag: t * 5 + sh.phase, flip: sh.drift < 0 });
  }
  // The interested fish: it circles in toward the bobber as the bite nears.
  if (world.phase === PHASE.WAITING && world.candidate) {
    const bp = bobberPos(world);
    const approach = Math.min(1, world.waitT / Math.max(0.1, world.biteAt));
    const orbit = (1 - approach) * 150 + 26;
    const ang = t * 1.5;
    const x = bp.x + Math.cos(ang) * orbit;
    const y = bp.y + 34 + Math.sin(ang) * orbit * 0.22;
    const len = 70 + world.candidate.kg[1] * 34;
    drawFish(ctx, x, y, len, Math.cos(ang) > 0 ? 0.06 : Math.PI - 0.06, world.candidate,
      { silhouette: true, wag: t * 7 });
    if (world.candidate.rarity === 'legendary') {
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = 'rgba(150,255,218,0.8)';
        ctx.beginPath(); ctx.arc(x - 40 + i * 22, y + 4, 3.4, 0, 6.29); ctx.fill();
      }
    }
  }
}

function rodTip(world, t) {
  const hand = { x: 338, y: 516 };
  let ang = -0.62;
  let bend = 0;
  if (world.phase === PHASE.AIMING) ang = -0.62 - world.power * 0.55;
  if (world.phase === PHASE.CASTING) ang = -0.62 + Math.sin(Math.min(1, world.castT / 0.75) * Math.PI) * 0.5;
  if (world.phase === PHASE.WAITING) ang = -0.38 + Math.sin(t * 1.3) * 0.02;
  if (world.phase === PHASE.FIGHT && world.fight) {
    bend = world.fight.tension / 100;
    ang = -0.45 - bend * 0.35;
  }
  const len = 235;
  return {
    hand,
    tip: { x: hand.x + Math.cos(ang) * len, y: hand.y + Math.sin(ang) * len + bend * 46 },
    ang, bend,
  };
}

function drawDockAndAngler(ctx, world, t, pal) {
  // The home dock, bottom-left: planks, posts, lantern, bucket, tackle box.
  ctx.fillStyle = '#4c3a2a';
  ctx.beginPath();
  ctx.moveTo(0, 720); ctx.lineTo(0, 626); ctx.lineTo(438, 596); ctx.lineTo(470, 720);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(24,16,10,0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, 640 + i * 13);
    ctx.lineTo(442 + i * 4, 608 + i * 16);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a2c20';
  ctx.fillRect(404, 560, 20, 120);
  ctx.fillRect(28, 596, 20, 110);
  // Lantern post, lit at the day's edges.
  ctx.fillRect(66, 452, 9, 168);
  const lit = world.hour < 7.5 || world.hour > 17.6;
  if (lit) {
    const g = ctx.createRadialGradient(70, 438, 2, 70, 438, 120);
    g.addColorStop(0, 'rgba(255,196,110,0.85)');
    g.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(70, 438, 120, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(56, 420, 28, 36);
  ctx.fillStyle = lit ? '#ffcf87' : '#8a94a4';
  ctx.fillRect(61, 426, 18, 24);
  // Bucket and tackle box.
  ctx.fillStyle = '#7d8a94';
  ctx.beginPath();
  ctx.moveTo(150, 612); ctx.lineTo(196, 612); ctx.lineTo(188, 652); ctx.lineTo(158, 652);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8433a';
  ctx.beginPath(); ctx.roundRect(206, 618, 74, 34, 6); ctx.fill();
  ctx.fillStyle = '#7e2f28';
  ctx.fillRect(206, 632, 74, 5);

  // The angler: hat, coat, boots — a silhouette with a warm rim of light.
  const ax = 318; const feet = 612;
  const lean = world.phase === PHASE.FIGHT ? 7 : world.phase === PHASE.AIMING ? -5 : 0;
  ctx.strokeStyle = '#26303e';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, feet - 62); ctx.lineTo(ax - 13, feet); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 4, feet - 62); ctx.lineTo(ax + 20, feet); ctx.stroke();
  ctx.fillStyle = '#31465c';
  ctx.beginPath();
  ctx.moveTo(ax - 21, feet - 56);
  ctx.quadraticCurveTo(ax - 26 + lean, feet - 128, ax + lean, feet - 140);
  ctx.quadraticCurveTo(ax + 27 + lean, feet - 126, ax + 22, feet - 56);
  ctx.quadraticCurveTo(ax, feet - 46, ax - 21, feet - 56);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,130,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ax + 24, feet - 58);
  ctx.quadraticCurveTo(ax + 28 + lean, feet - 124, ax + 4 + lean, feet - 139);
  ctx.stroke();
  // Head and wide-brim hat.
  ctx.fillStyle = '#d9a37e';
  ctx.beginPath(); ctx.arc(ax + 3 + lean, feet - 154, 15, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a6a3e';
  ctx.beginPath(); ctx.ellipse(ax + 3 + lean, feet - 164, 30, 7, -0.06, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(ax + 3 + lean, feet - 172, 17, 11, 0, Math.PI, 6.29); ctx.fill();
  ctx.fillStyle = '#b8433a';
  ctx.fillRect(ax - 14 + lean, feet - 168, 34, 5);
  // Arms to the rod.
  const rod = rodTip(world, t);
  ctx.strokeStyle = '#31465c';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(ax + 12 + lean, feet - 126);
  ctx.quadraticCurveTo(ax + 34, feet - 108, rod.hand.x, rod.hand.y);
  ctx.stroke();
  // The rod itself, bending under load.
  ctx.strokeStyle = '#5e4630';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(rod.hand.x - 26, rod.hand.y + 18);
  ctx.quadraticCurveTo(
    rod.hand.x + Math.cos(rod.ang) * 130, rod.hand.y + Math.sin(rod.ang) * 130,
    rod.tip.x, rod.tip.y);
  ctx.stroke();
  ctx.fillStyle = '#c9a44c';
  ctx.beginPath(); ctx.arc(rod.hand.x + 4, rod.hand.y + 10, 8, 0, 6.29); ctx.fill();
  return rod;
}

function drawLineAndBobber(ctx, world, t, rod) {
  const phase = world.phase;
  if (![PHASE.CASTING, PHASE.WAITING, PHASE.FIGHT].includes(phase)) return;
  const bp = bobberPos(world);
  let target = { ...bp };
  if (phase === PHASE.FIGHT && world.fight) target = fightMouthPos(world);
  if (phase === PHASE.CASTING) {
    const k = Math.min(1, world.castT / 0.75);
    target = {
      x: rod.tip.x + (bp.x - rod.tip.x) * k,
      y: rod.tip.y + (bp.y - rod.tip.y) * k - Math.sin(k * Math.PI) * 120,
    };
  }
  let tension = 0.25;
  if (phase === PHASE.FIGHT && world.fight) tension = world.fight.tension / 100;
  const sag = phase === PHASE.FIGHT ? (1 - tension) * 60 : 46;
  ctx.strokeStyle = tension > 0.82 ? 'rgba(255,110,90,0.95)'
    : tension > 0.6 ? 'rgba(255,196,110,0.95)' : 'rgba(245,248,250,0.85)';
  ctx.lineWidth = phase === PHASE.FIGHT ? 2.6 : 1.8;
  ctx.beginPath();
  ctx.moveTo(rod.tip.x, rod.tip.y);
  ctx.quadraticCurveTo((rod.tip.x + target.x) / 2, Math.max(rod.tip.y, target.y) + sag, target.x, target.y);
  ctx.stroke();

  if (phase === PHASE.FIGHT && world.fight) {
    drawHookedFish(ctx, world, t, target);
    return;
  }
  // Bobber: nibble dips it, the bite plunges it under.
  let dip = Math.sin(t * 2.2) * 2.5;
  if (world.nibbling) dip += 7;
  if (world.biting) dip += 17;
  const bx = target.x; const by = target.y + dip;
  ctx.strokeStyle = 'rgba(240,250,252,0.5)';
  for (let i = 0; i < 3; i += 1) {
    const r = 12 + ((t * 26 + i * 15) % 44);
    ctx.globalAlpha = 0.55 - r / 110;
    ctx.beginPath(); ctx.ellipse(bx, target.y + 4, r, r * 0.3, 0, 0, 6.29); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#d94f3d';
  ctx.beginPath(); ctx.arc(bx, by, 9, Math.PI, 6.29); ctx.fill();
  ctx.fillRect(bx - 1.6, by - 19, 3.2, 12);
  if (world.biting) {
    const pulse = 1 + Math.sin(t * 16) * 0.14;
    ctx.save();
    ctx.translate(bx + 30, by - 58);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, 0, 23, 0, 6.29); ctx.fill();
    text(ctx, '!', 0, 1, 34, '#7a2d1d', 'center', SANS, '900');
    ctx.restore();
    text(ctx, 'STRIKE!', bx, by - 104, 30, '#ffd166', 'center', SANS, '900');
  } else if (world.nibbling) {
    text(ctx, '…nibble…', bx, by - 44, 19, 'rgba(245,236,215,0.9)', 'center', SANS, 'italic');
  }
}

// Where the hooked fish's mouth is, leap and all — the line ends here.
export function fightMouthPos(world) {
  const f = world.fight;
  const at = bobberPos(world);
  const leap = f.state === 'surge'
    ? Math.sin(Math.min(1, 1 - f.stateT / 1.1) * Math.PI) : 0;
  return { x: at.x, y: at.y + 10 - leap * 82, leap, surface: at };
}

function drawHookedFish(ctx, world, t, at) {
  const f = world.fight;
  const surging = f.state === 'surge';
  const mouth = fightMouthPos(world);
  const leap = mouth.leap;
  const len = 84 + f.kg * 42;
  // Head toward the angler, mouth exactly where the line ends.
  const x = mouth.x + len * 0.52;
  const y = mouth.y + 4;
  // Thrash rings and spray at the surface.
  ctx.strokeStyle = 'rgba(240,250,252,0.65)';
  for (let i = 0; i < 3; i += 1) {
    const r = 20 + ((t * 70 + i * 26) % 78);
    ctx.globalAlpha = 0.7 - r / 130;
    ctx.beginPath(); ctx.ellipse(x, mouth.surface.y + 8, r, r * 0.3, 0, 0, 6.29); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (surging && Math.random() < 0.5) splash(x, mouth.surface.y + 4, 3);
  const angle = leap > 0.05 ? -0.55 + leap * 0.9 : Math.sin(t * 9) * 0.16;
  drawFish(ctx, x, y, len, angle, f.species, { wag: t * 16, flip: true });
  // The hook point, so the line visibly ends in the fish.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(x - len * 0.5, y - 4, 4, 0, 6.29); ctx.fill();
}

// Clickable rectangles for the choose panel, shared by paint and mouse.
export function chooseLayout() {
  const spots = SPOTS.map((_, i) => ({ x: 368 + i * 216, y: 516, w: 204, h: 84 }));
  const baits = BAITS.map((_, i) => ({ x: 368 + i * 216, y: 610, w: 204, h: 62 }));
  const shop = {
    bait: { x: 1016, y: 610, w: 70, h: 62 },
    rod: { x: 1094, y: 610, w: 70, h: 62 },
    line: { x: 1172, y: 610, w: 70, h: 62 },
  };
  return { spots, baits, shop, cast: { x: 20, y: 500, w: 322, h: 84 } };
}

function drawHud(ctx, world, t) {
  panel(ctx, 14, 12, 1252, 62, 'rgba(14,22,36,0.72)');
  text(ctx, 'LANTERNWATER', 34, 36, 24, '#ffd98f', 'left', 'Georgia, serif', 'bold');
  text(ctx, `${formatClock(world.hour)} · ${world.partOfDay}`, 34, 60, 15, '#cfe0ea', 'left', SANS);
  // Sun-arc day dial.
  const dx = 330; const dy = 58;
  ctx.strokeStyle = 'rgba(255,214,150,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(dx, dy, 34, Math.PI, 6.29); ctx.stroke();
  const a = Math.PI + world.dayProgress * Math.PI;
  ctx.fillStyle = '#ffcf87';
  ctx.beginPath(); ctx.arc(dx + Math.cos(a) * 34, dy + Math.sin(a) * 34, 6, 0, 6.29); ctx.fill();
  text(ctx, 'last light 20:00', dx, dy + 12, 12, '#9fb6c4', 'center', SANS);
  // Creel progress toward the target.
  const bx = 430; const bw = 400;
  text(ctx, `Creel ${world.totalKg.toFixed(2)} / ${TARGET_KG.toFixed(1)} kg`, bx, 32, 19, '#f5ecd7', 'left', SANS, 'bold');
  if (world.won) text(ctx, '★ TARGET LANDED', bx + bw, 32, 16, '#9fe8c0', 'right', SANS, 'bold');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(bx, 46, bw, 16, 8); ctx.fill();
  const frac = Math.min(1, world.totalKg / TARGET_KG);
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, '#5ea8b8');
  grad.addColorStop(1, '#ffd166');
  ctx.fillStyle = grad;
  if (frac > 0) { ctx.beginPath(); ctx.roundRect(bx, 46, Math.max(14, bw * frac), 16, 8); ctx.fill(); }
  text(ctx, `${world.catches.length} fish`, bx, 70, 13, '#9fb6c4', 'left', SANS);
  // Coins, bait tin, gear.
  text(ctx, `◉ ${world.coins} coins`, 880, 34, 20, '#ffd98f', 'left', SANS, 'bold');
  const baitLine = BAITS.map((b, i) => `${b.short} ×${world.baitStock[i]}`).join('   ');
  text(ctx, baitLine, 880, 60, 15, '#cfe0ea', 'left', SANS);
  text(ctx, `${world.rod.name} · ${world.line.name}`, 1246, 34, 15, '#cfe0ea', 'right', SANS);
  text(ctx, world.windActive ? 'WIND — casts drift, surface fish shy' : world.spot.name,
    1246, 60, 15, world.windActive ? '#ffb37a' : '#9fb6c4', 'right', SANS, world.windActive ? 'bold' : '');
}

function drawChoosePanel(ctx, world, t) {
  const L = chooseLayout();
  SPOTS.forEach((spot, i) => {
    const r = L.spots[i];
    const active = i === world.spotIndex;
    panel(ctx, r.x, r.y, r.w, r.h, active ? 'rgba(38,64,72,0.92)' : 'rgba(16,24,38,0.78)');
    if (active) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.stroke(); }
    text(ctx, `${i + 1} · ${spot.name}`, r.x + 12, r.y + 20, 17, active ? '#ffd98f' : '#f5ecd7', 'left', SANS, 'bold');
    text(ctx, spot.depth, r.x + 12, r.y + 40, 13, '#9fb6c4', 'left', SANS, 'italic');
    // Worked-water pressure: three dots that fill as the spot goes quiet.
    const pressure = world.spotPressure[i];
    for (let d = 0; d < 3; d += 1) {
      ctx.fillStyle = pressure > d * 0.7 + 0.2 ? '#e8764d' : 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.arc(r.x + 16 + d * 16, r.y + 64, 5, 0, 6.29); ctx.fill();
    }
    text(ctx, pressure > 1.1 ? 'gone quiet — rotate!' : pressure > 0.45 ? 'getting wary' : 'fresh water',
      r.x + 64, r.y + 64, 13, pressure > 1.1 ? '#ffb37a' : '#9fb6c4', 'left', SANS);
  });
  BAITS.forEach((bait, i) => {
    const r = L.baits[i];
    const active = i === world.baitIndex;
    panel(ctx, r.x, r.y, r.w, r.h, active ? 'rgba(38,64,72,0.92)' : 'rgba(16,24,38,0.78)');
    if (active) { ctx.strokeStyle = bait.color; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.stroke(); }
    ctx.fillStyle = bait.color;
    ctx.beginPath(); ctx.arc(r.x + 20, r.y + 22, 8, 0, 6.29); ctx.fill();
    text(ctx, bait.name, r.x + 36, r.y + 22, 16, '#f5ecd7', 'left', SANS, 'bold');
    text(ctx, `×${world.baitStock[i]} in tin · pack ${bait.price}◉`, r.x + 14, r.y + 46, 13.5, '#9fb6c4', 'left', SANS);
  });
  const c = L.cast;
  panel(ctx, c.x, c.y, c.w, c.h, 'rgba(122,62,32,0.92)');
  text(ctx, 'HOLD SPACE TO CAST', c.x + c.w / 2, c.y + 28, 23, '#ffe9c4', 'center', SANS, '900');
  text(ctx, 'release in the gold sweet water', c.x + c.w / 2, c.y + 56, 14.5, '#ffd9ae', 'center', SANS);
  const nextRod = ROD_TIERS[world.rodTier + 1];
  const nextLine = LINE_TIERS[world.lineTier + 1];
  const shopBtn = (r, label, sub, afford) => {
    panel(ctx, r.x, r.y, r.w, r.h, afford ? 'rgba(30,52,44,0.92)' : 'rgba(16,24,38,0.78)');
    text(ctx, label, r.x + r.w / 2, r.y + 20, 15, afford ? '#9fe8c0' : '#8a9aa8', 'center', SANS, 'bold');
    text(ctx, sub, r.x + r.w / 2, r.y + 42, 12.5, '#cfe0ea', 'center', SANS);
  };
  shopBtn(L.shop.bait, 'B · Bait', `+${world.bait.pack} · ${world.bait.price}◉`, world.coins >= world.bait.price);
  shopBtn(L.shop.rod, 'R · Rod', nextRod ? `${nextRod.price}◉` : 'finest', !!nextRod && world.coins >= nextRod.price);
  shopBtn(L.shop.line, 'L · Line', nextLine ? `${nextLine.price}◉` : 'finest', !!nextLine && world.coins >= nextLine.price);
  text(ctx, world.spot.hint, 368, 694, 15.5, '#e8dcc0', 'left', 'Georgia, serif', 'italic');
}

function drawAimMeter(ctx, world, t) {
  const sweetX = 480 + world.spot.sweet * 700;
  const sweetY = 592 - world.spot.sweet * 158;
  ctx.strokeStyle = 'rgba(255,209,102,0.9)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 2; i += 1) {
    const r = 26 + i * 18 + Math.sin(t * 4) * 4;
    ctx.beginPath(); ctx.ellipse(sweetX, sweetY, r, r * 0.34, 0, 0, 6.29); ctx.stroke();
  }
  text(ctx, 'sweet water', sweetX, sweetY - 52, 16, '#ffd98f', 'center', SANS, 'bold');
  const bx = 390; const bw = 620; const by = 648;
  panel(ctx, bx - 18, by - 34, bw + 36, 76);
  text(ctx, world.windActive ? 'CAST POWER — wind is shoving it!' : 'CAST POWER — release in the gold',
    bx + bw / 2, by - 16, 16, '#f5ecd7', 'center', SANS, 'bold');
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, '#5ea8b8'); grad.addColorStop(0.55, '#9fe8c0'); grad.addColorStop(1, '#e8764d');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, 20, 10); ctx.fill();
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(bx, by, Math.max(12, bw * world.power), 20, 10); ctx.fill();
  const sx = bx + bw * world.spot.sweet;
  ctx.fillStyle = 'rgba(255,209,102,0.85)';
  ctx.fillRect(sx - 26, by - 4, 52, 28);
  ctx.fillStyle = '#fff7e0';
  ctx.fillRect(bx + bw * world.power - 2.5, by - 7, 5, 34);
}

function drawFightMeter(ctx, world, t) {
  const f = world.fight;
  const bx = 390; const bw = 620; const by = 648;
  panel(ctx, bx - 18, by - 52, bw + 36, 94);
  const label = f.state === 'surge' ? 'SURGE! Ease off — do not reel!'
    : f.state === 'turning' ? 'It turns… a surge is coming'
      : world.reeling ? 'Reeling — watch the amber' : 'Hold SPACE to reel';
  text(ctx, label, bx + bw / 2, by - 34, 19,
    f.state === 'surge' ? '#ff9d7a' : '#f5ecd7', 'center', SANS, '900');
  text(ctx, `${f.distance.toFixed(1)} m out`, bx, by - 34, 16, '#cfe0ea', 'left', SANS, 'bold');
  text(ctx, f.kg > 2 ? 'something heavy…' : 'a lively one…', bx + bw, by - 34, 15, '#9fb6c4', 'right', SANS, 'italic');
  // Tension bar: slack blue, working amber, snap red.
  const zones = [[0, 0.18, '#5ea8b8'], [0.18, 0.62, '#9fe8c0'], [0.62, 0.85, '#ffd166'], [0.85, 1, '#e8543d']];
  for (const [a, b, color] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.75;
    ctx.fillRect(bx + bw * a, by, bw * (b - a), 22);
  }
  ctx.globalAlpha = 1;
  text(ctx, 'slack', bx + bw * 0.09, by + 36, 12.5, '#9fb6c4', 'center', SANS);
  text(ctx, 'working it', bx + bw * 0.4, by + 36, 12.5, '#9fb6c4', 'center', SANS);
  text(ctx, 'SNAP', bx + bw * 0.925, by + 36, 12.5, '#ff9d7a', 'center', SANS, 'bold');
  const nx = bx + bw * Math.min(1, f.tension / 100);
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath();
  ctx.moveTo(nx, by - 8); ctx.lineTo(nx - 8, by - 20); ctx.lineTo(nx + 8, by - 20);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 2.5, by - 6, 5, 34);
  if (f.slackT > 0.4) {
    text(ctx, 'SLACK — it will shake the hook!', bx + bw / 2, by + 36, 15, '#8fd0e8', 'center', SANS, '900');
  }
}

function drawReveal(ctx, world, t) {
  const rec = world.lastCatch;
  if (!rec) return;
  const s = speciesById(rec.speciesId);
  const x = 742; const y = 118; const w = 500; const h = 402;
  panel(ctx, x, y, w, h, 'rgba(14,26,38,0.9)');
  text(ctx, s.rarity === 'legendary' ? '★ LEGENDARY CATCH ★' : 'LANDED!', x + w / 2, y + 36, 21,
    s.rarity === 'legendary' ? '#9ff5dc' : '#ffd98f', 'center', SANS, '900');
  const bob = Math.sin(t * 2.4) * 5;
  drawFish(ctx, x + w / 2, y + 146 + bob, 298, Math.sin(t * 1.8) * 0.05, s, { wag: t * 6 });
  ctx.strokeStyle = 'rgba(240,250,252,0.4)';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + 196, 190, 20, 0, 0, 6.29); ctx.stroke();
  text(ctx, s.name, x + w / 2, y + 238, 36, '#f5ecd7', 'center', 'Georgia, serif', 'bold');
  text(ctx, `${rec.kg.toFixed(2)} kg   ·   +${rec.coins} coins   ·   ${s.rarity}`,
    x + w / 2, y + 278, 21, '#ffd98f', 'center', SANS, 'bold');
  text(ctx, s.note, x + w / 2, y + 312, 16.5, '#cfe0ea', 'center', 'Georgia, serif', 'italic');
  text(ctx, `Creel ${world.totalKg.toFixed(2)} / ${TARGET_KG.toFixed(1)} kg — ${world.catches.length} fish counted`,
    x + w / 2, y + 346, 17, '#9fe8c0', 'center', SANS, 'bold');
  text(ctx, 'SPACE — fish on', x + w / 2, y + h - 24, 15, '#9fb6c4', 'center', SANS);
}

function drawTitle(ctx, world, t) {
  ctx.fillStyle = 'rgba(10,16,28,0.34)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'LANTERNWATER', VIEW_W / 2, 128, 84, '#ffe9c4', 'center', 'Georgia, serif', 'bold');
  text(ctx, 'one day · one lake · twelve kilos before last light', VIEW_W / 2, 182, 24, '#ffd98f', 'center', 'Georgia, serif', 'italic');
  const x = 330; const y = 226; const w = 620; const h = 330;
  panel(ctx, x, y, w, h, 'rgba(14,24,38,0.88)');
  const lines = [
    ['Choose your water', '1–4 spots · Q/E bait — species haunt places, baits and hours'],
    ['Cast true', 'hold SPACE, release in the gold sweet water'],
    ['Read the bobber', 'a nibble is a lie; the plunge is the bite — strike then'],
    ['Fight fair', 'hold to reel, ease off the surge or the line snaps'],
    ['Spend the day', 'earnings buy rod, line and bait; rotate quiet spots'],
  ];
  lines.forEach(([head, body], i) => {
    text(ctx, head, x + 36, y + 44 + i * 52, 21, '#ffd98f', 'left', 'Georgia, serif', 'bold');
    text(ctx, body, x + 36, y + 68 + i * 52, 16.5, '#e8eef2', 'left', SANS);
  });
  text(ctx, 'At dusk, something lantern-lit rises in the Deep Hole…', x + w / 2, y + h - 26, 17, '#9ff5dc', 'center', 'Georgia, serif', 'italic');
  const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'press SPACE or click to fish the day', VIEW_W / 2, 618, 26, '#fff7e0', 'center', SANS, '900');
  ctx.globalAlpha = 1;
  // A parade of the lake's residents along the bottom.
  SPECIES.forEach((s, i) => {
    drawFish(ctx, 120 + i * 148, 676 + Math.sin(t * 2 + i * 1.3) * 5, 104, 0, s, { wag: t * 6 + i });
  });
}

function drawOver(ctx, world, t) {
  const sum = world.summary();
  const x = 252; const y = 92; const w = 776; const h = 548;
  panel(ctx, x, y, w, h, 'rgba(13,22,36,0.92)');
  text(ctx, sum.won ? 'THE DAY IS YOURS' : 'LAST LIGHT', x + 40, y + 46, 40,
    sum.won ? '#ffd98f' : '#cfe0ea', 'left', 'Georgia, serif', 'bold');
  text(ctx, sum.won
    ? `You landed ${sum.totalKg.toFixed(2)} kg — past the ${TARGET_KG.toFixed(1)} kg mark.`
    : `The creel holds ${sum.totalKg.toFixed(2)} of ${TARGET_KG.toFixed(1)} kg. The lake keeps the rest.`,
    x + 40, y + 86, 19, '#e8eef2', 'left', SANS);
  // Grade medallion.
  const gx = x + w - 104; const gy = y + 92;
  ctx.fillStyle = sum.grade === 'S' ? '#ffd166' : '#5ea8b8';
  ctx.beginPath(); ctx.arc(gx, gy, 56, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,247,224,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(gx, gy, 48, 0, 6.29); ctx.stroke();
  text(ctx, sum.grade, gx, gy - 8, 58, '#26303e', 'center', 'Georgia, serif', 'bold');
  text(ctx, 'grade', gx, gy + 30, 14, '#26303e', 'center', SANS, 'bold');
  text(ctx, `Score ${sum.score} · earned ${sum.earned} coins · ${sum.speciesSeen} of ${SPECIES.length} species`,
    x + 40, y + 122, 18, '#ffd98f', 'left', SANS, 'bold');
  // The day's ledger: every species, count and best.
  text(ctx, 'THE DAY’S LEDGER', x + 40, y + 162, 17, '#9fb6c4', 'left', SANS, '900');
  SPECIES.forEach((s, i) => {
    const mine = sum.catches.filter((c) => c.speciesId === s.id);
    const rowY = y + 194 + i * 36;
    drawFish(ctx, x + 96, rowY, 76, 0, s, { wag: t * 5 + i, alpha: mine.length ? 1 : 0.28 });
    text(ctx, s.name, x + 168, rowY, 18, mine.length ? '#f5ecd7' : '#71808e', 'left', 'Georgia, serif', mine.length ? 'bold' : '');
    if (mine.length) {
      const best = Math.max(...mine.map((c) => c.kg));
      const total = mine.reduce((a, c) => a + c.kg, 0);
      text(ctx, `×${mine.length} · best ${best.toFixed(2)} kg · ${total.toFixed(2)} kg in all`,
        x + w - 40, rowY, 17, '#cfe0ea', 'right', SANS);
    } else {
      text(ctx, 'never landed', x + w - 40, rowY, 16, '#71808e', 'right', SANS, 'italic');
    }
  });
  const st = sum.stats;
  text(ctx, `${st.casts} casts · ${st.landed} landed · ${st.snapped} snapped · ${st.scared} scared off · ${st.empty} empty`,
    x + 40, y + h - 58, 16, '#9fb6c4', 'left', SANS);
  text(ctx, 'SPACE — fish another day', x + w / 2, y + h - 26, 19, '#fff7e0', 'center', SANS, '900');
}

export function render(ctx, world, t) {
  const pal = paletteAt(world.hour);
  drawSky(ctx, world, t, pal);
  drawWater(ctx, world, t, pal);
  drawSpotFeatures(ctx, world, t, pal);
  drawShadows(ctx, world, t);
  const rod = drawDockAndAngler(ctx, world, t, pal);
  drawLineAndBobber(ctx, world, t, rod);
  drawParticles(ctx, t);
  if (world.windActive) {
    ctx.strokeStyle = 'rgba(245,248,250,0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i += 1) {
      const x = ((i * 211 + t * 340) % 1400) - 60;
      const y = 120 + (i * 67) % 380;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 52, y - 7); ctx.stroke();
    }
  }
  if (world.phase === PHASE.TITLE) { drawTitle(ctx, world, t); return; }
  drawHud(ctx, world, t);
  if (world.bannerT > 0 && world.banner) {
    ctx.font = 'bold 21px Georgia, serif';
    const w = ctx.measureText(world.banner).width + 56;
    panel(ctx, (VIEW_W - w) / 2, 88, w, 46, 'rgba(58,42,26,0.9)');
    text(ctx, world.banner, VIEW_W / 2, 112, 21, '#ffe9c4', 'center', 'Georgia, serif', 'bold');
  }
  if (world.phase === PHASE.CHOOSE) drawChoosePanel(ctx, world, t);
  if (world.phase === PHASE.AIMING) drawAimMeter(ctx, world, t);
  if (world.phase === PHASE.FIGHT) drawFightMeter(ctx, world, t);
  if (world.phase === PHASE.REVEAL) drawReveal(ctx, world, t);
  if (world.phase === PHASE.OVER) drawOver(ctx, world, t);
  if (world.messageT > 0 && world.message && world.phase !== PHASE.OVER) {
    ctx.font = '17px system-ui, sans-serif';
    const w = ctx.measureText(world.message).width + 44;
    panel(ctx, (VIEW_W - w) / 2, world.phase === PHASE.CHOOSE ? 462 : 104, w, 38, 'rgba(14,24,38,0.82)');
    text(ctx, world.message, VIEW_W / 2, (world.phase === PHASE.CHOOSE ? 462 : 104) + 20, 17, '#f5ecd7', 'center', SANS);
  }
  if (world.phase === PHASE.WAITING) {
    text(ctx, 'watch the bobber — nibble means wait, plunge means STRIKE',
      VIEW_W / 2, 692, 17, 'rgba(245,236,215,0.92)', 'center', SANS, 'italic');
  }
}
