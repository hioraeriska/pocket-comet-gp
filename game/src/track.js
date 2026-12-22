// Pocket Comet GP — the Sunset Loop circuit: segment-built pseudo-3D track
// with curves, hills, item-box rows, boost pads and dense roadside decor.

export const SEG_LEN = 200;          // world units per segment
export const RUMBLE = 3;             // segments per colour band
export const ROAD_W = 2150;          // half-width of the road
export const LANES = 3;
export const TOTAL_LAPS = 3;

// Deterministic little RNG so decor and shots are stable between runs.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],
    karts: [],
    items: [],
    pad: 0,
    fog: 0,
    clip: 0,
    looped: false,
    color: Math.floor(n / RUMBLE) % 2 ? 'dark' : 'light',
  });
}

function addRoad(segments, enter, hold, leave, curve, dy) {
  const startY = lastY(segments);
  const endY = startY + dy * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

const DECOR = ['pine', 'crystal', 'lantern', 'sign', 'rock', 'flower', 'pine', 'banner', 'crystal', 'lantern'];

export function buildTrack(seed = 7) {
  const rng = makeRng(seed);
  const segments = [];
  // The Sunset Loop: start straight, comet esses, grandstand sweep,
  // lantern climb, crystal hairpin, balloon straight, final plunge.
  addRoad(segments, 25, 25, 25, 0, 0);        // start / finish straight
  addRoad(segments, 30, 30, 30, 2.2, 6);      // gentle right, rising
  addRoad(segments, 25, 25, 25, -3.4, -4);    // comet esse left
  addRoad(segments, 25, 25, 25, 3.8, 10);     // esse right, climb
  addRoad(segments, 35, 35, 35, 1.6, -8);     // grandstand sweep
  addRoad(segments, 20, 20, 20, -5.2, 14);    // lantern climb, tight left
  addRoad(segments, 30, 30, 30, 0, -18);      // plunge straight
  addRoad(segments, 25, 25, 25, 4.6, 4);      // crystal hairpin right
  addRoad(segments, 25, 25, 25, -2.4, 8);     // balloon bend left
  addRoad(segments, 30, 30, 30, 0, -12);      // home straight approach
  addRoad(segments, 20, 20, 20, -1.8, 0);     // final kink onto the line

  // Flatten the very end back to the start height so the loop is seamless.
  const startY = segments[0].p1.world.y;
  const tail = segments.slice(-30);
  tail.forEach((seg, i) => {
    const t = (i + 1) / tail.length;
    seg.p2.world.y = seg.p2.world.y * (1 - t) + startY * t;
    if (i + 1 < tail.length) tail[i + 1].p1.world.y = seg.p2.world.y;
  });

  const total = segments.length;
  const at = (i) => segments[((i % total) + total) % total];

  // Roadside decor, both sides, denser near the start for the cover shot.
  for (let n = 0; n < total; n++) {
    const seg = segments[n];
    const nearStart = n < 70 || n > total - 25;
    const density = nearStart ? 0.96 : 0.78;
    if (rng() < density) {
      seg.sprites.push({ kind: DECOR[Math.floor(rng() * DECOR.length)], offset: -(1.35 + rng() * 2.6), scale: 0.8 + rng() * 0.9, seed: rng() });
    }
    if (rng() < density) {
      seg.sprites.push({ kind: DECOR[Math.floor(rng() * DECOR.length)], offset: 1.35 + rng() * 2.6, scale: 0.8 + rng() * 0.9, seed: rng() });
    }
    if (n % 41 === 12) seg.sprites.push({ kind: 'grandstand', offset: n % 82 === 12 ? -3.9 : 3.9, scale: 1.5, seed: rng() });
    if (n % 37 === 8) seg.sprites.push({ kind: 'balloon', offset: (rng() < 0.5 ? -1 : 1) * (3.2 + rng() * 2), scale: 1.2 + rng(), seed: rng() });
    if (n % 43 === 20) seg.sprites.push({ kind: 'arch', offset: 0, scale: 1, seed: rng() });
  }

  // Item-box rows: five glowing boxes across the road, again and again.
  const itemRows = [];
  for (let n = 20; n < total - 36; n += 46) {
    itemRows.push(n);
    for (const off of [-0.72, -0.36, 0, 0.36, 0.72]) {
      at(n).items.push({ offset: off, taken: 0, row: n });
    }
  }
  // Boost pads on straights and corner exits.
  const padRows = [];
  for (let n = 58; n < total - 36; n += 74) {
    padRows.push(n);
    at(n).pad = -0.45;
    at(n + 1).pad = 0.45;
  }
  // Start gantry + chequered line live on segment 2; grid slots behind it.
  at(2).gantry = true;
  at(3).chequer = true;
  at(4).chequer = true;

  return {
    segments,
    length: total * SEG_LEN,
    count: total,
    itemRows,
    padRows,
    findSegment(z) {
      return segments[Math.floor(z / SEG_LEN) % total];
    },
  };
}

export { clamp };
