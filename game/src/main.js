// Pocket Comet GP — an original kart racer on the Sunset Loop.
// Eight karts, three laps, item boxes, drift boost, bubble shields,
// turbo peppers, comet stars and slick jam. Keyboard + mouse, offline.

import { buildTrack, SEG_LEN, TOTAL_LAPS, clamp, makeRng } from './track.js';
import { drawScene, drawHud, PLAYER_Z } from './render.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const autoDrive = params.has('auto'); // attract / demo mode: the comet drives itself
const rng = makeRng(seed * 7919 + 13);
const sound = new SoundBank();

const MAX_SPEED = 12100;
const BOOST_SPEED = 16800;
const ACCEL = 7200;
const BRAKE = -15000;
const DECEL = -2600;
const OFFROAD_LIMIT = 4600;
const CENTRIFUGAL = 0.30;

const RACER_DEFS = [
  { name: 'YOU · Comet', short: 'Comet', number: 7, color: '#e63946', color2: '#ff8fa3', helmet: '#ff5964', suit: '#3861fb', scarf: '#ffd166', isPlayer: true },
  { name: 'Zuzu', number: 3, color: '#7b2ff7', color2: '#c77dff', helmet: '#9d4edd', suit: '#3a0ca3', scarf: '#7ee8fa' },
  { name: 'Pico', number: 11, color: '#06d6a0', color2: '#8affd1', helmet: '#06d6a0', suit: '#073b4c', scarf: '#ffd166' },
  { name: 'Miso', number: 5, color: '#ffb703', color2: '#ffe29a', helmet: '#fb8500', suit: '#9d0208', scarf: '#ffffff' },
  { name: 'Bramble', number: 9, color: '#2a9d8f', color2: '#95d5b2', helmet: '#40916c', suit: '#1b4332', scarf: '#ffb703' },
  { name: 'Nori', number: 2, color: '#4361ee', color2: '#90e0ef', helmet: '#4361ee', suit: '#03045e', scarf: '#ff8fab' },
  { name: 'Taffy', number: 8, color: '#ff70a6', color2: '#ffb3c6', helmet: '#ff70a6', suit: '#7209b7', scarf: '#caffbf' },
  { name: 'Orbit', number: 4, color: '#f4845f', color2: '#f7b267', helmet: '#f27059', suit: '#283618', scarf: '#90e0ef' },
];

const game = {
  track: buildTrack(seed),
  phase: 'grid', // grid -> countdown -> racing -> finished
  time: 0,
  raceTime: 0,
  lapStart: 0,
  bestLap: 0,
  countdown: 3.6,
  lights: 0,
  position: 0,
  playerX: 0,
  speed: 0,
  speedRatio: 0,
  steerVisual: 0,
  offroad: false,
  drifting: false,
  driftCharge: 0,
  boosting: false,
  boostUntil: 0,
  shieldUntil: 0,
  starUntil: 0,
  spinUntil: 0,
  item: null,
  roulette: 0,
  lap: 1,
  place: 8,
  finalPlace: 0,
  showResults: false,
  finishTimer: 0,
  banner: '',
  bannerSub: '',
  bannerT: 0,
  bannerColor: '#ffd166',
  skyOff: 0,
  hillOff: 0,
  gridPaint: true,
  paused: false,
  particles: [],
  slicks: [],
  racers: [],
  standings: [],
  player: null,
};

function resetRace() {
  game.phase = 'grid';
  game.raceTime = 0;
  game.lapStart = 0;
  game.bestLap = 0;
  game.countdown = 3.6;
  game.lights = 0;
  game.playerX = 0;
  game.speed = 0;
  game.speedRatio = 0;
  game.item = null;
  game.roulette = 0;
  game.lap = 1;
  game.place = 8;
  game.finalPlace = 0;
  game.showResults = false;
  game.banner = '';
  game.bannerSub = '';
  game.particles = [];
  game.slicks = [];
  game.boostUntil = 0;
  game.shieldUntil = 0;
  game.starUntil = 0;
  game.spinUntil = 0;
  game.driftCharge = 0;
  game.drifting = false;
  for (const seg of game.track.segments) for (const it of seg.items) it.taken = 0;

  // Grid: two columns behind the line, player last with a clear view
  // of the whole field, the gantry and the first item row ahead.
  game.racers = RACER_DEFS.map((def, i) => {
    const slot = def.isPlayer ? 7 : i - 1;
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    return {
      ...def,
      progress: -1200 - row * 1050,
      lane: col === 0 ? -0.42 : 0.42,
      laneTarget: col === 0 ? -0.42 : 0.42,
      speed: 0,
      topSpeed: def.isPlayer ? MAX_SPEED : 10950 + rng() * 1200,
      skill: 0.95 + rng() * 0.11,
      steer: 0,
      flame: 0,
      speedRatio: 0,
      shieldUntil: 0,
      spinUntil: 0,
      finishTime: 0,
      place: slot + 1,
      offset: col === 0 ? -0.42 : 0.42,
      racer: null,
    };
  });
  for (const r of game.racers) r.racer = r;
  game.player = game.racers[0];
  game.player.progress = -1200 - 4 * 1050;
  game.player.lane = 0;
  syncPosition();
  updateStandings();
}

function syncPosition() {
  const L = game.track.length;
  game.position = (((game.player.progress - PLAYER_Z) % L) + L) % L;
}

function setBanner(main, sub = '', color = '#ffd166', hold = 2.2) {
  game.banner = main;
  game.bannerSub = sub;
  game.bannerColor = color;
  game.bannerT = hold;
  game.bannerAge = 0;
}

function updateStandings() {
  game.standings = [...game.racers].sort((a, b) => b.progress - a.progress);
  game.standings.forEach((r, i) => { r.place = i + 1; });
  game.place = game.player.place;
}

function burst(x, y, colors, count = 26, confetti = false) {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x, y,
      vx: (rng() - 0.5) * 0.55,
      vy: -(0.25 + rng() * 0.75),
      life: 0.9 + rng() * 0.9,
      size: confetti ? 7 + rng() * 8 : 2.5 + rng() * 4,
      color: colors[Math.floor(rng() * colors.length)],
      confetti,
      rot: rng() * Math.PI,
      vr: (rng() - 0.5) * 9,
    });
  }
}

function confettiRain() {
  const colors = ['#ff5964', '#ffd166', '#35d0ba', '#7b61ff', '#ff8fab', '#7ee8fa'];
  for (let i = 0; i < 210; i++) {
    game.particles.push({
      x: rng(), y: -0.05 - rng() * 0.35,
      vx: (rng() - 0.5) * 0.08,
      vy: 0.22 + rng() * 0.3,
      life: 2.4 + rng() * 1.6,
      size: 7 + rng() * 9,
      color: colors[i % colors.length],
      confetti: true,
      rot: rng() * Math.PI,
      vr: (rng() - 0.5) * 10,
    });
  }
}

const ITEMS = ['pepper', 'shield', 'star', 'jam'];
function rollItem() {
  // Racers further back draw stronger items; the leader mostly gets jam.
  const r = rng();
  if (game.place >= 6) return r < 0.42 ? 'star' : r < 0.78 ? 'pepper' : 'shield';
  if (game.place >= 3) return r < 0.38 ? 'pepper' : r < 0.66 ? 'shield' : r < 0.86 ? 'jam' : 'star';
  return r < 0.45 ? 'jam' : r < 0.78 ? 'shield' : 'pepper';
}

function useItem() {
  if (!game.item || game.phase !== 'racing') return;
  const item = game.item;
  game.item = null;
  if (item === 'pepper') {
    game.boostUntil = game.time + 2.3;
    setBanner('🌶 TURBO PEPPER!', '', '#ff8c42', 1.1);
    sound.boost();
  } else if (item === 'shield') {
    game.shieldUntil = game.time + 7;
    game.boostUntil = Math.max(game.boostUntil, game.time + 0.8);
    setBanner('🫧 BUBBLE SHIELD!', '', '#7ee8fa', 1.1);
    sound.shield();
  } else if (item === 'star') {
    game.starUntil = game.time + 4.6;
    game.shieldUntil = game.time + 4.6;
    game.boostUntil = game.time + 4.6;
    setBanner('★ COMET STAR! ★', 'nothing can stop you', '#ffd166', 1.4);
    sound.fanfare();
    burst(0.5, 0.72, ['#ffd166', '#fff3b0', '#ff8fab'], 40);
  } else if (item === 'jam') {
    game.slicks.push({ z: ((game.player.progress - 700) % game.track.length + game.track.length) % game.track.length, offset: game.playerX, born: game.time });
    setBanner('🍇 SLICK JAM DROPPED!', '', '#c77dff', 1.1);
    sound.pickup();
  }
}

// ------------------------------------------------------------ input
const keys = new Set();
let mouseX = 0.5;
let mouseDown = false;
let mouseSeen = false;

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  sound.ensure();
  if (k === ' ' || k === 'e') useItem();
  if (k === 'm') setBanner(sound.toggleMute() ? 'MUTED' : 'SOUND ON', '', '#ffffff', 0.9);
  if (k === 'p' || k === 'escape') game.paused = !game.paused;
  if (k === 'enter') advance();
  if (k === 'r' && game.phase === 'finished') { resetRace(); startCountdown(); }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointermove', (e) => {
  mouseSeen = true;
  mouseX = e.clientX / innerWidth;
});
canvas.addEventListener('pointerdown', (e) => {
  sound.ensure();
  mouseDown = true;
  mouseSeen = true;
  mouseX = e.clientX / innerWidth;
  if (game.paused) { game.paused = false; return; }
  advance();
});
addEventListener('pointerup', () => { mouseDown = false; });
canvas.addEventListener('dblclick', () => useItem());

function advance() {
  if (game.phase === 'grid') startCountdown();
  else if (game.phase === 'finished' && game.showResults) { resetRace(); startCountdown(); }
}

function startCountdown() {
  if (game.phase !== 'grid') return;
  game.phase = 'countdown';
  game.countdown = 3.6;
  game.lights = 0;
  setBanner('READY?', 'hold ↑ for a rocket start… not too early!', '#ffffff', 3.4);
}

function inputState() {
  if (autoDrive) {
    const L = game.track.length;
    const seg = game.track.findSegment(((game.player.progress % L) + L) % L);
    return {
      steer: clamp(seg.curve * 0.24 - game.playerX * 0.32, -1, 1),
      up: true,
      down: false,
      drift: Math.abs(seg.curve) > 3.6,
    };
  }
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  const up = keys.has('arrowup') || keys.has('w') || mouseDown;
  const down = keys.has('arrowdown') || keys.has('s');
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  if (steer === 0 && mouseSeen && mouseDown) steer = clamp((mouseX - 0.5) * 2.6, -1, 1);
  return {
    steer,
    up,
    down,
    drift: keys.has('shift'),
  };
}

// ------------------------------------------------------------ update
function updateRivals(dt) {
  const L = game.track.length;
  for (const r of game.racers) {
    if (r.isPlayer) continue;
    const seg = game.track.findSegment(((r.progress % L) + L) % L);
    let target = r.topSpeed * r.skill;
    target *= 1 - Math.min(0.20, Math.abs(seg.curve) * 0.028);
    // Gentle rubber-banding keeps the pack in sight and the race honest.
    const gap = r.progress - game.player.progress;
    if (gap > 9000) target *= 0.94;
    else if (gap < -9000) target *= 1.05;
    if (r.spinUntil > game.time) target = 1800;
    if (game.phase === 'grid' || game.phase === 'countdown') target = 0;
    const accel = target > r.speed ? 5200 : 9000;
    r.speed += clamp(target - r.speed, -accel * dt, accel * dt);
    r.progress += r.speed * dt;
    r.speedRatio = r.speed / MAX_SPEED;
    r.flame = r.speed > r.topSpeed * 0.97 && rng() < 0.4 ? 0.7 : 0;
    // Lane wandering + curve lean
    if (rng() < dt * 0.35) r.laneTarget = clamp((rng() - 0.5) * 1.25, -0.68, 0.68);
    const want = clamp(r.laneTarget - seg.curve * 0.045, -0.78, 0.78);
    r.steer = clamp((want - r.lane) * 2.4, -1, 1);
    r.lane += clamp(want - r.lane, -dt * 0.85, dt * 0.85);
    r.offset = r.lane;
    // Slick jam
    for (const slick of game.slicks) {
      const dz = Math.abs((((r.progress - slick.z) % L) + L) % L);
      const near = Math.min(dz, L - dz) < 260;
      if (near && Math.abs(r.lane - slick.offset) < 0.34 && r.spinUntil <= game.time && r.shieldUntil <= game.time) {
        r.spinUntil = game.time + 1.7;
        r.speed *= 0.35;
        if (Math.abs(gap) < 6000) { setBanner(`🍇 ${r.name} hit the jam!`, '', '#c77dff', 1.2); sound.spin(); }
      }
    }
    if (!r.finishTime && r.progress >= TOTAL_LAPS * L) r.finishTime = game.raceTime;
  }
}

function updatePlayer(dt) {
  const input = inputState();
  const L = game.track.length;
  const playerSeg = game.track.findSegment(((game.player.progress % L) + L) % L);
  const speedPct = game.speed / MAX_SPEED;
  const dx = dt * 2.35 * Math.max(0.25, speedPct);

  game.steerVisual += (input.steer - game.steerVisual) * Math.min(1, dt * 10);

  const wasDrifting = game.drifting;
  game.drifting = input.drift && Math.abs(input.steer) > 0.25 && speedPct > 0.52 && game.phase === 'racing';
  if (game.drifting) {
    game.driftCharge = Math.min(1, game.driftCharge + dt / 1.05);
    game.playerX += input.steer * dx * 1.45;
    if (rng() < 0.85) {
      game.particles.push({
        x: 0.5 - input.steer * 0.13, y: 0.94,
        vx: -input.steer * (0.25 + rng() * 0.4), vy: -(0.12 + rng() * 0.3),
        life: 0.45 + rng() * 0.4, size: 2.5 + rng() * 4.5,
        color: game.driftCharge >= 1 ? '#ff5964' : game.driftCharge > 0.5 ? '#ffd166' : '#7ee8fa',
        confetti: false, rot: 0, vr: 0,
      });
    }
  } else {
    game.playerX += input.steer * dx;
    if (wasDrifting && game.driftCharge >= 0.42) {
      game.boostUntil = Math.max(game.boostUntil, game.time + 0.7 + game.driftCharge * 1.5);
      setBanner(game.driftCharge >= 1 ? '🔥 MAX DRIFT BOOST!' : 'DRIFT BOOST!', '', '#35c4ff', 1.0);
      sound.boost();
    }
    game.driftCharge = Math.max(0, game.driftCharge - dt * 2.2);
  }
  // Centrifugal push on curves
  game.playerX -= dx * speedPct * playerSeg.curve * CENTRIFUGAL;
  game.playerX = clamp(game.playerX, -2.35, 2.35);
  game.offroad = Math.abs(game.playerX) > 1.02;

  game.boosting = game.time < game.boostUntil;
  const top = game.boosting ? BOOST_SPEED : MAX_SPEED;
  if (game.phase === 'racing' || game.phase === 'finished') {
    if (input.up) game.speed += ACCEL * dt * (game.boosting ? 1.5 : 1);
    else if (input.down) game.speed += BRAKE * dt;
    else game.speed += DECEL * dt;
    if (game.drifting) game.speed -= 900 * dt;
    if (game.offroad && game.speed > OFFROAD_LIMIT && !game.boosting) {
      game.speed += (OFFROAD_LIMIT - game.speed) * Math.min(1, dt * 2.4);
      if (rng() < 0.7) {
        game.particles.push({
          x: 0.5 + (rng() - 0.5) * 0.22, y: 0.96,
          vx: (rng() - 0.5) * 0.5, vy: -(0.2 + rng() * 0.4),
          life: 0.5, size: 3 + rng() * 5, color: '#95d5b2', confetti: false, rot: 0, vr: 0,
        });
      }
    }
  } else {
    game.speed = Math.max(0, game.speed - 6000 * dt);
  }
  if (game.spinUntil > game.time) game.speed = Math.min(game.speed, 2600);
  game.speed = clamp(game.speed, 0, top);
  game.speedRatio = game.speed / MAX_SPEED;
  game.player.progress += game.speed * dt;
  game.player.speed = game.speed;
  game.player.speedRatio = game.speedRatio;
  game.player.lane = game.playerX;
  game.player.offset = game.playerX;
  syncPosition();

  // Item boxes
  if (game.phase === 'racing' && !game.item && game.roulette <= 0) {
    for (const item of playerSeg.items) {
      if (item.taken <= game.time && Math.abs(game.playerX - item.offset) < 0.36) {
        item.taken = game.time + 7;
        game.roulette = 0.8;
        sound.pickup();
        burst(0.5, 0.62, ['#ffd166', '#fff3b0', '#7ee8fa'], 22);
        break;
      }
    }
  }
  if (game.roulette > 0) {
    game.roulette -= dt;
    if (game.roulette <= 0) {
      game.item = rollItem();
      sound.rouletteDone();
    }
  }
  // Boost pads
  if (playerSeg.pad !== 0 && Math.abs(game.playerX - playerSeg.pad) < 0.34 && game.phase === 'racing') {
    if (game.time >= game.boostUntil - 0.4) sound.boost();
    game.boostUntil = Math.max(game.boostUntil, game.time + 1.15);
  }
  // Rival contact
  for (const r of game.racers) {
    if (r.isPlayer) continue;
    const dz = r.progress - game.player.progress;
    if (Math.abs(dz) < 430 && Math.abs(game.playerX - r.lane) < 0.34 && game.phase === 'racing') {
      if (game.time < game.starUntil || game.time < game.shieldUntil) {
        if (r.spinUntil <= game.time) {
          r.spinUntil = game.time + 1.5;
          r.speed *= 0.4;
          setBanner(`💥 ${r.name} spun out!`, '', '#ffd166', 1.1);
          sound.spin();
          burst(0.5, 0.7, ['#ffd166', '#ff8fab', '#ffffff'], 26);
        }
      } else if (game.speed > r.speed) {
        game.speed = Math.max(r.speed * 0.9, game.speed * 0.72);
        game.playerX += (game.playerX < r.lane ? -1 : 1) * 0.16;
        sound.bump();
        burst(0.5, 0.8, ['#ffffff', '#ffd166'], 12);
      }
    }
  }
  // Lap + finish
  const newLap = Math.floor(game.player.progress / L) + 1;
  if (newLap > game.lap && game.phase === 'racing') {
    const lapTime = game.raceTime - game.lapStart;
    if (game.lap >= 1 && lapTime > 3) game.bestLap = game.bestLap ? Math.min(game.bestLap, lapTime) : lapTime;
    game.lapStart = game.raceTime;
    game.lap = newLap;
    if (newLap === TOTAL_LAPS) { setBanner('🏁 FINAL LAP!', 'bring it home, Comet', '#ff5964', 2.2); sound.lap(); }
    else if (newLap <= TOTAL_LAPS) { setBanner(`LAP ${newLap}/${TOTAL_LAPS}`, '', '#7ee8fa', 1.6); sound.lap(); }
  }
  if (game.phase === 'racing' && game.player.progress >= TOTAL_LAPS * L) {
    updateStandings();
    game.finalPlace = game.place;
    game.player.finishTime = game.raceTime;
    game.phase = 'finished';
    game.finishTimer = 0;
    game.showResults = false;
    setBanner(game.finalPlace === 1 ? '🏁 FINISH — 1st!' : `🏁 FINISH — ${game.finalPlace}${['st', 'nd', 'rd'][game.finalPlace - 1] || 'th'}!`,
      game.finalPlace === 1 ? 'Pocket Comet GP champion!' : 'the comet will get them next race',
      '#ffd166', 3.2);
    confettiRain();
    sound.fanfare();
    statusEl.textContent = `Finished ${game.finalPlace} of ${game.racers.length}`;
  }
}

function placeKartsOnTrack() {
  for (const seg of game.track.segments) if (seg.karts.length) seg.karts = [];
  const L = game.track.length;
  for (const r of game.racers) {
    if (r.isPlayer) continue;
    const seg = game.track.findSegment(((r.progress % L) + L) % L);
    seg.karts.push(r);
  }
}

function update(dt) {
  game.time += dt;
  game.bannerAge = (game.bannerAge || 0) + dt;
  if (game.bannerT > 0) {
    game.bannerT -= dt;
    if (game.bannerT <= 0 && game.phase !== 'grid') { game.banner = ''; game.bannerSub = ''; }
  }
  if (game.phase === 'countdown') {
    const before = Math.ceil(game.countdown);
    game.countdown -= dt;
    const now = Math.ceil(game.countdown);
    game.lights = clamp(4 - now, 0, 3);
    if (now !== before && now >= 1 && now <= 3) { setBanner(String(now), '', '#ff5964', 0.9); sound.beep(false); }
    if (game.countdown <= 0) {
      game.phase = 'racing';
      game.lights = 'go';
      game.lapStart = 0;
      const rocket = inputState().up;
      if (rocket) {
        game.boostUntil = game.time + 1.1;
        setBanner('GO! 🚀 ROCKET START!', '', '#2ee66b', 1.6);
      } else setBanner('GO!', '', '#2ee66b', 1.4);
      sound.beep(true);
      setTimeout(() => { if (game.lights === 'go') game.lights = null; }, 2600);
    }
  }
  if (game.phase === 'racing' || game.phase === 'finished') game.raceTime += dt;
  if (game.phase === 'finished') {
    game.finishTimer += dt;
    if (game.finishTimer > 3.0) game.showResults = true;
  }
  if (autoDrive && game.item && game.phase === 'racing' && game.raceTime % 6 < dt) useItem();
  updateRivals(dt);
  updatePlayer(dt);
  updateStandings();
  placeKartsOnTrack();
  const playerSeg = game.track.findSegment(((game.player.progress % game.track.length) + game.track.length) % game.track.length);
  game.skyOff += playerSeg.curve * game.speedRatio * dt * 26;
  game.hillOff += playerSeg.curve * game.speedRatio * dt * 60;
  for (const pt of game.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.confetti ? 0.12 : 0.9) * dt;
    pt.rot += pt.vr * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0 && p.y < 1.15);
  game.slicks = game.slicks.filter((s) => game.time - s.born < 22);
  sound.engine(game.speedRatio, game.boosting);
}

// ------------------------------------------------------------ shot states
function applyShot(name) {
  const L = game.track.length;
  game.gridPaint = true;
  if (name === 'grid') {
    game.phase = 'grid';
    game.lights = 2;
    game.time = 4.2;
    setBanner('', '', '#ffffff', 99);
    game.banner = '';
    // Nudge the field a touch closer so every kart reads on the cover.
    for (const r of game.racers) if (!r.isPlayer) r.progress += 120;
    syncPosition();
  } else if (name === 'race') {
    game.phase = 'racing';
    game.lights = null;
    game.time = 38.5;
    game.raceTime = 31.42;
    game.lap = 2;
    game.player.progress = L + 26500;
    game.playerX = -0.18;
    game.speed = MAX_SPEED * 0.97;
    game.speedRatio = 0.97;
    game.steerVisual = 0.55;
    game.drifting = true;
    game.driftCharge = 0.78;
    game.boostUntil = game.time + 1.4;
    game.boosting = true;
    game.item = 'pepper';
    const gaps = [5200, 2600, -1500, -3400, -6100, -9200, -12800];
    const lanes = [-0.45, 0.38, 0.30, -0.52, 0.05, -0.30, 0.55];
    game.racers.slice(1).forEach((r, i) => {
      r.progress = game.player.progress + gaps[i];
      r.lane = lanes[i];
      r.offset = lanes[i];
      r.speed = 10800;
      r.speedRatio = 0.9;
      r.flame = i % 2 ? 0.8 : 0;
    });
    setBanner('LAP 2/3', 'drift boost charged — let go!', '#7ee8fa', 99);
    for (let i = 0; i < 34; i++) {
      game.particles.push({
        x: 0.36 + rng() * 0.2, y: 0.86 + rng() * 0.1,
        vx: -0.3, vy: -0.2, life: 0.8, size: 3 + rng() * 5,
        color: ['#7ee8fa', '#ffd166', '#ff5964'][i % 3], confetti: false, rot: 0, vr: 0,
      });
    }
    syncPosition();
  } else if (name === 'item') {
    game.phase = 'racing';
    game.lights = null;
    game.time = 57.2;
    game.raceTime = 49.86;
    game.lap = 2;
    game.player.progress = L + 112000;
    game.playerX = 0.10;
    game.speed = MAX_SPEED * 1.08;
    game.speedRatio = 1.08;
    game.steerVisual = -0.3;
    game.shieldUntil = game.time + 5;
    game.boostUntil = game.time + 1.2;
    game.boosting = true;
    game.item = 'star';
    const gaps = [2400, -1900, -4200, -7000, -10500, -14200, -18500];
    const lanes = [-0.40, 0.45, -0.15, 0.55, -0.55, 0.20, -0.35];
    game.racers.slice(1).forEach((r, i) => {
      r.progress = game.player.progress + gaps[i];
      r.lane = lanes[i];
      r.offset = lanes[i];
      r.speed = 10900;
      r.speedRatio = 0.9;
      r.flame = i === 0 ? 0.9 : 0;
      if (i === 1) r.shieldUntil = game.time + 4;
    });
    setBanner('🫧 BUBBLE SHIELD!', 'comet star ready — SPACE!', '#7ee8fa', 99);
    burst(0.5, 0.66, ['#ffd166', '#7ee8fa', '#ffffff'], 30);
    syncPosition();
  } else if (name === 'finish') {
    game.phase = 'finished';
    game.showResults = false;
    game.lights = 'go';
    game.time = 96.4;
    game.raceTime = 88.17;
    game.bestLap = 28.44;
    game.lap = TOTAL_LAPS;
    game.player.progress = TOTAL_LAPS * L - 1150;
    game.playerX = 0.05;
    game.speed = MAX_SPEED * 1.02;
    game.speedRatio = 1.02;
    game.boostUntil = game.time + 1;
    game.boosting = true;
    game.item = 'jam';
    const gaps = [-2600, -5400, -8300, -11800, -15600, -19900, -24700];
    const lanes = [0.42, -0.45, 0.15, -0.60, 0.55, -0.25, 0.35];
    game.racers.slice(1).forEach((r, i) => {
      r.progress = game.player.progress + gaps[i];
      r.lane = lanes[i];
      r.offset = lanes[i];
      r.speed = 10700;
      r.speedRatio = 0.88;
    });
    updateStandings();
    game.finalPlace = 1;
    game.place = 1;
    setBanner('🏁 FINISH — 1st!', 'Pocket Comet GP champion!', '#ffd166', 99);
    confettiRain();
    // Freeze confetti mid-air across the frame for the still.
    for (const pt of game.particles) { pt.y = rng() * 0.75; pt.life = 3; }
    syncPosition();
  }
  updateStandings();
  placeKartsOnTrack();
  if (name === 'finish') { game.place = 1; game.finalPlace = 1; }
}

// ------------------------------------------------------------ loop
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();
resetRace();
window.__pocketComet = game;
if (autoDrive) startCountdown();
if (shot) applyShot(shot);
else setBanner('', 'click or press ENTER to start', '#ffffff', 99);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot && !game.paused) update(dt);
  const w = canvas.width;
  const h = canvas.height;
  drawScene(ctx, w, h, game);
  drawHud(ctx, w, h, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
statusEl.textContent = 'Pocket Comet GP ready on the grid';
