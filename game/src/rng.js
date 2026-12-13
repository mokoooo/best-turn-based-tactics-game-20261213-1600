// rng.js — deterministic seeded randomness. The whole game draws from
// seeded streams only, so ?seed= replays a battle exactly and screenshots
// stage identically on every load. No unseeded randomness anywhere.

// Hash a string seed into a 32-bit integer (xmur3-style finalizer).
export function hashSeed(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

// A small fast PRNG (mulberry32) wrapped with the helpers the game needs.
export class Rng {
  constructor(seed) {
    this.state = typeof seed === 'string' ? hashSeed(seed) : (seed >>> 0) || 1;
  }
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  // Integer in [lo, hi] inclusive.
  int(lo, hi) {
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }
  // True with probability p (0..1).
  chance(p) {
    return this.next() < p;
  }
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }
  // A child stream that does not disturb this one (art speckles, staging).
  fork(label) {
    return new Rng(hashSeed(`${this.state}:${label}`));
  }
}

// Stable per-tile hash for decoration: same tile, same speckles, forever.
export function tileHash(x, y, salt = 0) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 7, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
