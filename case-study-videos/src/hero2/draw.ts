// draw(t): the whole hero loop as one pure function of time.
//
// One shape, never cut. Every state is the same rounded rectangle changing
// size and radius while its content swaps; content enters after the
// container starts to morph and leaves before the next morph. The only
// green is one accent element that travels between states.

import {
  bump,
  clamp01,
  easeInCubic,
  easeInOutCubic,
  easeOutCubic,
  lerp,
  mulberry32,
  spring,
  track,
  type Key,
} from "./motion";
import {
  EV,
  KNOB_END,
  KNOB_START,
  KNOB_Y,
  LOOP_SECONDS,
  QUERY,
  STATES,
  accentFor,
  shapeFor,
  statsGeom,
  type Profile,
  type Rect,
  type StateId,
} from "./timeline";

export type Assets = {
  logos: HTMLImageElement[];
  sans: string;
  mono: string;
};

// Site tokens (css/style.css), so the band meets the page without a seam.
const C = {
  ground: "#0a0f0d",
  edge: "#060908",
  surfTop: "#151d19",
  surfBot: "#0c1210",
  text: "#f4f5f1",
  muted: "#8a948d",
  faint: "#5f6964",
  accent: "#34d07c",
  accentHi: "#4fe093",
  accentLo: "#27b56a",
  onAccent: "#04140b",
  amber: "#c08a52",
};

const at = (id: StateId) => STATES.find((s) => s.id === id)!.at;
const nextAt = (id: StateId) => {
  const i = STATES.findIndex((s) => s.id === id);
  return i + 1 < STATES.length ? STATES[i + 1].at : Infinity;
};

const keysFrom = (vals: number[], w?: number, z?: number): Key[] =>
  STATES.map((s, i) => ({ t: s.at, v: vals[i], w, z }));

// Content visibility for one state: enters just after its container starts
// to morph, leaves just before the next morph, with a short blur both ways.
const vis = (t: number, id: StateId, delay = 0) => {
  const s = at(id);
  const n = nextAt(id);
  const e = easeOutCubic((t - (s + 0.12 + delay)) / 0.4);
  const x = easeInCubic((t - (n - 0.2)) / 0.16);
  return {
    a: e * (1 - x),
    blur: (1 - e) * 9 + x * 9,
    dy: (1 - e) * 16 - x * 6,
  };
};

// ---------------------------------------------------------------------------
// Typing: seeded jitter so it reads as a person, not a metronome.
const typeTimes = (() => {
  const rnd = mulberry32(7);
  const raw = QUERY.split("").map(() => 0.6 + rnd() * 0.8);
  const sum = raw.reduce((a, c) => a + c, 0);
  const span = EV.typeEnd - EV.typeStart;
  let acc = EV.typeStart;
  return raw.map((r) => (acc += (r / sum) * span));
})();
const typedCount = (t: number) => typeTimes.filter((x) => x <= t).length;

// ---------------------------------------------------------------------------
// Cursor path (world units, tip position).
const R0 = { x: 150, y: 172 };
const cursorKeys = (axis: "x" | "y"): Key[] => {
  const pts: { t: number; x: number; y: number; w?: number; z?: number }[] = [
    { t: 0, ...R0 },
    { t: EV.fieldClick - 0.62, x: 236, y: 10 },
    { t: EV.typeStart - 0.05, x: 300, y: 62 },
    { t: EV.enterPress - 0.5, x: 414, y: 8 },
    { t: EV.hover - 0.42, x: -440 + 3 * 176 + 22, y: -90 + 26 },
    { t: EV.hoverEnd + 0.1, x: 470, y: 196 },
    { t: EV.grab - 0.75, x: KNOB_START, y: KNOB_Y },
    { t: EV.dragStart, x: KNOB_END, y: KNOB_Y, w: 5.2, z: 1 },
    { t: EV.release + 0.55, x: 470, y: 150 },
    { t: EV.buttonClick - 0.62, x: 150, y: 14 },
    { t: at("logoEnd") + 0.2, ...R0 },
  ];
  return pts.map((p) => ({ t: p.t, v: p[axis], w: p.w ?? 11, z: p.z ?? 1 }));
};
const CX = cursorKeys("x");
const CY = cursorKeys("y");
const cursorAt = (t: number) => ({ x: track(t, CX), y: track(t, CY) });

const knobX = (t: number) => {
  if (t < EV.grab) return KNOB_START;
  if (t < EV.release) return cursorAt(t).x;
  const r = cursorAt(EV.release).x;
  return r + (KNOB_END - r) * spring(t - EV.release, 26, 0.9);
};

const held = (t: number) =>
  clamp01((t - EV.grab) / 0.08) * (1 - clamp01((t - EV.release) / 0.1));

const press = (t: number) =>
  Math.max(
    bump(t, EV.fieldClick),
    bump(t, EV.enterPress),
    bump(t, EV.buttonClick),
    held(t),
  );

// ---------------------------------------------------------------------------
// Small drawing helpers.

type Ctx = CanvasRenderingContext2D;

export const setBlur = (ctx: Ctx, px: number) => {
  ctx.filter = px > 0.05 ? `blur(${px.toFixed(2)}px)` : "none";
};

export const font = (ctx: Ctx, size: number, weight: number, family: string, ls = 0) => {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.letterSpacing = `${ls}px`;
};

export const text = (
  ctx: Ctx,
  s: string,
  x: number,
  y: number,
  o: {
    size: number;
    weight?: number;
    family: string;
    color: string;
    align?: CanvasTextAlign;
    ls?: number;
    alpha?: number;
    blur?: number;
  },
) => {
  const a = o.alpha ?? 1;
  if (a <= 0.003) return;
  ctx.save();
  ctx.globalAlpha *= a;
  setBlur(ctx, o.blur ?? 0);
  font(ctx, o.size, o.weight ?? 400, o.family, o.ls ?? 0);
  ctx.textAlign = o.align ?? "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = o.color;
  ctx.fillText(s, x, y);
  ctx.restore();
};

export const measure = (ctx: Ctx, s: string, size: number, weight: number, family: string, ls = 0) => {
  ctx.save();
  font(ctx, size, weight, family, ls);
  const w = ctx.measureText(s).width;
  ctx.restore();
  return w;
};

export const rr = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2)));
};

// ---------------------------------------------------------------------------

export type DrawInput = {
  ctx: Ctx;
  W: number; // canvas px
  H: number;
  t: number; // subframe time (motion)
  tf: number; // frame time (discrete things: typed characters, caret)
  p: Profile;
  assets: Assets;
};

export const draw = ({ ctx, W, H, t, tf, p, assets }: DrawInput) => {
  const S = W / 1920;
  const { sans, mono } = assets;
  const L = p.label;

  // --- camera -------------------------------------------------------------
  const zoom = track(t, keysFrom(STATES.map((s) => p.zoom[s.id]), 7.5, 1));
  const k = S * zoom;

  // --- shape: each edge on its own spring so morphs stretch, not scale ----
  const shapes = STATES.map((s) => shapeFor(s.id, p));
  const squeeze = 1 - 0.028 * bump(t, EV.buttonClick) - 0.012 * bump(t, EV.fieldClick);
  let left = track(t, keysFrom(shapes.map((r) => r.x - r.w / 2), 19, 0.8));
  let right = track(t, keysFrom(shapes.map((r) => r.x + r.w / 2), 23, 0.8));
  let top = track(t, keysFrom(shapes.map((r) => r.y - r.h / 2), 21, 0.8));
  let bottom = track(t, keysFrom(shapes.map((r) => r.y + r.h / 2), 18, 0.8));
  const radius = track(t, keysFrom(shapes.map((r) => r.r), 21, 0.8));
  {
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    left = cx + (left - cx) * squeeze;
    right = cx + (right - cx) * squeeze;
    top = cy + (top - cy) * squeeze;
    bottom = cy + (bottom - cy) * squeeze;
  }
  const sw = right - left;
  const sh = bottom - top;
  const scx = (left + right) / 2;
  const scy = (top + bottom) / 2;

  // --- tagline measurement (the accent lands under "D2C") ----------------
  const TAG = "Your Growth Partner for D2C Brands";
  const TAG_SIZE = 60;
  const tagW = measure(ctx, TAG, TAG_SIZE, 500, sans, -1);
  const preW = measure(ctx, "Your Growth Partner for ", TAG_SIZE, 500, sans, -1);
  const d2cW = measure(ctx, "D2C", TAG_SIZE, 500, sans, -1);
  const tagX0 = -tagW / 2;
  const d2cL = tagX0 + preW;

  // --- accent ---------------------------------------------------------------
  const accents: Rect[] = STATES.map((s) => {
    const a = accentFor(s.id, p);
    if (s.id === "tagline") return { ...a, x: d2cL + a.w / 2 };
    if (s.id === "compare") return { ...a, x: KNOB_END };
    return a;
  });
  let ax = track(t, keysFrom(accents.map((a) => a.x), 20, 0.82));
  const ay = track(t, keysFrom(accents.map((a) => a.y), 20, 0.82));
  let aw = track(t, keysFrom(accents.map((a) => a.w), 22, 0.82));
  {
    // Under the tagline the dash grows with the colour wipe across "D2C";
    // the growth hands back to the springs as the button state takes over.
    const grow = (d2cW - 8) * easeInOutCubic((t - EV.d2cWipe) / 0.4);
    if (grow > 0) {
      aw += grow * (1 - spring(t - at("button"), 22, 0.82));
      ax += (grow / 2) * (1 - spring(t - at("button"), 20, 0.82));
    }
  }
  const ah = track(t, keysFrom(accents.map((a) => a.h), 19, 0.82));
  const ar = track(t, keysFrom(accents.map((a) => a.r), 22, 0.82));
  if (t >= at("compare") && t < at("tagline")) {
    // While on the compare card the accent IS the drag knob.
    ax += (knobX(t) - KNOB_END) * spring(t - at("compare"), 20, 0.82);
  }

  // =========================================================================
  // Background
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = "none";
  ctx.globalAlpha = 1;
  ctx.fillStyle = C.edge;
  ctx.fillRect(0, 0, W, H);

  const loopTurn = (t / LOOP_SECONDS) * Math.PI * 2;
  const breathe = 1 + 0.06 * Math.sin(loopTurn);
  {
    const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, C.ground);
    g.addColorStop(1, C.edge);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const gx = W / 2 + scx * k;
    const gy = H / 2 + scy * k;
    const gr = Math.max(380 * S, Math.max(sw, sh) * k * 0.75) * breathe;
    const g2 = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g2.addColorStop(0, "rgba(52, 208, 124, 0.075)");
    g2.addColorStop(0.55, "rgba(52, 208, 124, 0.025)");
    g2.addColorStop(1, "rgba(52, 208, 124, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
  }

  // Dot grid with a little parallax against the camera.
  {
    const step = 46 * S * Math.pow(zoom, 0.35);
    const ox = W / 2 - Math.ceil(W / 2 / step) * step;
    const oy = H / 2 - Math.ceil(H / 2 / step) * step;
    const maxD = W * 0.55;
    const dot = Math.max(1, 2 * S);
    for (let y = oy; y < H; y += step) {
      for (let x = ox; x < W; x += step) {
        const d = Math.hypot(x - W / 2, (y - H / 2) * 1.35) / maxD;
        const a = 0.085 * (1 - clamp01(d)) * (1 - clamp01(d));
        if (a < 0.004) continue;
        ctx.fillStyle = `rgba(200, 230, 215, ${a.toFixed(4)})`;
        ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
      }
    }
  }

  // =========================================================================
  // World
  ctx.setTransform(k, 0, 0, k, W / 2, H / 2);

  // Shadow + surface
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 80 * k;
  ctx.shadowOffsetY = 30 * k;
  rr(ctx, left, top, sw, sh, radius);
  const sg = ctx.createLinearGradient(0, top, 0, bottom);
  sg.addColorStop(0, C.surfTop);
  sg.addColorStop(1, C.surfBot);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.restore();

  // Faint emerald sheen from the top-left, so the surface isn't flat grey.
  ctx.save();
  rr(ctx, left, top, sw, sh, radius);
  ctx.clip();
  {
    const g = ctx.createRadialGradient(left, top, 0, left, top, Math.max(sw, sh) * 1.1);
    g.addColorStop(0, "rgba(52, 208, 124, 0.06)");
    g.addColorStop(1, "rgba(52, 208, 124, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(left, top, sw, sh);
  }

  // ---- contents (clipped to the shape) -----------------------------------
  drawName(ctx, t, { left, scx, scy }, sans, mono, L);
  drawField(ctx, t, tf, { left, right, scx, scy }, sans, mono, L);
  drawGrid(ctx, t, { scx, scy }, sans, mono, L, assets.logos);
  drawLoader(ctx, t, { scx, scy, ax, ay }, sans);
  drawStats(ctx, t, { scx, scy }, sans, L, p);
  drawCompare(ctx, t, { scx, scy, top, bottom }, sans, mono, L);
  drawTagline(ctx, t, { scx, scy }, sans, { TAG, TAG_SIZE, tagX0, preW, d2cW });

  // ---- accent --------------------------------------------------------------
  {
    const x = scx + ax - aw / 2;
    const y = scy + ay - ah / 2;
    const big = clamp01((ah - 40) / 80);
    ctx.save();
    if (big > 0) {
      ctx.shadowColor = `rgba(52, 208, 124, ${(0.28 * big).toFixed(3)})`;
      ctx.shadowBlur = 50 * k;
      ctx.shadowOffsetY = 10 * k;
    }
    rr(ctx, x, y, aw, ah, ar);
    const ag = ctx.createLinearGradient(0, y, 0, y + ah);
    ag.addColorStop(0, C.accentHi);
    ag.addColorStop(1, C.accentLo);
    ctx.fillStyle = ag;
    ctx.fill();
    ctx.restore();
    if (ah > 24) {
      // top lip highlight
      ctx.save();
      rr(ctx, x, y, aw, ah, ar);
      ctx.clip();
      const hl = ctx.createLinearGradient(0, y, 0, y + Math.min(ah, 60));
      hl.addColorStop(0, "rgba(255,255,255,0.28)");
      hl.addColorStop(0.08, "rgba(255,255,255,0.06)");
      hl.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = hl;
      ctx.fillRect(x, y, aw, Math.min(ah, 60));
      ctx.restore();
    }

    // GK lives in the accent whenever it is a square of some size.
    const squareness = clamp01(1 - (aw / Math.max(ah, 1) - 1) / 0.4);
    const gkA = clamp01((ah - 70) / 40) * squareness;
    if (gkA > 0.003) {
      text(ctx, "GK", scx + ax, scy + ay + ah * 0.145, {
        size: ah * 0.4,
        weight: 500,
        family: sans,
        color: C.onAccent,
        align: "center",
        ls: -ah * 0.012,
        alpha: gkA,
      });
    }

    // Knob chevrons while the accent is the drag knob.
    const kv = vis(t, "compare", 0.1);
    if (kv.a > 0.003 && ah < 80) {
      ctx.save();
      ctx.globalAlpha = kv.a;
      ctx.strokeStyle = C.onAccent;
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const cx = scx + ax;
      const cy = scy + ay;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 8);
      ctx.lineTo(cx - 12, cy);
      ctx.lineTo(cx - 5, cy + 8);
      ctx.moveTo(cx + 5, cy - 8);
      ctx.lineTo(cx + 12, cy);
      ctx.lineTo(cx + 5, cy + 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawButton(ctx, t, { scx, scy }, sans);

  // Click ripples, inside the shape.
  for (const [when, strength] of [
    [EV.fieldClick, 0.12],
    [EV.buttonClick, 0.16],
  ] as const) {
    const q = (t - when) / 0.7;
    if (q > 0 && q < 1) {
      const c = cursorAt(when);
      ctx.save();
      ctx.globalAlpha = strength * (1 - easeOutCubic(q));
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(c.x, c.y, 20 + 520 * easeOutCubic(q), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore(); // shape clip

  // Hairline rim: brighter on the top edge, like light from above.
  ctx.save();
  rr(ctx, left + 0.5 / zoom, top + 0.5 / zoom, sw - 1 / zoom, sh - 1 / zoom, radius);
  const rim = ctx.createLinearGradient(0, top, 0, bottom);
  rim.addColorStop(0, "rgba(255,255,255,0.16)");
  rim.addColorStop(0.35, "rgba(255,255,255,0.07)");
  rim.addColorStop(1, "rgba(255,255,255,0.045)");
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.4 / zoom;
  ctx.stroke();
  ctx.restore();

  // =========================================================================
  // Screen space: vignette, then the cursor on top of everything.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  {
    const g = ctx.createRadialGradient(W / 2, H / 2, W * 0.32, W / 2, H / 2, W * 0.78);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  const c = cursorAt(t);
  drawCursor(ctx, W / 2 + c.x * k, H / 2 + c.y * k, S * p.cursor * (1 - 0.1 * press(t)));
};

// ===========================================================================
// States

type P = { scx: number; scy: number };

function drawName(
  ctx: Ctx,
  t: number,
  g: P & { left: number },
  sans: string,
  mono: string,
  L: number,
) {
  const v = vis(t, "name", 0.05);
  if (v.a <= 0.003) return;
  const x = -500 + 36 + 128 + 40;
  const subSize = 21 * L;
  const nameBase = 4 - (L - 1) * 14;
  text(ctx, "Gautam Khetwani", g.scx + x, g.scy + nameBase + v.dy, {
    size: 80,
    weight: 500,
    family: sans,
    color: C.text,
    ls: -1.8,
    alpha: v.a,
    blur: v.blur,
  });
  const v2 = vis(t, "name", 0.16);
  text(ctx, "META ADS · D2C & ECOMMERCE", g.scx + x + 2, g.scy + nameBase + 26 + subSize + v2.dy, {
    size: subSize,
    weight: 400,
    family: mono,
    color: C.muted,
    ls: subSize * 0.16,
    alpha: v2.a,
    blur: v2.blur,
  });
}

function drawField(
  ctx: Ctx,
  t: number,
  tf: number,
  g: P & { left: number; right: number },
  sans: string,
  mono: string,
  L: number,
) {
  const v = vis(t, "field", 0.04);
  if (v.a <= 0.003) return;
  const x0 = g.scx - 470 + 86;
  const base = g.scy + 13;
  const n = typedCount(tf);
  const placeholderA = 1 - clamp01((tf - EV.typeStart + 0.02) / 0.06);
  text(ctx, "Search brands", x0, base + v.dy, {
    size: 38,
    family: sans,
    color: C.faint,
    ls: -0.4,
    alpha: v.a * placeholderA,
    blur: v.blur,
  });
  const typed = QUERY.slice(0, n);
  text(ctx, typed, x0, base + v.dy, {
    size: 38,
    family: sans,
    color: C.text,
    ls: -0.4,
    alpha: v.a,
    blur: v.blur,
  });
  // Caret: solid while typing, blinking on the beat otherwise.
  const focused = tf >= EV.fieldClick;
  const typing = tf >= EV.typeStart && tf <= EV.typeEnd + 0.05;
  const blinkOn = typing || Math.floor((tf - EV.fieldClick) / 0.5) % 2 === 0;
  if (focused && blinkOn) {
    const cx = x0 + (n > 0 ? measure(ctx, typed, 38, 400, sans, -0.4) + 3 : 0);
    ctx.save();
    ctx.globalAlpha = v.a;
    ctx.fillStyle = C.accent;
    ctx.fillRect(cx, base - 34 + v.dy, 3, 44);
    ctx.restore();
  }
  // Enter key chip.
  const ev = vis(t, "field", 0.14);
  if (ev.a > 0.003) {
    const pr = bump(t, EV.enterPress);
    const cw = 92 * Math.max(1, L * 0.85);
    const ch = 48 * Math.max(1, L * 0.85);
    const cxm = g.scx + 470 - 30 - cw / 2;
    ctx.save();
    ctx.globalAlpha = ev.a;
    ctx.translate(cxm, g.scy + ev.dy);
    ctx.scale(1 - 0.08 * pr, 1 - 0.08 * pr);
    rr(ctx, -cw / 2, -ch / 2, cw, ch, 12);
    ctx.fillStyle = `rgba(255,255,255,${(0.04 + 0.08 * pr).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    const fs = 17 * Math.max(1, L * 0.85);
    text(ctx, "ENTER", cxm, g.scy + fs * 0.36 + ev.dy, {
      size: fs,
      family: mono,
      color: C.muted,
      align: "center",
      ls: fs * 0.12,
      alpha: ev.a,
      blur: ev.blur,
    });
  }
}

function drawGrid(
  ctx: Ctx,
  t: number,
  g: P,
  sans: string,
  mono: string,
  L: number,
  logos: HTMLImageElement[],
) {
  const v = vis(t, "grid", 0.02);
  if (v.a <= 0.003) return;
  const top = g.scy - 310;
  text(ctx, QUERY, g.scx - 620 + 76, top + 62 + v.dy, {
    size: 28,
    family: sans,
    color: C.text,
    ls: -0.3,
    alpha: v.a,
    blur: v.blur,
  });
  const cs = 18 * L;
  text(ctx, "11 BRANDS", g.scx + 620 - 48, top + 52 + cs * 0.36 + v.dy, {
    size: cs,
    family: mono,
    color: C.muted,
    align: "right",
    ls: cs * 0.14,
    alpha: v.a,
    blur: v.blur,
  });
  ctx.save();
  ctx.globalAlpha = v.a;
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.fillRect(g.scx - 620, top + 104, 1240, 1.2);
  ctx.restore();

  const tile = 140;
  const gap = 36;
  const exitX = easeInCubic((t - (nextAt("grid") - 0.2)) / 0.16);
  logos.forEach((img, i) => {
    const row = i < 6 ? 0 : 1;
    const col = row === 0 ? i : i - 6;
    const count = row === 0 ? 6 : 5;
    const rowW = count * tile + (count - 1) * gap;
    const x = g.scx - rowW / 2 + col * (tile + gap) + tile / 2;
    const y = g.scy + (row === 0 ? -90 : 86);
    const start = EV.tilesStart + i * 0.085;
    const e = easeOutCubic((t - start) / 0.5);
    const a = e * (1 - exitX);
    if (a <= 0.003) return;
    const hov = i === 3 ? spring(t - EV.hover, 22, 0.85) - spring(t - EV.hoverEnd, 22, 0.85) : 0;
    const sc = lerp(0.86, 1, e) * (1 + 0.05 * hov);
    const lift = -12 * hov + (1 - e) * 22;
    ctx.save();
    ctx.globalAlpha = a;
    setBlur(ctx, (1 - e) * 8 + exitX * 8);
    ctx.translate(x, y + lift);
    ctx.scale(sc, sc);
    if (hov > 0.01) {
      ctx.shadowColor = `rgba(0,0,0,${(0.5 * hov).toFixed(3)})`;
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 18;
    }
    ctx.drawImage(img, -tile / 2, -tile / 2, tile, tile);
    ctx.restore();
  });

  const cv = vis(t, "grid", 0.75);
  const ls = 20 * L;
  text(ctx, "FASHION · SKINCARE · PLANTS · LIFESTYLE", g.scx, g.scy + 230 + cv.dy, {
    size: ls,
    family: mono,
    color: C.muted,
    align: "center",
    ls: ls * 0.16,
    alpha: cv.a,
    blur: cv.blur,
  });
}

function drawLoader(
  ctx: Ctx,
  t: number,
  g: P & { ax: number; ay: number },
  sans: string,
) {
  const v = vis(t, "loader", 0.02);
  if (v.a <= 0.003) return;
  const cx = g.scx + g.ax;
  const cy = g.scy + g.ay;
  const rot = t * Math.PI * 2 * 1.25;
  ctx.save();
  ctx.globalAlpha = v.a;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = C.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, rot, rot + Math.PI * 0.6);
  ctx.stroke();
  ctx.restore();
  text(ctx, "Reading Ads Manager + Shopify", g.scx - 370 + 112, g.scy + 12 + v.dy, {
    size: 34,
    family: sans,
    color: C.text,
    ls: -0.4,
    alpha: v.a,
    blur: v.blur,
  });
}

const STAT_VALUES = ["₹3.3Cr+", "₹88L+", "10+", "18,800+"];
const STAT_LABELS = ["Client Sales", "Meta Ad Spend", "Brand Partnerships", "Orders & Registrations"];

// Each glyph rises through a mask line, staggered. Only the real figure is
// ever drawn, so no frame can show a number that isn't true (an odometer
// spinning through digits flashes values like "6.90x" mid-roll).
function riseValue(
  ctx: Ctx,
  str: string,
  cx: number,
  base: number,
  size: number,
  color: string,
  start: number,
  t: number,
  sans: string,
  alpha: number,
  blurPx: number,
) {
  if (alpha <= 0.003) return;
  ctx.save();
  font(ctx, size, 500, sans, 0);
  const ls = -size * 0.035;
  const chars = [...str];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, c) => a + c, 0) + ls * (chars.length - 1);
  ctx.beginPath();
  ctx.rect(cx - total / 2 - size, base - size * 0.95, total + size * 2, size * 1.2);
  ctx.clip();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  let x = cx - total / 2;
  chars.forEach((ch, i) => {
    const w = widths[i];
    const mid = x + w / 2;
    const q = (t - start - i * 0.045) / 0.55;
    const e = 1 - Math.pow(1 - clamp01(q), 4);
    if (e > 0.001) {
      ctx.save();
      ctx.globalAlpha *= clamp01(e * 1.6);
      setBlur(ctx, blurPx + (1 - e) * 6);
      ctx.fillText(ch, mid, base + (1 - e) * size * 0.95);
      ctx.restore();
    }
    x += w + ls;
  });
  ctx.restore();
}

function drawStats(ctx: Ctx, t: number, g: P, sans: string, L: number, p: Profile) {
  const v = vis(t, "stats", 0);
  if (v.a <= 0.003) return;
  const geo = statsGeom(p);
  // Hairlines between cells.
  ctx.save();
  ctx.globalAlpha = v.a;
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  if (p.statsCols === 4) {
    for (let i = 1; i < 4; i++) {
      const x = g.scx - geo.w / 2 + geo.cellW * i;
      ctx.fillRect(x, g.scy - 92, 1.2, 184);
    }
  } else {
    ctx.fillRect(g.scx - 0.6, g.scy - 230, 1.2, 460);
    ctx.fillRect(g.scx - 440, g.scy - 0.6, 880, 1.2);
  }
  ctx.restore();

  const vBase = p.statsCols === 4 ? 18 : 12;
  const lBase = p.statsCols === 4 ? 70 : 76;
  // One shared size for the four figures, shrunk only if the longest one
  // would crowd its cell.
  const maxW = (p.statsCols === 4 ? geo.cellW : 420) * 0.8;
  const valSize = Math.min(
    92,
    ...STAT_VALUES.map((sv) => (92 * maxW) / measure(ctx, sv, 92, 500, sans, -92 * 0.035)),
  );
  geo.cells.forEach((c, i) => {
    const start = EV.statsRoll[i];
    const exit = vis(t, "stats", 0);
    riseValue(
      ctx,
      STAT_VALUES[i],
      g.scx + c.x,
      g.scy + c.y + vBase,
      valSize,
      i === 3 ? C.accent : C.text,
      start,
      t,
      sans,
      exit.a,
      exit.blur,
    );
    const lv = easeOutCubic((t - start - 0.15) / 0.4);
    text(ctx, STAT_LABELS[i], g.scx + c.x, g.scy + c.y + lBase + (1 - lv) * 10, {
      size: 24 * L,
      family: sans,
      color: C.muted,
      align: "center",
      ls: -0.1,
      alpha: lv * exit.a,
      blur: (1 - lv) * 6 + exit.blur,
    });
  });
}

function drawCompare(
  ctx: Ctx,
  t: number,
  g: P & { top: number; bottom: number },
  sans: string,
  mono: string,
  L: number,
) {
  const v = vis(t, "compare", 0.02);
  if (v.a <= 0.003) return;
  const hx = g.scx + knobX(t);
  const top = g.scy - 290;

  const hs = 19 * L;
  text(ctx, "ONE ACCOUNT · JUL 2025 – JAN 2026", g.scx - 620 + 52, top + 50 + hs * 0.36 + v.dy, {
    size: hs,
    family: mono,
    color: C.muted,
    ls: hs * 0.16,
    alpha: v.a,
    blur: v.blur,
  });

  const layer = (kind: "before" | "after") => {
    const before = kind === "before";
    const col = before ? C.amber : C.accent;
    // Chip, top right.
    const cs = 17 * L;
    const label = before ? "BEFORE · JUL–OCT" : "AFTER · NOV–JAN";
    const lw = measure(ctx, label, cs, 400, mono, cs * 0.14);
    const cw = lw + 30 + 22;
    const chh = cs + 22;
    const cx = g.scx + 620 - 48 - cw;
    const cy = top + 50 - chh / 2;
    ctx.save();
    ctx.globalAlpha = v.a;
    rr(ctx, cx, cy + v.dy, cw, chh, chh / 2);
    ctx.fillStyle = before ? "rgba(192,138,82,0.08)" : "rgba(52,208,124,0.08)";
    ctx.fill();
    ctx.strokeStyle = before ? "rgba(192,138,82,0.35)" : "rgba(52,208,124,0.35)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx + 18, cy + chh / 2 + v.dy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    text(ctx, label, cx + 30, cy + chh / 2 + cs * 0.36 + v.dy, {
      size: cs,
      family: mono,
      color: before ? C.amber : C.text,
      ls: cs * 0.14,
      alpha: v.a,
      blur: v.blur,
    });

    const cols = [
      { x: -300, label: "Meta ROAS", val: before ? "1.12" : "3.18" },
      { x: 300, label: "Cost per purchase", val: before ? "₹1,584" : "₹615" },
    ];
    cols.forEach((c, i) => {
      const cv = vis(t, "compare", 0.08 + i * 0.08);
      text(ctx, c.label, g.scx + c.x, g.scy - 52 + cv.dy, {
        size: 26 * L,
        family: sans,
        color: C.muted,
        align: "center",
        ls: -0.2,
        alpha: cv.a,
        blur: cv.blur,
      });
      text(ctx, c.val, g.scx + c.x, g.scy + 92 + cv.dy, {
        size: 140,
        weight: 500,
        family: sans,
        color: col,
        align: "center",
        ls: -5,
        alpha: cv.a,
        blur: cv.blur,
      });
    });
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(hx, g.top - 10, 4000, g.bottom - g.top + 20);
  ctx.clip();
  layer("before");
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(hx - 4000, g.top - 10, 4000, g.bottom - g.top + 20);
  ctx.clip();
  layer("after");
  ctx.restore();

  // Divider line.
  ctx.save();
  ctx.globalAlpha = v.a;
  const lg = ctx.createLinearGradient(0, g.top, 0, g.bottom);
  lg.addColorStop(0, "rgba(255,255,255,0)");
  lg.addColorStop(0.2, "rgba(255,255,255,0.28)");
  lg.addColorStop(0.85, "rgba(255,255,255,0.28)");
  lg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = lg;
  ctx.fillRect(hx - 1, g.top, 2, g.bottom - g.top);
  ctx.restore();
}

function drawTagline(
  ctx: Ctx,
  t: number,
  g: P,
  sans: string,
  m: { TAG: string; TAG_SIZE: number; tagX0: number; preW: number; d2cW: number },
) {
  if (t < at("tagline") || t > nextAt("tagline")) return;
  const words = m.TAG.split(" ");
  const base = g.scy + 21;
  const xExit = easeInCubic((t - (nextAt("tagline") - 0.2)) / 0.16);
  let prefix = "";
  words.forEach((w, i) => {
    const x = g.scx + m.tagX0 + (prefix ? measure(ctx, prefix, m.TAG_SIZE, 500, sans, -1) : 0);
    prefix += w + " ";
    const start = EV.words + i * 0.11;
    const e = easeOutCubic((t - start) / 0.5);
    const a = e * (1 - xExit);
    if (a <= 0.003) return;
    const y = base + (1 - e) * 40 - xExit * 6;
    const blur = (1 - e) * 8 + xExit * 9;
    text(ctx, w, x, y, {
      size: m.TAG_SIZE,
      weight: 500,
      family: sans,
      color: C.text,
      ls: -1,
      alpha: a,
      blur,
    });
    if (w === "D2C") {
      const wp = easeInOutCubic((t - EV.d2cWipe) / 0.4);
      if (wp > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - 4, y - 80, (m.d2cW + 8) * wp, 120);
        ctx.clip();
        text(ctx, w, x, y, {
          size: m.TAG_SIZE,
          weight: 500,
          family: sans,
          color: C.accent,
          ls: -1,
          alpha: a,
          blur,
        });
        ctx.restore();
      }
    }
  });
}

function drawButton(ctx: Ctx, t: number, g: P, sans: string) {
  const v = vis(t, "button", 0.04);
  if (v.a <= 0.003) return;
  const label = "Book a Free Strategy Call";
  const size = 36;
  const lw = measure(ctx, label, size, 500, sans, -0.4);
  const total = lw + 22 + 26;
  const x0 = g.scx - total / 2;
  const y = g.scy + 12 + v.dy;
  text(ctx, label, x0, y, {
    size,
    weight: 500,
    family: sans,
    color: C.onAccent,
    ls: -0.4,
    alpha: v.a,
    blur: v.blur,
  });
  // Arrow, nudging right on the click.
  const nudge = 6 * bump(t, EV.buttonClick, 0.08, 0.3);
  const ax = x0 + lw + 22 + nudge;
  const ay = g.scy + v.dy;
  ctx.save();
  ctx.globalAlpha = v.a;
  setBlur(ctx, v.blur);
  ctx.strokeStyle = C.onAccent;
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax + 24, ay);
  ctx.moveTo(ax + 14, ay - 10);
  ctx.lineTo(ax + 24, ay);
  ctx.lineTo(ax + 14, ay + 10);
  ctx.stroke();
  ctx.restore();
}

// macOS-style pointer, drawn at a fixed on-screen size.
export function drawCursor(ctx: Ctx, x: number, y: number, s: number) {
  const pts: [number, number][] = [
    [0, 0],
    [0, 23.5],
    [5.6, 18.2],
    [9.4, 27],
    [13, 25.4],
    [9.3, 16.9],
    [16.6, 16.9],
  ];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * 1.55, s * 1.55);
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 10 * s;
  ctx.shadowOffsetY = 3 * s;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fillStyle = "#0b0b0b";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.shadowColor = "transparent";
  ctx.fill();
  ctx.restore();
}
