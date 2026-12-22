// Pocket Comet GP — canvas renderer: sunset sky, pseudo-3D road, karts,
// item boxes, decor, particles and the full race HUD. Everything is drawn
// with code; there are no image files.

import { ROAD_W, SEG_LEN, TOTAL_LAPS, clamp } from './track.js';

export const CAM_H = 1180;
export const CAM_DEPTH = 0.84;
export const DRAW_DIST = 190;
export const PLAYER_Z = CAM_H * CAM_DEPTH;

const PAL = {
  light: { road: '#4a4e69', grass: '#3fae6a', rumble: '#f4f1de', lane: '#ffe9a8' },
  dark: { road: '#42465e', grass: '#35955c', rumble: '#e63946', lane: '#f4f1de' },
};

function project(p, camX, camY, camZ, w, h) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = (p.world.y || 0) - camY;
  p.camera.z = (p.world.z || 0) - camZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(w / 2 + (p.screen.scale * p.camera.x * w) / 2);
  p.screen.y = Math.round(h / 2 - (p.screen.scale * p.camera.y * h) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_W * w) / 2);
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function rr(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(24,10,48,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// ---------------------------------------------------------------- sky
function drawSky(ctx, w, h, skyOff, hillOff, time) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  g.addColorStop(0, '#2b1055');
  g.addColorStop(0.38, '#7597de');
  g.addColorStop(0.62, '#ff9a8b');
  g.addColorStop(0.82, '#ffcf87');
  g.addColorStop(1, '#ffe8b3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Sun with a comet tail, low over the loop.
  const sunX = w * 0.72 - (skyOff % w) * 0.15;
  const sunY = h * 0.30;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, h * 0.34);
  glow.addColorStop(0, 'rgba(255,236,170,0.95)');
  glow.addColorStop(0.25, 'rgba(255,190,110,0.45)');
  glow.addColorStop(1, 'rgba(255,160,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h * 0.7);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,0.8)';
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(sunX - h * 0.05, sunY - 14 + i * 14);
    ctx.quadraticCurveTo(sunX - h * 0.22, sunY - 30 + i * 20, sunX - h * 0.34, sunY - 8 + i * 16);
    ctx.stroke();
  }

  // Clouds, drifting with parallax.
  ctx.fillStyle = 'rgba(255,235,240,0.85)';
  for (let i = 0; i < 9; i++) {
    const cx = (((i * 331 + time * 6 - skyOff * 0.4) % (w + 360)) + w + 360) % (w + 360) - 180;
    const cy = h * (0.06 + (i % 4) * 0.055);
    const s = 0.7 + (i % 3) * 0.35;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 26]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx * s, cy + dy * s, r * s * 1.5, r * s * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Birds.
  ctx.strokeStyle = 'rgba(43,16,85,0.75)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 197 + time * 22) % (w + 120)) - 60;
    const by = h * 0.12 + Math.sin(time * 2 + i) * 8 + (i % 3) * 22;
    const flap = Math.sin(time * 9 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx, by - 6, bx + 1, by);
    ctx.quadraticCurveTo(bx + 3, by - 6, bx + 13, by + flap);
    ctx.stroke();
  }
  // Far mountains, then nearer comet-pine hills.
  const ridge = (base, amp, color, off, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    for (let x = 0; x <= w; x += 24) {
      const t = (x + off) / w;
      const y = base - Math.abs(Math.sin(t * 9 + seed)) * amp - Math.sin(t * 23 + seed * 2) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h * 0.62);
    ctx.closePath(); ctx.fill();
  };
  ridge(h * 0.50, h * 0.16, '#5b4b8a', hillOff * 0.35, 1.7);
  ridge(h * 0.56, h * 0.11, '#3d6b5e', hillOff * 0.7, 4.2);
  // Floating islands with tiny pines.
  for (let i = 0; i < 4; i++) {
    const ix = (((i * 457 + 140 - skyOff * 0.25) % (w + 300)) + w + 300) % (w + 300) - 150;
    const iy = h * (0.16 + (i % 2) * 0.09) + Math.sin(time * 0.7 + i * 2) * 6;
    ctx.fillStyle = '#4a7c59';
    ctx.beginPath(); ctx.ellipse(ix, iy, 62, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6d4c41';
    ctx.beginPath();
    ctx.moveTo(ix - 52, iy + 4); ctx.lineTo(ix + 52, iy + 4); ctx.lineTo(ix, iy + 46);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e7d52';
    for (const dx of [-30, 0, 28]) {
      ctx.beginPath();
      ctx.moveTo(ix + dx, iy - 38); ctx.lineTo(ix + dx - 13, iy - 4); ctx.lineTo(ix + dx + 13, iy - 4);
      ctx.closePath(); ctx.fill();
    }
  }
}

// ---------------------------------------------------------------- decor
function drawDecor(ctx, kind, x, y, unit, seed, time) {
  const u = unit; // road half-width in px at this depth
  if (u < 2) return;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'pine') {
    const s = u * 0.011;
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(-4 * s, -26 * s, 8 * s, 26 * s);
    const greens = ['#1e6b4a', '#27875c', '#35a06b'];
    greens.forEach((c, i) => {
      const wdt = (58 - i * 15) * s, top = -(96 - i * 26) * s, bot = -(18 + i * 22) * s;
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(-wdt / 2, bot); ctx.lineTo(wdt / 2, bot); ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -100 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'crystal') {
    const s = u * 0.0058;
    const cols = ['#7ee8fa', '#4cc9f0', '#b388ff'];
    [[-16, 52, 0], [4, 78, 1], [22, 44, 2]].forEach(([dx, hgt, ci]) => {
      ctx.fillStyle = cols[ci];
      ctx.beginPath();
      ctx.moveTo(dx * s, -hgt * s); ctx.lineTo((dx + 13) * s, -8 * s);
      ctx.lineTo((dx + 5) * s, 0); ctx.lineTo((dx - 11) * s, -6 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(dx * s, -hgt * s); ctx.lineTo((dx + 4) * s, -10 * s); ctx.lineTo((dx - 3) * s, -12 * s);
      ctx.closePath(); ctx.fill();
    });
  } else if (kind === 'lantern') {
    const s = u * 0.0058;
    ctx.fillStyle = '#3a2e5a'; ctx.fillRect(-3 * s, -74 * s, 6 * s, 74 * s);
    const flick = 0.85 + Math.sin(time * 7 + seed * 40) * 0.15;
    const glow = ctx.createRadialGradient(0, -82 * s, 2, 0, -82 * s, 34 * s);
    glow.addColorStop(0, `rgba(255,214,120,${0.75 * flick})`);
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -82 * s, 34 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.ellipse(0, -82 * s, 11 * s, 14 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e07a3f'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.ellipse(0, -82 * s, 11 * s, 14 * s, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (kind === 'sign') {
    const s = u * 0.0058;
    ctx.fillStyle = '#5d4037'; ctx.fillRect(-3 * s, -44 * s, 6 * s, 44 * s);
    rr(ctx, -34 * s, -84 * s, 68 * s, 42 * s, 6 * s, seed < 0.5 ? '#ff5964' : '#3861fb', '#fff3d6');
    if (u > 90) text(ctx, seed < 0.5 ? 'TURBO!' : 'GO →', 0, -63 * s, 17 * s, '#ffffff');
  } else if (kind === 'banner') {
    const s = u * 0.0058;
    ctx.fillStyle = '#3a2e5a'; ctx.fillRect(-2.5 * s, -96 * s, 5 * s, 96 * s);
    const cols = ['#ff5964', '#ffd166', '#35d0ba', '#7b61ff'];
    const c = cols[Math.floor(seed * 4) % 4];
    const wave = Math.sin(time * 5 + seed * 30) * 5 * s;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, -96 * s);
    ctx.quadraticCurveTo(30 * s, -90 * s + wave, 52 * s, -78 * s + wave);
    ctx.quadraticCurveTo(28 * s, -70 * s, 0, -66 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(18 * s, -81 * s + wave * 0.5, 6 * s, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'rock') {
    const s = u * 0.0058;
    ctx.fillStyle = '#8d8fa3';
    ctx.beginPath();
    ctx.moveTo(-34 * s, 0); ctx.lineTo(-22 * s, -30 * s); ctx.lineTo(4 * s, -42 * s);
    ctx.lineTo(30 * s, -24 * s); ctx.lineTo(36 * s, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9abc0';
    ctx.beginPath();
    ctx.moveTo(-22 * s, -30 * s); ctx.lineTo(4 * s, -42 * s); ctx.lineTo(14 * s, -18 * s); ctx.lineTo(-8 * s, -12 * s);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'flower') {
    const s = u * 0.0058;
    const cols = ['#ff8fab', '#ffd166', '#c77dff', '#ff5964', '#ffffff'];
    for (let i = 0; i < 14; i++) {
      const fx = Math.sin(seed * 90 + i * 2.4) * 40 * s;
      const fy = -Math.abs(Math.cos(seed * 50 + i * 1.7)) * 16 * s;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.arc(fx, fy, 5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(fx, fy, 2 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'grandstand') {
    const s = u * 0.0068;
    rr(ctx, -110 * s, -96 * s, 220 * s, 96 * s, 8 * s, '#5b4b8a');
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 26; i++) {
        const px = -100 * s + i * 8 * s + Math.sin(seed * 80 + row * 9 + i) * 2 * s;
        const py = -84 * s + row * 15 * s + Math.abs(Math.sin(time * 4 + i + row)) * -3 * s;
        ctx.fillStyle = ['#ffd166', '#ff8fab', '#7ee8fa', '#f4f1de', '#95d5b2'][(i + row * 2) % 5];
        ctx.beginPath(); ctx.arc(px, py, 3.4 * s, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = '#ff5964';
    ctx.beginPath();
    ctx.moveTo(-122 * s, -96 * s); ctx.lineTo(122 * s, -96 * s); ctx.lineTo(96 * s, -122 * s); ctx.lineTo(-96 * s, -122 * s);
    ctx.closePath(); ctx.fill();
    if (u > 110) text(ctx, 'COMET GP', 0, -108 * s, 17 * s, '#ffffff');
  } else if (kind === 'balloon') {
    const s = u * 0.0075;
    const bob = Math.sin(time * 0.9 + seed * 20) * 8 * s;
    ctx.translate(0, -150 * s + bob);
    const cols = ['#ff5964', '#ffd166', '#35d0ba', '#7b61ff'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols[(i + Math.floor(seed * 4)) % 4];
      ctx.beginPath();
      ctx.ellipse(0, 0, (44 - i * 11) * s, 52 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40,20,70,0.6)'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(-18 * s, 44 * s); ctx.lineTo(-12 * s, 66 * s);
    ctx.moveTo(18 * s, 44 * s); ctx.lineTo(12 * s, 66 * s); ctx.stroke();
    ctx.fillStyle = '#8d5a33'; ctx.fillRect(-14 * s, 66 * s, 28 * s, 18 * s);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- karts
export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const { steer = 0, flame = 0, shield = false, spin = 0, time = 0, namePlate = false, bounce = 0 } = opts;
  const hgt = w * 0.78;
  ctx.save();
  ctx.translate(x, y + bounce);
  if (spin) ctx.rotate(Math.sin(spin * 14) * 0.5);
  ctx.rotate(steer * 0.06);
  // Shadow
  ctx.fillStyle = 'rgba(20,10,40,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 2, w * 0.52, w * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  // Boost flames
  if (flame > 0) {
    for (const dx of [-0.20, 0.20]) {
      const fl = w * (0.34 + flame * 0.5) * (0.85 + Math.sin(time * 40 + dx * 30) * 0.2);
      const grad = ctx.createLinearGradient(0, -hgt * 0.16, 0, -hgt * 0.16 + fl);
      grad.addColorStop(0, '#b8f7ff'); grad.addColorStop(0.35, '#35c4ff'); grad.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * dx - w * 0.075, -hgt * 0.16);
      ctx.lineTo(w * dx, -hgt * 0.16 + fl);
      ctx.lineTo(w * dx + w * 0.075, -hgt * 0.16);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear wheels
  for (const side of [-1, 1]) {
    const wx = side * w * 0.40, wy = -hgt * 0.17, ww = w * 0.20, wh = hgt * 0.36;
    rr(ctx, wx - ww / 2, wy - wh / 2, ww, wh, ww * 0.32, '#1c1c28');
    rr(ctx, wx - ww * 0.30, wy - wh * 0.30, ww * 0.60, wh * 0.60, ww * 0.2, '#3c3c50');
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(wx, wy, ww * 0.17, 0, Math.PI * 2); ctx.fill();
  }
  // Front wheels peeking out
  for (const side of [-1, 1]) {
    rr(ctx, side * w * 0.34 - w * 0.055, -hgt * 0.40, w * 0.11, hgt * 0.22, w * 0.04, '#23232f');
  }
  // Body shell
  const body = ctx.createLinearGradient(0, -hgt * 0.62, 0, -hgt * 0.05);
  body.addColorStop(0, racer.color2);
  body.addColorStop(1, racer.color);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -hgt * 0.10);
  ctx.quadraticCurveTo(-w * 0.46, -hgt * 0.46, -w * 0.26, -hgt * 0.54);
  ctx.lineTo(w * 0.26, -hgt * 0.54);
  ctx.quadraticCurveTo(w * 0.46, -hgt * 0.46, w * 0.42, -hgt * 0.10);
  ctx.quadraticCurveTo(0, hgt * 0.02, -w * 0.42, -hgt * 0.10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,10,40,0.35)'; ctx.lineWidth = Math.max(1.5, w * 0.012); ctx.stroke();
  // Racing stripe + number plate
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.07, -hgt * 0.53); ctx.lineTo(w * 0.07, -hgt * 0.53);
  ctx.lineTo(w * 0.10, -hgt * 0.12); ctx.lineTo(-w * 0.10, -hgt * 0.12);
  ctx.closePath(); ctx.fill();
  rr(ctx, -w * 0.13, -hgt * 0.40, w * 0.26, hgt * 0.24, w * 0.04, '#fff8e6', 'rgba(20,10,40,0.4)');
  if (w > 46) text(ctx, String(racer.number), 0, -hgt * 0.275, w * 0.17, '#2b1055');
  // Spoiler, wide and low behind the seat
  ctx.fillStyle = '#2b2b3a';
  ctx.fillRect(-w * 0.34, -hgt * 0.60, w * 0.055, hgt * 0.12);
  ctx.fillRect(w * 0.285, -hgt * 0.60, w * 0.055, hgt * 0.12);
  rr(ctx, -w * 0.48, -hgt * 0.63, w * 0.96, hgt * 0.075, w * 0.03, racer.color);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-w * 0.48, -hgt * 0.63, w * 0.96, hgt * 0.024);
  // Exhausts
  for (const dx of [-0.20, 0.20]) {
    ctx.fillStyle = '#9aa0b5';
    ctx.beginPath(); ctx.ellipse(w * dx, -hgt * 0.15, w * 0.055, hgt * 0.05, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#33334a';
    ctx.beginPath(); ctx.ellipse(w * dx, -hgt * 0.15, w * 0.032, hgt * 0.03, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Seat + driver torso
  rr(ctx, -w * 0.20, -hgt * 0.72, w * 0.40, hgt * 0.30, w * 0.08, '#2b2b3a');
  ctx.fillStyle = racer.suit;
  ctx.beginPath();
  ctx.moveTo(-w * 0.145, -hgt * 0.50);
  ctx.quadraticCurveTo(-w * 0.16, -hgt * 0.80, 0, -hgt * 0.82);
  ctx.quadraticCurveTo(w * 0.16, -hgt * 0.80, w * 0.145, -hgt * 0.50);
  ctx.closePath(); ctx.fill();
  // Steering wheel the gloves are holding
  ctx.strokeStyle = '#23232f';
  ctx.lineWidth = Math.max(2, w * 0.028);
  ctx.beginPath(); ctx.ellipse(0, -hgt * 0.60, w * 0.13, hgt * 0.075, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0, -hgt * 0.60, w * 0.028, 0, Math.PI * 2); ctx.fill();
  // Arms to the wheel
  ctx.strokeStyle = racer.suit;
  ctx.lineWidth = w * 0.085; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.15, -hgt * 0.74);
    ctx.quadraticCurveTo(side * w * 0.30, -hgt * 0.66, side * w * 0.17, -hgt * 0.56);
    ctx.stroke();
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath(); ctx.arc(side * w * 0.17, -hgt * 0.56, w * 0.045, 0, Math.PI * 2); ctx.fill();
  }
  // Scarf fluttering behind the helmet
  const flutter = Math.sin(time * 11 + racer.number * 2) * w * 0.03;
  ctx.fillStyle = racer.scarf;
  ctx.beginPath();
  ctx.moveTo(-w * 0.04, -hgt * 0.84);
  ctx.quadraticCurveTo(-w * 0.24, -hgt * 0.86 + flutter, -w * 0.33, -hgt * 0.74 + flutter);
  ctx.quadraticCurveTo(-w * 0.20, -hgt * 0.70, -w * 0.03, -hgt * 0.75);
  ctx.closePath(); ctx.fill();
  // Helmet
  const helm = ctx.createRadialGradient(-w * 0.05, -hgt * 0.99, w * 0.025, 0, -hgt * 0.93, w * 0.20);
  helm.addColorStop(0, '#ffffff');
  helm.addColorStop(0.35, racer.helmet);
  helm.addColorStop(1, racer.color);
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(0, -hgt * 0.93, w * 0.168, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,10,40,0.3)'; ctx.lineWidth = Math.max(1.5, w * 0.01); ctx.stroke();
  // Helmet stripe + star
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.038, -hgt * 1.085);
  ctx.quadraticCurveTo(0, -hgt * 1.10, w * 0.038, -hgt * 1.085);
  ctx.lineTo(w * 0.038, -hgt * 0.80);
  ctx.lineTo(-w * 0.038, -hgt * 0.80);
  ctx.closePath(); ctx.fill();
  if (w > 60) text(ctx, '★', 0, -hgt * 0.95, w * 0.105, '#ffb703');
  // Bubble shield
  if (shield) {
    ctx.strokeStyle = 'rgba(140,240,255,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = 'rgba(140,230,255,0.16)';
    ctx.beginPath(); ctx.arc(0, -hgt * 0.52, w * 0.58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-w * 0.30, -hgt * 0.92, w * 0.13, w * 0.06, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (namePlate && w > 52) {
    const label = `${racer.place || ''} ${racer.name}`.trim();
    ctx.font = `800 ${Math.max(11, Math.min(20, w * 0.11))}px "Trebuchet MS", Verdana, sans-serif`;
    const tw = ctx.measureText(label).width + 18;
    rr(ctx, x - tw / 2, y - hgt * 1.34, tw, Math.max(20, w * 0.21), 9, 'rgba(27,16,53,0.72)');
    text(ctx, label, x, y - hgt * 1.34 + Math.max(20, w * 0.21) / 2, Math.max(11, Math.min(20, w * 0.11)), '#fff8e6');
  }
}

function drawItemBox(ctx, x, y, size, time, seedPhase) {
  const bob = Math.sin(time * 3.4 + seedPhase) * size * 0.12;
  const squash = 0.72 + Math.abs(Math.sin(time * 2.2 + seedPhase)) * 0.28;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(20,10,40,0.30)';
  ctx.beginPath(); ctx.ellipse(0, size * 0.72 - bob, size * 0.5, size * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 1.25);
  glow.addColorStop(0, 'rgba(255,225,130,0.75)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, size * 1.25, 0, Math.PI * 2); ctx.fill();
  const s = size / 2;
  // top face
  poly(ctx, -s * squash, -s * 0.72, 0, -s * 1.12, s * squash, -s * 0.72, 0, -s * 0.34, '#ffe29a');
  // left face
  poly(ctx, -s * squash, -s * 0.72, 0, -s * 0.34, 0, s * 0.72, -s * squash, s * 0.34, '#ffb703');
  // right face
  poly(ctx, s * squash, -s * 0.72, 0, -s * 0.34, 0, s * 0.72, s * squash, s * 0.34, '#fb8500');
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = Math.max(2, size * 0.045);
  ctx.strokeRect(-s * squash, -s * 0.72, s * squash * 2, s * 1.06);
  if (size > 26) text(ctx, '?', 0, -s * 0.08, size * 0.62, '#ffffff');
  // sparkles
  ctx.fillStyle = '#fff7cc';
  for (let i = 0; i < 4; i++) {
    const a = time * 2.6 + seedPhase + i * (Math.PI / 2);
    const sx = Math.cos(a) * size * 0.72, sy = Math.sin(a) * size * 0.5 - size * 0.15;
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.6, size * 0.045), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawGantry(ctx, seg, w, h, time, lights) {
  const p = seg.p1.screen;
  if (p.w < 30) return;
  const x1 = p.x - p.w * 1.18, x2 = p.x + p.w * 1.18;
  const top = p.y - p.w * 1.05;
  const postW = Math.max(4, p.w * 0.07);
  ctx.fillStyle = '#2b2b3a';
  ctx.fillRect(x1 - postW / 2, top, postW, p.y - top);
  ctx.fillRect(x2 - postW / 2, top, postW, p.y - top);
  // chequered posts
  const sq = Math.max(6, p.w * 0.09);
  for (let yy = top; yy < p.y - sq; yy += sq) {
    const row = Math.floor((yy - top) / sq);
    ctx.fillStyle = row % 2 ? '#f8f9fa' : '#212529';
    ctx.fillRect(x1 - postW / 2, yy, postW, sq);
    ctx.fillStyle = row % 2 ? '#212529' : '#f8f9fa';
    ctx.fillRect(x2 - postW / 2, yy, postW, sq);
  }
  // banner
  const bh = Math.max(18, p.w * 0.34);
  const grad = ctx.createLinearGradient(x1, top, x2, top);
  grad.addColorStop(0, '#7b2ff7'); grad.addColorStop(0.5, '#f107a3'); grad.addColorStop(1, '#ff8c42');
  rr(ctx, x1 - postW, top - bh * 0.25, (x2 - x1) + postW * 2, bh, bh * 0.22, grad, '#fff3d6');
  if (p.w > 90) text(ctx, '★ POCKET COMET GP ★', p.x, top + bh * 0.26, Math.min(64, bh * 0.52), '#ffffff');
  // start lights
  if (lights !== null && p.w > 60) {
    const lw = Math.min(150, p.w * 0.5), lh = lw * 0.30;
    rr(ctx, p.x - lw / 2, top + bh * 0.95, lw, lh, lh * 0.3, 'rgba(20,12,40,0.92)', '#ffd166');
    for (let i = 0; i < 3; i++) {
      const on = lights === 'go' ? true : i < lights;
      ctx.fillStyle = lights === 'go' ? '#2ee66b' : (on ? '#ff3348' : '#5a2432');
      ctx.beginPath();
      ctx.arc(p.x - lw * 0.30 + i * lw * 0.30, top + bh * 0.95 + lh / 2, lh * 0.30, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // pennant strings
  ctx.strokeStyle = 'rgba(255,248,230,0.9)';
  ctx.lineWidth = Math.max(1.5, p.w * 0.012);
  const cols = ['#ff5964', '#ffd166', '#35d0ba', '#7b61ff', '#ff8fab'];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const fx = x1 + (x2 - x1) * t;
    const fy = top - bh * 0.28 - Math.sin(t * Math.PI) * p.w * 0.10 + Math.sin(time * 3 + i) * 2;
    if (i < 14) {
      const t2 = (i + 1) / 14;
      ctx.beginPath(); ctx.moveTo(fx, fy);
      ctx.lineTo(x1 + (x2 - x1) * t2, top - bh * 0.28 - Math.sin(t2 * Math.PI) * p.w * 0.10);
      ctx.stroke();
    }
    ctx.fillStyle = cols[i % cols.length];
    const fs = Math.max(5, p.w * 0.07);
    ctx.beginPath();
    ctx.moveTo(fx - fs * 0.5, fy); ctx.lineTo(fx + fs * 0.5, fy); ctx.lineTo(fx, fy + fs);
    ctx.closePath(); ctx.fill();
  }
}

function drawArch(ctx, seg, time) {
  const p = seg.p1.screen;
  if (p.w < 24) return;
  const x1 = p.x - p.w * 1.12, x2 = p.x + p.w * 1.12;
  const top = p.y - p.w * 0.92;
  ctx.strokeStyle = '#35d0ba';
  ctx.lineWidth = Math.max(3, p.w * 0.05);
  ctx.beginPath();
  ctx.moveTo(x1, p.y);
  ctx.quadraticCurveTo(p.x, top - p.w * 0.25, x2, p.y);
  ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = Math.max(2, p.w * 0.022);
  ctx.beginPath();
  ctx.moveTo(x1, p.y - p.w * 0.06);
  ctx.quadraticCurveTo(p.x, top - p.w * 0.30, x2, p.y - p.w * 0.06);
  ctx.stroke();
  if (p.w > 110) text(ctx, '✦', p.x, top - p.w * 0.16 + Math.sin(time * 4) * 3, p.w * 0.16, '#fff3b0');
}

// ---------------------------------------------------------------- scene
export function drawScene(ctx, w, h, game) {
  const { track, position, playerX, speedRatio, time } = game;
  drawSky(ctx, w, h, game.skyOff, game.hillOff, time);

  const baseSeg = track.findSegment(position);
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerSeg = track.findSegment(position + PLAYER_Z);
  const playerPct = ((position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;

  let maxy = h;
  let x = 0;
  let dx = -(baseSeg.curve * basePct);
  const drawn = [];

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.count];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2.1) * 0.82;
    seg.clip = maxy;
    const camZ = position - (seg.looped ? track.length : 0);
    project(seg.p1, playerX * ROAD_W - x, playerY + CAM_H, camZ, w, h);
    project(seg.p2, playerX * ROAD_W - x - dx, playerY + CAM_H, camZ, w, h);
    x += dx;
    dx += seg.curve;
    seg.drawn = false;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
    seg.drawn = true;
    drawn.push(seg);

    const c = PAL[seg.color];
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    // grass
    ctx.fillStyle = c.grass;
    ctx.fillRect(0, p2.y, w, p1.y - p2.y);
    // grass mowing stripes near the road
    ctx.fillStyle = seg.color === 'light' ? 'rgba(255,255,255,0.05)' : 'rgba(0,60,30,0.08)';
    ctx.fillRect(0, p2.y, w, Math.max(1, (p1.y - p2.y) / 2));
    const r1 = p1.w * 0.14, r2 = p2.w * 0.14;
    // rumble strips
    poly(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, c.rumble);
    poly(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, c.rumble);
    // road
    poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
    // chequered start line
    if (seg.chequer) {
      const cols = 10;
      for (let i = 0; i < cols; i++) {
        const fx1 = p1.x - p1.w + (2 * p1.w * i) / cols;
        const fx2 = p1.x - p1.w + (2 * p1.w * (i + 1)) / cols;
        const gx1 = p2.x - p2.w + (2 * p2.w * i) / cols;
        const gx2 = p2.x - p2.w + (2 * p2.w * (i + 1)) / cols;
        poly(ctx, fx1, p1.y, fx2, p1.y, gx2, p2.y, gx1, p2.y, i % 2 ? '#212529' : '#f8f9fa');
      }
    }
    // grid slots painted behind the line
    if (game.gridPaint && seg.index >= track.count - 14) {
      ctx.fillStyle = 'rgba(255,248,230,0.75)';
      const slotW = p1.w * 0.34;
      for (const off of [-0.42, 0.42]) {
        const gx = p1.x + off * p1.w;
        ctx.fillRect(gx - slotW / 2, p1.y - Math.max(2, p1.w * 0.02), slotW, Math.max(2, p1.w * 0.02));
      }
    }
    // boost pad chevrons
    if (seg.pad !== 0) {
      const cx1 = p1.x + seg.pad * p1.w, cx2 = p2.x + seg.pad * p2.w;
      const pw1 = p1.w * 0.30, pw2 = p2.w * 0.30;
      const pulse = 0.65 + Math.sin(time * 8 + seg.index) * 0.35;
      ctx.fillStyle = `rgba(53,212,255,${pulse})`;
      poly(ctx, cx1 - pw1, p1.y, cx1, p1.y - (p1.y - p2.y) * 0.9, cx1 + pw1, p1.y, cx1, p1.y - (p1.y - p2.y) * 0.35, ctx.fillStyle);
      ctx.fillStyle = `rgba(255,214,90,${pulse})`;
      poly(ctx, cx2 - pw2, p2.y, cx2, p2.y - (p1.y - p2.y) * 0.4, cx2 + pw2, p2.y, cx2, p2.y, ctx.fillStyle);
    }
    // lane lines
    if (seg.color === 'light') {
      const lw1 = Math.max(1, p1.w * 0.018), lw2 = Math.max(1, p2.w * 0.018);
      for (const laneOff of [-1 / 3, 1 / 3]) {
        const lx1 = p1.x + laneOff * p1.w, lx2 = p2.x + laneOff * p2.w;
        poly(ctx, lx1 - lw1, p1.y, lx1 + lw1, p1.y, lx2 + lw2, p2.y, lx2 - lw2, p2.y, c.lane);
      }
    }
    // edge glow lines
    ctx.fillStyle = 'rgba(255,209,102,0.85)';
    const ew1 = Math.max(1, p1.w * 0.012), ew2 = Math.max(1, p2.w * 0.012);
    poly(ctx, p1.x - p1.w, p1.y, p1.x - p1.w + ew1, p1.y, p2.x - p2.w + ew2, p2.y, p2.x - p2.w, p2.y, ctx.fillStyle);
    poly(ctx, p1.x + p1.w - ew1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w - ew2, p2.y, ctx.fillStyle);

    if (seg.fog > 0.02) {
      ctx.fillStyle = `rgba(255,190,150,${seg.fog * 0.55})`;
      ctx.fillRect(0, p2.y, w, p1.y - p2.y);
    }
    maxy = p1.y;
  }

  // Sprites, item boxes and rival karts, far to near.
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = track.segments[(baseSeg.index + n) % track.count];
    if (!seg.drawn) continue;
    const p = seg.p1.screen;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, seg.clip);
    ctx.clip();
    for (const spr of seg.sprites) {
      if (spr.kind === 'arch') { drawArch(ctx, seg, time); continue; }
      if (p.w > w * 0.34) continue;
      const destX = p.x + spr.offset * p.w;
      drawDecor(ctx, spr.kind, destX, p.y, p.w * spr.scale, spr.seed, time);
    }
    if (seg.gantry) drawGantry(ctx, seg, w, h, time, game.lights);
    for (const item of seg.items) {
      if (item.taken > time) continue;
      const ix = p.x + item.offset * p.w;
      drawItemBox(ctx, ix, p.y - p.w * 0.26, Math.max(8, p.w * 0.30), time, item.offset * 7 + seg.index);
    }
    for (const kart of seg.karts) {
      const scale = seg.p1.screen.scale;
      const kx = p.x + (scale * kart.offset * ROAD_W * w) / 2;
      const kw = Math.max(6, p.w * 0.40);
      drawKart(ctx, kx, p.y, kw, kart.racer, {
        steer: kart.steer || 0,
        flame: kart.flame || 0,
        shield: kart.shieldUntil > time,
        spin: kart.spinUntil > time ? time : 0,
        time,
        namePlate: true,
        bounce: Math.sin(time * 18 + kart.racer.number * 3) * kw * 0.012 * (kart.speedRatio || 0),
      });
    }
    ctx.restore();
  }

  // Dropped slick jam puddles
  for (const slick of game.slicks) {
    const seg = track.findSegment(slick.z);
    if (!seg.drawn) continue;
    const p = seg.p1.screen;
    const sx = p.x + slick.offset * p.w;
    ctx.fillStyle = 'rgba(90,30,140,0.85)';
    ctx.beginPath(); ctx.ellipse(sx, p.y, p.w * 0.30, Math.max(2, p.w * 0.07), 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,150,220,0.8)';
    ctx.beginPath(); ctx.ellipse(sx - p.w * 0.08, p.y - p.w * 0.02, p.w * 0.10, Math.max(1, p.w * 0.025), 0, 0, Math.PI * 2); ctx.fill();
  }

  // Particles (drift sparks, boost trail, confetti, pickup burst)
  for (const pt of game.particles) {
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    if (pt.confetti) {
      ctx.save();
      ctx.translate(pt.x * w, pt.y * h);
      ctx.rotate(pt.rot);
      ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(pt.x * w, pt.y * h, pt.size, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Player kart, big at the bottom.
  const playerW = Math.min(w * 0.235, 302) * (1 + speedRatio * 0.04);
  const bounce = Math.sin(time * 22) * 2.2 * speedRatio + (game.offroad ? Math.sin(time * 47) * 3.4 : 0);
  drawKart(ctx, w / 2 + game.steerVisual * w * 0.012, h * 0.985, playerW, game.player, {
    steer: game.steerVisual,
    flame: game.boosting ? 1 : (speedRatio > 0.92 ? 0.35 : 0),
    shield: game.shieldUntil > time,
    spin: game.spinUntil > time ? time : 0,
    time,
    bounce,
  });

  // Speed streaks while boosting
  if (game.boosting || speedRatio > 0.96) {
    ctx.strokeStyle = 'rgba(200,245,255,0.55)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + time * 0.7;
      const r1 = h * (0.34 + ((i * 37) % 10) / 40);
      const cx = w / 2 + Math.cos(a) * r1 * 1.5;
      const cy = h * 0.52 + Math.sin(a) * r1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 30);
      ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- HUD
const ITEM_INFO = {
  pepper: { icon: '🌶', label: 'TURBO PEPPER' },
  shield: { icon: '🫧', label: 'BUBBLE SHIELD' },
  star: { icon: '★', label: 'COMET STAR' },
  jam: { icon: '🍇', label: 'SLICK JAM' },
};

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

const MAP_PTS = [
  [0.50, 0.92], [0.78, 0.86], [0.92, 0.66], [0.84, 0.44], [0.95, 0.24],
  [0.72, 0.08], [0.44, 0.16], [0.30, 0.34], [0.10, 0.30], [0.08, 0.58],
  [0.26, 0.76], [0.38, 0.88],
];

export function drawHud(ctx, w, h, game) {
  const u = Math.min(w, h * 1.6) / 1280;
  const pad = 18 * u + 6;
  // LAP panel (top-left)
  rr(ctx, pad, pad, 196 * u + 40, 94 * u + 24, 16, 'rgba(27,16,53,0.78)', 'rgba(255,209,102,0.9)');
  text(ctx, 'LAP', pad + 52 * u + 10, pad + 26 * u + 8, 24 * u + 8, '#ffd166', 'center');
  text(ctx, `${Math.min(game.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, pad + 140 * u + 26, pad + 42 * u + 10, 52 * u + 16, '#ffffff');
  text(ctx, fmtTime(game.raceTime), pad + 70 * u + 14, pad + 80 * u + 18, 20 * u + 7, '#bde0fe');
  // POSITION panel (top-right)
  const pw = 196 * u + 40;
  rr(ctx, w - pad - pw, pad, pw, 94 * u + 24, 16, 'rgba(27,16,53,0.78)', 'rgba(255,89,100,0.95)');
  text(ctx, 'POS', w - pad - pw + 52 * u + 10, pad + 26 * u + 8, 24 * u + 8, '#ff8fab');
  const suffix = ['st', 'nd', 'rd'][game.place - 1] || 'th';
  text(ctx, `${game.place}${suffix}`, w - pad - pw + 132 * u + 24, pad + 42 * u + 10, 52 * u + 16, '#ffffff');
  text(ctx, `of ${game.racers.length} karts`, w - pad - pw / 2, pad + 80 * u + 18, 20 * u + 7, '#bde0fe');
  // Standings ticker (right, under POS)
  const tx = w - pad - 196 * u - 36;
  rr(ctx, tx, pad + 104 * u + 30, 196 * u + 36, game.standings.length * (26 * u + 8) + 16, 14, 'rgba(27,16,53,0.62)');
  game.standings.forEach((r, i) => {
    const yy = pad + 104 * u + 30 + 22 + i * (26 * u + 8);
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(tx + 22, yy, 8 * u + 3, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}. ${r.short || r.name}`, tx + 40, yy, 19 * u + 7, r.isPlayer ? '#ffd166' : '#f4f1de', 'left', r.isPlayer ? 900 : 700);
  });
  // Item slot (top-center)
  const slot = 92 * u + 30;
  const sx = w / 2 - slot / 2, sy = pad;
  rr(ctx, sx, sy, slot, slot, 18, 'rgba(27,16,53,0.82)', game.item ? '#ffd166' : 'rgba(255,255,255,0.45)');
  if (game.roulette > 0) {
    const icons = ['🌶', '🫧', '★', '🍇'];
    text(ctx, icons[Math.floor(game.time * 14) % 4], w / 2, sy + slot / 2, slot * 0.52, '#ffffff');
  } else if (game.item) {
    text(ctx, ITEM_INFO[game.item].icon, w / 2, sy + slot * 0.42, slot * 0.5, '#ffd166');
    text(ctx, ITEM_INFO[game.item].label, w / 2, sy + slot * 0.82, Math.max(11, slot * 0.13), '#ffffff');
  } else {
    text(ctx, '?', w / 2, sy + slot / 2, slot * 0.55, 'rgba(255,255,255,0.55)');
  }
  if (game.phase !== 'grid') {
    text(ctx, game.item ? 'SPACE = USE ITEM' : 'GRAB A ? BOX', w / 2, sy + slot + 18 * u + 6, 17 * u + 6, '#fff3d6');
  }
  // Minimap (bottom-left)
  const mw = 188 * u + 42, mh = 150 * u + 36;
  const mx = pad, my = h - pad - mh;
  rr(ctx, mx, my, mw, mh, 16, 'rgba(27,16,53,0.72)', 'rgba(126,232,250,0.8)');
  text(ctx, 'SUNSET LOOP', mx + mw / 2, my + 20 * u + 6, 17 * u + 6, '#7ee8fa');
  ctx.strokeStyle = '#f4f1de';
  ctx.lineWidth = Math.max(5, 9 * u);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  MAP_PTS.forEach(([px, py], i) => {
    const X = mx + 16 + px * (mw - 32), Y = my + 34 * u + 12 + py * (mh - 52 * u - 24);
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4a4e69';
  ctx.lineWidth = Math.max(3, 5 * u);
  ctx.stroke();
  for (const r of game.racers) {
    const t = ((((r.progress % game.track.length) + game.track.length) % game.track.length) / game.track.length) * MAP_PTS.length;
    const i0 = Math.floor(t) % MAP_PTS.length;
    const i1 = (i0 + 1) % MAP_PTS.length;
    const f = t - Math.floor(t);
    const px = MAP_PTS[i0][0] + (MAP_PTS[i1][0] - MAP_PTS[i0][0]) * f;
    const py = MAP_PTS[i0][1] + (MAP_PTS[i1][1] - MAP_PTS[i0][1]) * f;
    const X = mx + 16 + px * (mw - 32), Y = my + 34 * u + 12 + py * (mh - 52 * u - 24);
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(X, Y, r.isPlayer ? 9 * u + 4 : 6 * u + 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 2; ctx.stroke();
  }
  // Speedometer (bottom-right)
  const cx = w - pad - 82 * u - 26, cy = h - pad - 70 * u - 22, rad = 76 * u + 24;
  ctx.fillStyle = 'rgba(27,16,53,0.78)';
  ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 3; ctx.stroke();
  const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = rad * 0.13;
  ctx.beginPath(); ctx.arc(cx, cy, rad * 0.78, a0, a1); ctx.stroke();
  ctx.strokeStyle = game.boosting ? '#35c4ff' : '#ff5964';
  ctx.beginPath(); ctx.arc(cx, cy, rad * 0.78, a0, a0 + (a1 - a0) * clamp(game.speedRatio, 0, 1.15) / 1.15); ctx.stroke();
  text(ctx, String(Math.round(game.speedRatio * 148)), cx, cy - rad * 0.08, rad * 0.52, '#ffffff');
  text(ctx, 'km/h', cx, cy + rad * 0.34, rad * 0.22, '#ffd166');
  // Drift meter (above the minimap, clear of the player kart)
  if (game.driftCharge > 0.02 || game.drifting) {
    const dw = mw, dx0 = mx, dy = my - 44 * u - 16;
    rr(ctx, dx0, dy, dw, 22 * u + 8, 11, 'rgba(27,16,53,0.78)');
    const grad = ctx.createLinearGradient(dx0, 0, dx0 + dw, 0);
    grad.addColorStop(0, '#35c4ff'); grad.addColorStop(0.6, '#ffd166'); grad.addColorStop(1, '#ff5964');
    rr(ctx, dx0 + 3, dy + 3, (dw - 6) * clamp(game.driftCharge, 0, 1), 22 * u + 2, 9, grad);
    text(ctx, game.driftCharge >= 1 ? 'DRIFT BOOST READY!' : 'DRIFT…', dx0 + dw / 2, dy - 15 * u - 4, 20 * u + 7, '#ffffff');
  }
  // Centre banner messages
  if (game.banner) {
    const scale = 1 + Math.max(0, 0.22 - (game.bannerAge || 0)) * 0.9;
    text(ctx, game.banner, w / 2, h * 0.30, Math.min(w * 0.068, 74 * u + 26) * scale, game.bannerColor || '#ffd166');
    if (game.bannerSub) text(ctx, game.bannerSub, w / 2, h * 0.30 + 52 * u + 18, 27 * u + 9, '#ffffff');
  }
  // Title ribbon on the grid
  if (game.phase === 'grid') {
    text(ctx, 'POCKET COMET GP', w / 2, h * 0.192, Math.min(w * 0.052, 54 * u + 18), '#ffffff');
    text(ctx, '8 karts · 3 laps · items, drifts & one very smug comet', w / 2, h * 0.192 + 38 * u + 12, 22 * u + 7, '#ffe9a8');
  }
  // Controls hint
  text(ctx, 'A/D or ←→ steer · W/↑ gas · S/↓ brake · SHIFT drift · SPACE item · mouse hold = gas · P pause · M mute',
    w / 2, h - 16 * u - 6, Math.max(12, 17 * u + 5), 'rgba(255,248,230,0.92)');
  if (game.paused) {
    ctx.fillStyle = 'rgba(20,10,45,0.55)';
    ctx.fillRect(0, 0, w, h);
    text(ctx, 'PAUSED', w / 2, h * 0.42, 72 * u + 24, '#ffffff');
    text(ctx, 'P or click to keep racing', w / 2, h * 0.42 + 58 * u + 18, 26 * u + 9, '#ffe9a8');
  }
  if (game.phase === 'finished' && game.showResults) drawResults(ctx, w, h, game, u);
}

function drawResults(ctx, w, h, game, u) {
  ctx.fillStyle = 'rgba(20,10,45,0.45)';
  ctx.fillRect(0, 0, w, h);
  const bw = Math.min(w * 0.52, 560), bh = Math.min(h * 0.78, 560);
  const bx = w / 2 - bw / 2, by = h / 2 - bh / 2;
  rr(ctx, bx, by, bw, bh, 24, 'rgba(27,16,53,0.92)', '#ffd166');
  const place = game.finalPlace || game.place;
  text(ctx, place === 1 ? '🏆 YOU WIN!' : `FINISHED ${place}${['st', 'nd', 'rd'][place - 1] || 'th'}`,
    w / 2, by + 52 * u + 18, 54 * u + 18, place === 1 ? '#ffd166' : '#ffffff');
  text(ctx, `Sunset Loop · ${fmtTime(game.raceTime)} · best lap ${fmtTime(game.bestLap || game.raceTime)}`,
    w / 2, by + 96 * u + 30, 22 * u + 8, '#bde0fe');
  game.standings.forEach((r, i) => {
    const yy = by + 140 * u + 44 + i * (40 * u + 13);
    if (i === 0) text(ctx, '👑', bx + 44, yy, 26 * u + 9, '#ffd166');
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(bx + 84, yy, 13 * u + 5, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}.  ${r.name}`, bx + 112, yy, 26 * u + 9, r.isPlayer ? '#ffd166' : '#f4f1de', 'left');
    text(ctx, r.finishTime ? fmtTime(r.finishTime) : '—', bx + bw - 36, yy, 24 * u + 8, '#bde0fe', 'right');
  });
  text(ctx, 'ENTER / click — race again', w / 2, by + bh - 34 * u - 12, 24 * u + 8, '#ffe9a8');
}
