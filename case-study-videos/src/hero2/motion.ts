// Motion primitives for the hero loop. Everything here is a pure function of
// time: no state, no timers, so any frame (or subframe) can be drawn alone.

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

export const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const easeInCubic = (x: number) => Math.pow(clamp01(x), 3);
export const easeInOutCubic = (x: number) => {
  const p = clamp01(x);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};

// Closed-form step response of a damped spring. z < 1 gives the "tiny
// overshoot" (z = 0.82 peaks about 1.4% past target); z >= 1 never passes it.
export const spring = (t: number, w = 22, z = 0.82): number => {
  if (t <= 0) return 0;
  if (z >= 1) return 1 - (1 + w * t) * Math.exp(-w * t);
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
};

export type Key = { t: number; v: number; w?: number; z?: number };

// A value that changes target several times is one spring per change,
// summed, so it stays a pure function of time.
export const track = (t: number, keys: Key[], w = 22, z = 0.82): number => {
  let v = keys[0].v;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    v += (k.v - keys[i - 1].v) * spring(t - k.t, k.w ?? w, k.z ?? z);
  }
  return v;
};

// 0 -> 1 -> 0 bump for presses.
export const bump = (t: number, at: number, down = 0.07, up = 0.22) => {
  if (t < at) return 0;
  if (t < at + down) return easeOutCubic((t - at) / down);
  return 1 - easeOutCubic((t - at - down) / up);
};

// Seeded PRNG, so grain and digit rolls are identical on every render.
export const mulberry32 = (seed: number) => () => {
  let s = (seed += 0x6d2b79f5);
  s = Math.imul(s ^ (s >>> 15), s | 1);
  s ^= s + Math.imul(s ^ (s >>> 7), s | 61);
  return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
};
