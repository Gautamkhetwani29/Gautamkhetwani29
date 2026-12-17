// D2C Nursery Brand case study on the one-shape engine (see piu2). The
// cursor picks seasons on a tab bar and drags a knob along the real
// quarterly ROAS line. Copy and figures are verbatim from the previous cut.

import { clamp01, easeInCubic, easeOutCubic, spring, track, bump, type Key } from "../hero2/motion";
import { drawCursor, measure, rr, setBlur, text } from "../hero2/draw";

const b = (n: number) => n * 0.5;
export const LOOP_SECONDS = b(46);

export type Assets = { sans: string; mono: string };
export type Profile = { zoom: Record<Id, number>; L: number; cursor: number };
type Id = "logo" | "title" | "problem" | "seasons" | "creative" | "result" | "metrics" | "outro" | "logoEnd";

const STATES: { id: Id; at: number }[] = [
  { id: "logo", at: b(0) },
  { id: "title", at: b(1) },
  { id: "problem", at: b(5) },
  { id: "seasons", at: b(11.5) },
  { id: "creative", at: b(18) },
  { id: "result", at: b(23) },
  { id: "metrics", at: b(30.5) },
  { id: "outro", at: b(37) },
  { id: "logoEnd", at: b(43) },
];
const EV = {
  bullets: [b(6.5), b(7), b(7.5)],
  tabs: [b(13.5), b(15.5)],
  chips: [b(19.5), b(20), b(20.5)],
  underline: b(19),
  grab: b(25.5),
  dragStart: b(25.75),
  release: b(28.25),
  chip: b(28.5),
  metrics: [b(31.25), b(31.75), b(32.25), b(32.75)],
};

export const DESKTOP: Profile = {
  zoom: { logo: 1.1, title: 1.22, problem: 1.16, seasons: 1.2, creative: 1.18, result: 1.14, metrics: 1.2, outro: 1.35, logoEnd: 1.1 },
  L: 1,
  cursor: 1.2,
};
export const PHONE: Profile = {
  zoom: { logo: 1.8, title: 1.38, problem: 1.3, seasons: 1.32, creative: 1.3, result: 1.24, metrics: 1.3, outro: 1.6, logoEnd: 1.8 },
  L: 1.6,
  cursor: 1.7,
};

const C = {
  ground: "#0a0f0d", edge: "#060908", surfTop: "#151d19", surfBot: "#0c1210",
  text: "#f4f5f1", muted: "#8a948d", faint: "#5f6964",
  accent: "#34d07c", accentHi: "#4fe093", accentLo: "#27b56a", onAccent: "#04140b", amber: "#c08a52",
};

const SHAPE: Record<Id, [number, number, number]> = {
  logo: [220, 220, 56], title: [1300, 300, 48], problem: [1320, 520, 44], seasons: [1250, 520, 44],
  creative: [1300, 460, 44], result: [1320, 560, 44], metrics: [1300, 520, 44], outro: [980, 300, 48], logoEnd: [220, 220, 56],
};

const at = (id: Id) => STATES.find((s) => s.id === id)!.at;
const nextAt = (id: Id) => {
  const i = STATES.findIndex((s) => s.id === id);
  return i + 1 < STATES.length ? STATES[i + 1].at : Infinity;
};
const keysOf = (f: (id: Id) => number, w = 22, z = 0.82): Key[] => STATES.map((s) => ({ t: s.at, v: f(s.id), w, z }));
const vis = (t: number, id: Id, delay = 0) => {
  const e = easeOutCubic((t - (at(id) + 0.12 + delay)) / 0.4);
  const x = easeInCubic((t - (nextAt(id) - 0.2)) / 0.16);
  return { a: e * (1 - x), blur: (1 - e) * 9 + x * 9, dy: (1 - e) * 16 - x * 6 };
};

// ---- geometry ----------------------------------------------------------------
const TX0 = -555; // seasons left edge
const TAB = (i: number) => ({ x: TX0 + 100 + i * 200, y: 52 });
// Meta ROAS by quarter. Q1 2025 is the baseline before I joined; the last
// point is a two-month partial quarter (Oct-Nov 2026).
const Q = [
  { q: "Q1 25", v: 1.93 },
  { q: "Q2 25", v: 3.85 },
  { q: "Q3 25", v: 3.85 },
  { q: "Q4 25", v: 4.1 },
  { q: "Q1 26", v: 3.56 },
  { q: "Q2 26", v: 3.03 },
  { q: "Q3 26", v: 2.48 },
  { q: "Oct–Nov", v: 2.63 },
];
const N = Q.length;
const QX = Q.map((_, i) => 60 + (i * 520) / (N - 1));
const qy = (v: number) => 170 - ((v - 1.7) / 2.7) * 300;
const lineY = (x: number) => {
  if (x <= QX[0]) return qy(Q[0].v);
  for (let i = 0; i < N - 1; i++) if (x <= QX[i + 1]) {
    const p = (x - QX[i]) / (QX[i + 1] - QX[i]);
    return qy(Q[i].v) + (qy(Q[i + 1].v) - qy(Q[i].v)) * p;
  }
  return qy(Q[N - 1].v);
};

type R = { x: number; y: number; w: number; h: number; r: number };

const cursorPts = () => [
  { t: 0, x: 190, y: 190 },
  { t: at("title") + 0.3, x: 580, y: 210 },
  { t: at("problem") + 0.3, x: 600, y: 320 },
  { t: EV.tabs[0] - 0.55, x: TAB(1).x + 10, y: TAB(1).y + 8 },
  { t: EV.tabs[1] - 0.55, x: TAB(2).x + 10, y: TAB(2).y + 8 },
  { t: EV.tabs[1] + 0.5, x: 430, y: 280 },
  { t: at("creative") + 0.3, x: 580, y: 260 },
  { t: EV.grab - 0.7, x: QX[0], y: qy(Q[0].v) },
  { t: EV.dragStart, x: QX[N - 1], y: qy(Q[N - 1].v), w: 4.5, z: 1 },
  { t: EV.release + 0.4, x: 640, y: 320 },
  { t: at("metrics") + 0.3, x: 600, y: 330 },
  { t: at("outro") + 0.3, x: 420, y: 200 },
  { t: at("logoEnd") + 0.2, x: 190, y: 190 },
];
const CK = (axis: "x" | "y") => cursorPts().map((q) => ({ t: q.t, v: q[axis], w: q.w ?? 11, z: q.z ?? 1 }));
const CXK = CK("x");
const CYK = CK("y");
const held = (t: number) => clamp01((t - EV.grab) / 0.08) * (1 - clamp01((t - EV.release) / 0.1));
const knobX = (t: number) => {
  if (t < EV.grab) return QX[0];
  if (t < EV.release) return Math.min(QX[N - 1], Math.max(QX[0], track(t, CXK)));
  return QX[N - 1];
};

function leaf(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string, lw: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw / s;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-0.3, 0.3);
  ctx.bezierCurveTo(-0.36, -0.14, 0, -0.36, 0.33, -0.33);
  ctx.bezierCurveTo(0.36, 0, 0.14, 0.36, -0.3, 0.3);
  ctx.moveTo(-0.3, 0.3);
  ctx.lineTo(0.12, -0.12);
  ctx.stroke();
  ctx.restore();
}

export const draw = (ctx: CanvasRenderingContext2D, W: number, H: number, t: number, p: Profile, A: Assets) => {
  const S = W / 1920;
  const { sans, mono } = A;
  const L = p.L;
  const Lb = 1 + (L - 1) * 0.5;

  const cx = track(t, CXK);
  const hd = held(t);
  const cy = hd > 0 && t < EV.release + 0.05 ? lineY(knobX(t)) : track(t, CYK);
  const press = Math.max(hd, ...EV.tabs.map((c) => bump(t, c)));

  const zoom = track(t, keysOf((id) => p.zoom[id], 7.5, 1));
  const k = S * zoom;
  let left = track(t, keysOf((id) => -SHAPE[id][0] / 2, 19, 0.8));
  let right = track(t, keysOf((id) => SHAPE[id][0] / 2, 23, 0.8));
  let top = track(t, keysOf((id) => -SHAPE[id][1] / 2, 21, 0.8));
  let bottom = track(t, keysOf((id) => SHAPE[id][1] / 2, 18, 0.8));
  const radius = track(t, keysOf((id) => SHAPE[id][2], 21, 0.8));
  const sq = 1 - 0.008 * Math.max(...EV.tabs.map((c) => bump(t, c)));
  const mx = (left + right) / 2, my = (top + bottom) / 2;
  left = mx + (left - mx) * sq; right = mx + (right - mx) * sq; top = my + (top - my) * sq; bottom = my + (bottom - my) * sq;
  const sw = right - left, sh = bottom - top;

  // "before they buy." is measured so the accent can underline it.
  const CW1 = measure(ctx, "before they buy.", 64, 500, sans, -1.6);

  // ---- accent: each edge on its own spring, so moves stretch -------------
  const ak: { t: number; a: R }[] = [
    { t: 0, a: { x: 0, y: 0, w: 0, h: 0, r: 0 } },
    { t: at("title"), a: { x: -402 + 6, y: -88, w: 10, h: 10, r: 5 } },
    { t: at("problem"), a: { x: -590 + 6, y: -203, w: 10, h: 10, r: 5 } },
    { t: at("seasons"), a: { ...TAB(0), w: 200, h: 64, r: 32 } },
    { t: EV.tabs[0], a: { ...TAB(1), w: 200, h: 64, r: 32 } },
    { t: EV.tabs[1], a: { ...TAB(2), w: 200, h: 64, r: 32 } },
    { t: at("creative"), a: { x: -580 + 4, y: 8, w: 8, h: 4, r: 2 } },
    { t: EV.underline, a: { x: -580 + CW1 / 2, y: 8, w: CW1, h: 4, r: 2 } },
    { t: at("result"), a: { x: QX[N - 1], y: qy(Q[N - 1].v), w: 44, h: 44, r: 22 } },
    { t: at("metrics"), a: { x: -325, y: 32, w: 64, h: 5, r: 2.5 } },
    { t: at("outro"), a: { x: -375, y: 0, w: 150, h: 150, r: 38 } },
    { t: at("logoEnd"), a: { x: 0, y: 0, w: 0, h: 0, r: 0 } },
  ];
  const tr = (f: (a: R) => number, w: number) => track(t, ak.map((q) => ({ t: q.t, v: f(q.a), w, z: 0.82 })));
  let aL = tr((a) => a.x - a.w / 2, 18), aR = tr((a) => a.x + a.w / 2, 26);
  let aT = tr((a) => a.y - a.h / 2, 20), aB = tr((a) => a.y + a.h / 2, 20);
  const ar = tr((a) => a.r, 20);
  if (t >= at("result") && t < at("metrics")) {
    // On the chart the accent is the drag knob riding the ROAS line.
    const m = spring(t - at("result"), 20, 0.82);
    const dx = (knobX(t) - QX[N - 1]) * m, dy = (lineY(knobX(t)) - qy(Q[N - 1].v)) * m;
    aL += dx; aR += dx; aT += dy; aB += dy;
  }
  const aw = Math.max(0, aR - aL), ah = Math.max(0, aB - aT), ax = (aL + aR) / 2, ay = (aT + aB) / 2;

  // ---- background ----
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = "none";
  ctx.globalAlpha = 1;
  const g0 = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.62);
  g0.addColorStop(0, C.ground); g0.addColorStop(1, C.edge);
  ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
  const br = 1 + 0.06 * Math.sin((t / LOOP_SECONDS) * Math.PI * 2);
  const gr = Math.max(380 * S, Math.max(sw, sh) * k * 0.75) * br;
  const g1 = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, gr);
  g1.addColorStop(0, "rgba(52,208,124,0.075)"); g1.addColorStop(0.55, "rgba(52,208,124,0.025)"); g1.addColorStop(1, "rgba(52,208,124,0)");
  ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
  {
    const step = 46 * S * Math.pow(zoom, 0.35), dot = Math.max(1, 2 * S);
    const ox = W / 2 - Math.ceil(W / 2 / step) * step, oy = H / 2 - Math.ceil(H / 2 / step) * step;
    for (let y = oy; y < H; y += step) for (let x = ox; x < W; x += step) {
      const d = clamp01(Math.hypot(x - W / 2, (y - H / 2) * 1.35) / (W * 0.55));
      const a = 0.085 * (1 - d) * (1 - d);
      if (a < 0.004) continue;
      ctx.fillStyle = `rgba(200,230,215,${a.toFixed(4)})`;
      ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
    }
  }

  // ---- surface ----
  ctx.setTransform(k, 0, 0, k, W / 2, H / 2);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 80 * k; ctx.shadowOffsetY = 30 * k;
  rr(ctx, left, top, sw, sh, radius);
  const sg = ctx.createLinearGradient(0, top, 0, bottom);
  sg.addColorStop(0, C.surfTop); sg.addColorStop(1, C.surfBot);
  ctx.fillStyle = sg; ctx.fill();
  ctx.restore();

  ctx.save();
  rr(ctx, left, top, sw, sh, radius);
  ctx.clip();
  {
    const g = ctx.createRadialGradient(left, top, 0, left, top, Math.max(sw, sh) * 1.1);
    g.addColorStop(0, "rgba(52,208,124,0.06)"); g.addColorStop(1, "rgba(52,208,124,0)");
    ctx.fillStyle = g; ctx.fillRect(left, top, sw, sh);
  }

  const T = (s: string, x: number, y: number, o: Parameters<typeof text>[4]) => text(ctx, s, mx + x, my + y, o);
  const eyebrow = (id: Id, s: string, x: number, y: number) => {
    const v = vis(t, id, 0);
    const fs = 19 * L;
    const dx = id === "title" || id === "problem" ? 22 : 0;
    T(s, x + dx, y + fs * 0.36 + v.dy, { size: fs, family: mono, color: C.muted, ls: fs * 0.16, alpha: v.a, blur: v.blur });
  };

  // Leaf mark (the brand is anonymised on the site, so no logo).
  {
    const keys = (f: (id: Id) => number) => keysOf(f, 20, 0.82);
    const lx = track(t, keys((id) => (id === "title" || id === "problem" ? -530 : 0)));
    const ls = track(t, keys((id) => (id === "logo" || id === "logoEnd" ? 220 : id === "title" ? 160 : 0)));
    const la = t < at("problem") || t >= at("logoEnd") ? 1 : 1 - easeOutCubic((t - at("problem")) / 0.25);
    if (ls > 2 && la > 0.003) {
      ctx.save();
      ctx.globalAlpha = la;
      rr(ctx, mx + lx - ls / 2, my - ls / 2, ls, ls, ls * 0.25);
      ctx.fillStyle = "rgba(52,208,124,0.10)"; ctx.fill();
      ctx.strokeStyle = "rgba(52,208,124,0.28)"; ctx.lineWidth = 1.4; ctx.stroke();
      leaf(ctx, mx + lx, my, ls * 0.72, C.accent, Math.max(2, ls * 0.035));
      ctx.restore();
    }
  }

  // Title
  {
    const v = vis(t, "title", 0.05), v2 = vis(t, "title", 0.15);
    const x0 = -402;
    eyebrow("title", "PLANT NURSERY · HOME & GARDEN", x0, -88);
    T("D2C Nursery Brand", x0, 36 + v.dy, { size: 96, weight: 500, family: sans, color: C.text, ls: -2.6, alpha: v.a, blur: v.blur });
    T("Meta Ads case study · Apr 2025 – Nov 2026", x0, 90 + (L - 1) * 14 + v2.dy, { size: 26 * L, family: sans, color: C.muted, alpha: v2.a, blur: v2.blur });
  }

  // Problem
  {
    const v = vis(t, "problem", 0.05), v2 = vis(t, "problem", 0.15);
    const x0 = -590;
    eyebrow("problem", "THE PROBLEM", x0, -203);
    T("One hero product carried", x0, -110 + v.dy, { size: 70, weight: 500, family: sans, color: C.text, ls: -1.8, alpha: v.a, blur: v.blur });
    T("most of the sales.", x0, -36 + v.dy, { size: 70, weight: 500, family: sans, color: C.amber, ls: -1.8, alpha: v.a, blur: v.blur });
    T("It sold well, until it didn’t.", x0, 24 + v2.dy, { size: 32 * Lb, family: sans, color: C.text, alpha: v2.a, blur: v2.blur });
    const items = ["Up to ₹8.74L a month in Meta spend, my largest account", "Their long-time bestseller, Brazilian Wood, slowed down", "One item asked to carry the whole year"];
    const ex = easeInCubic((t - (nextAt("problem") - 0.2)) / 0.16);
    items.forEach((s, i) => {
      const e = easeOutCubic((t - EV.bullets[i]) / 0.45);
      const a = e * (1 - ex);
      const y = 98 + i * 50 * Lb + (1 - e) * 14;
      const bl = (1 - e) * 6 + ex * 8;
      T("—", x0, y, { size: 28 * Lb, family: sans, color: C.faint, alpha: a, blur: bl });
      T(s, x0 + 42 * Lb, y, { size: 28 * Lb, family: sans, color: C.muted, alpha: a, blur: bl, ls: -0.3 });
    });
  }

  // Seasons: a tab bar the cursor clicks through.
  const SEASONS = [
    { s: "Summer", picks: "aquatic plants and lotus tubers" },
    { s: "Monsoon", picks: "mangoes and rare fruiting trees" },
    { s: "Winter", picks: "tulips and saffron bulbs" },
  ];
  {
    const v = vis(t, "seasons", 0.05), v2 = vis(t, "seasons", 0.2);
    eyebrow("seasons", "WHAT CHANGED", TX0, -205);
    T("Let the season decide", TX0, -126 + v.dy, { size: 64, weight: 500, family: sans, color: C.text, ls: -1.6, alpha: v.a, blur: v.blur });
    T("the hero product.", TX0, -56 + v.dy, { size: 64, weight: 500, family: sans, color: C.text, ls: -1.6, alpha: v.a, blur: v.blur });
    if (v2.a > 0.003) {
      ctx.save();
      ctx.globalAlpha = v2.a;
      rr(ctx, mx + TX0, my + 20 + v2.dy, 600, 64, 32);
      ctx.fillStyle = "rgba(255,255,255,0.045)"; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.09)"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
      SEASONS.forEach((q, i) => T(q.s, TAB(i).x, TAB(i).y + 10 * Lb + v2.dy, { size: 26 * Lb, weight: 500, family: sans, color: C.muted, align: "center", alpha: v2.a, blur: v2.blur }));
    }
    const active = t < EV.tabs[0] ? 0 : t < EV.tabs[1] ? 1 : 2;
    const since = active === 0 ? at("seasons") + 0.3 : EV.tabs[active - 1] + 0.12;
    const e = easeOutCubic((t - since) / 0.4);
    const ex = easeInCubic((t - (nextAt("seasons") - 0.2)) / 0.16);
    const nextChange = active < 2 ? EV.tabs[active] : Infinity;
    const out = easeInCubic((t - (nextChange - 0.1)) / 0.12);
    T(SEASONS[active].picks, TX0, 172 + (1 - e) * 18 - out * 8, { size: 40 * Lb, family: sans, color: C.text, ls: -0.6, alpha: e * (1 - out) * (1 - ex) * v2.a, blur: (1 - e) * 8 + out * 8 + ex * 8 });
  }

  // Creative
  {
    const v = vis(t, "creative", 0.05), v2 = vis(t, "creative", 0.15);
    const x0 = -580;
    eyebrow("creative", "THE CREATIVE", x0, -170);
    T("Gardeners want to learn", x0, -80 + v.dy, { size: 64, weight: 500, family: sans, color: C.text, ls: -1.6, alpha: v.a, blur: v.blur });
    T("before they buy.", x0, -10 + v.dy, { size: 64, weight: 500, family: sans, color: C.accent, ls: -1.6, alpha: v.a, blur: v.blur });
    const ss = 26 * Lb;
    T("Short, genuinely educational videos outperformed", x0, 64 + v2.dy, { size: ss, family: sans, color: C.muted, alpha: v2.a, blur: v2.blur });
    T("the more polished ads we tried.", x0, 64 + ss * 1.45 + v2.dy, { size: ss, family: sans, color: C.muted, alpha: v2.a, blur: v2.blur });
    const chips = ["How to plant it", "Where it’s from", "What to expect"];
    const fs = 18 * L;
    const ex = easeInCubic((t - (nextAt("creative") - 0.2)) / 0.16);
    let x = x0;
    const y = 64 + ss * 1.45 + 46;
    chips.forEach((c, i) => {
      const e = easeOutCubic((t - EV.chips[i]) / 0.4);
      const a = e * (1 - ex);
      const lw = measure(ctx, c, fs, 400, mono, fs * 0.04);
      const cw = lw + 36, ch = fs + 26;
      if (a > 0.003) {
        ctx.save();
        ctx.globalAlpha = a;
        setBlur(ctx, (1 - e) * 6 + ex * 8);
        rr(ctx, mx + x, my + y + (1 - e) * 12, cw, ch, ch / 2);
        ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.restore();
        T(c, x + 18, y + ch / 2 + fs * 0.36 + (1 - e) * 12, { size: fs, family: mono, color: C.text, ls: fs * 0.04, alpha: a, blur: (1 - e) * 6 + ex * 8 });
      }
      x += cw + 14;
    });
  }

  // Result: drag the knob along the real quarterly ROAS line.
  {
    const v = vis(t, "result", 0.05);
    const x0 = -590;
    eyebrow("result", "OVER 20 MONTHS", x0, -225)
    T("Quarterly Meta Ads ROAS", x0, -150 + v.dy, { size: 30 * Lb, family: sans, color: C.muted, alpha: v.a, blur: v.blur });
    const kx = knobX(t);
    // Readout steps quarter by quarter, rising through a mask.
    {
      const base = 30;
      const size = 150;
      ctx.save();
      ctx.beginPath();
      ctx.rect(mx + x0 - 10, my + base - size * 0.95, 560, size * 1.2);
      ctx.clip();
      for (let i = 0; i < N; i++) {
        const inP = i === 0 ? 1 : clamp01((kx - (QX[i] - 40)) / 40);
        const outP = i === N - 1 ? 0 : clamp01((kx - (QX[i + 1] - 40)) / 40);
        const a = (inP - outP) * v.a;
        if (a <= 0.003 && !(i === 0 && outP < 1)) continue;
        const y = base + (1 - inP) * size * 0.9 - outP * size * 0.9;
        const col = i === 0 ? C.amber : C.accent;
        T(`${Q[i].v.toFixed(2)}x`, x0, y - my + my + v.dy, { size, weight: 500, family: sans, color: col, ls: -5, alpha: i === 0 ? (1 - outP) * v.a : a, blur: v.blur + (1 - inP) * 6 + outP * 6 });
      }
      ctx.restore();
    }
    const ce = easeOutCubic((t - EV.chip) / 0.4) * v.a;
    if (ce > 0.003) {
      const fs = 20 * L, label = "↗ 3.16x Meta ROAS across 20 months";
      const lw = measure(ctx, label, fs, 400, mono, fs * 0.06);
      ctx.save();
      ctx.globalAlpha = ce;
      rr(ctx, mx + x0, my + 86 + (1 - ce) * 10, lw + 32, fs + 22, (fs + 22) / 2);
      ctx.strokeStyle = "rgba(52,208,124,0.35)"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
      T(label, x0 + 16, 86 + (fs + 22) / 2 + fs * 0.36 + (1 - ce) * 10, { size: fs, family: mono, color: C.text, ls: fs * 0.06, alpha: ce });
    }
    // Chart
    const cv = vis(t, "result", 0.2);
    if (cv.a > 0.003) {
      ctx.save();
      ctx.globalAlpha = cv.a;
      ctx.fillStyle = "rgba(255,255,255,0.07)";
      for (const gy of [qy(2.0), qy(3.0), qy(4.0)]) ctx.fillRect(mx + 40, my + gy, 560, 1);
      // Area + line, revealed up to the knob.
      const pts: [number, number][] = [[QX[0], qy(Q[0].v)]];
      for (let i = 1; i < N; i++) if (QX[i] <= kx) pts.push([QX[i], qy(Q[i].v)]);
      if (kx > pts[pts.length - 1][0]) pts.push([kx, lineY(kx)]);
      const ag = ctx.createLinearGradient(0, my - 130, 0, my + 170);
      ag.addColorStop(0, "rgba(52,208,124,0.22)"); ag.addColorStop(1, "rgba(52,208,124,0)");
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(mx + x, my + y) : ctx.moveTo(mx + x, my + y)));
      ctx.lineTo(mx + pts[pts.length - 1][0], my + 170);
      ctx.lineTo(mx + QX[0], my + 170);
      ctx.closePath();
      ctx.fillStyle = ag; ctx.fill();
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(mx + x, my + y) : ctx.moveTo(mx + x, my + y)));
      ctx.strokeStyle = C.accent; ctx.lineWidth = 3.5; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke();
      ctx.restore();
      for (let i = 0; i < N; i++) {
        const reached = clamp01((kx - (QX[i] - 6)) / 24);
        T(Q[i].q, QX[i], 214, { size: 15 * L, family: mono, color: C.faint, align: "center", ls: 1, alpha: cv.a });
        if (i === 0 || i === N - 1) T(i === 0 ? "baseline" : "partial", QX[i], 214 + 24 * L, { size: 13 * L, family: mono, color: C.faint, align: "center", ls: 1, alpha: cv.a * 0.8 });
        if (reached > 0.01) {
          ctx.save();
          ctx.globalAlpha = cv.a * reached;
          ctx.fillStyle = i === 0 ? C.amber : C.text;
          ctx.beginPath(); ctx.arc(mx + QX[i], my + qy(Q[i].v), 6, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          T(Q[i].v.toFixed(2), QX[i], qy(Q[i].v) - 22 - (1 - reached) * 8, { size: 20 * Lb, weight: 500, family: sans, color: i === 0 ? C.amber : C.text, align: "center", alpha: cv.a * reached });
        }
      }
    }
  }

  // Metrics
  {
    const v = vis(t, "metrics", 0);
    eyebrow("metrics", "20 MONTHS", -580, -190);
    ctx.save();
    ctx.globalAlpha = v.a;
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(mx - 0.6, my - 130, 1.2, 360);
    ctx.fillRect(mx - 600, my + 62, 1200, 1.2);
    ctx.restore();
    const cells = [
      { x: -325, y: -40, a: "₹3.71L", b: "₹26.78L", label: "Monthly store sales, Apr 2025 → Oct 2026" },
      { x: 325, y: -40, a: "1.93x", b: "3.16x", label: "Meta ROAS, Q1 2025 → 20 months" },
      { x: -325, y: 160, a: "", b: "18,528", label: "Shopify orders, 20 months" },
      { x: 325, y: 160, a: "", b: "₹3.28Cr", label: "Store sales, all channels" },
    ];
    const ex = easeInCubic((t - (nextAt("metrics") - 0.2)) / 0.16);
    cells.forEach((c, i) => {
      const e = easeOutCubic((t - EV.metrics[i]) / 0.5);
      const a = e * (1 - ex);
      if (a <= 0.003) return;
      const fs = 66;
      const parts: [string, string][] = c.a ? [[c.a, C.amber], [" → ", C.faint], [c.b, C.accent]] : [[c.b, C.accent]];
      const ws = parts.map(([s]) => measure(ctx, s, fs, 500, sans, -1.8));
      let x = c.x - ws.reduce((q, r) => q + r, 0) / 2;
      parts.forEach(([s, col], j) => {
        T(s, x, c.y + (1 - e) * 30, { size: fs, weight: 500, family: sans, color: col, ls: -1.8, alpha: a, blur: (1 - e) * 8 + ex * 8 });
        x += ws[j];
      });
      T(c.label, c.x, c.y + 50 + (L - 1) * 16, { size: 24 * L, family: sans, color: C.muted, align: "center", alpha: a, blur: (1 - e) * 6 + ex * 8 });
    });
  }

  // Outro
  {
    const v = vis(t, "outro", 0.05), v2 = vis(t, "outro", 0.2);
    const x0 = -256;
    T("Gautam Khetwani", x0, -6 + v.dy, { size: 76, weight: 500, family: sans, color: C.text, ls: -1.8, alpha: v.a, blur: v.blur });
    const fs = 20 * L;
    const lab = "FULL CASE STUDY BELOW";
    T(lab, x0 + 2, 52 + (L - 1) * 10 + v2.dy, { size: fs, family: mono, color: C.accent, ls: fs * 0.14, alpha: v2.a, blur: v2.blur });
    const lw = measure(ctx, lab, fs, 400, mono, fs * 0.14);
    const bob = Math.sin((t - at("outro")) * Math.PI * 2) * 4;
    ctx.save();
    ctx.globalAlpha = v2.a;
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const chx = mx + x0 + lw + 22, chy = my + 44 + (L - 1) * 10 + bob + v2.dy;
    ctx.beginPath(); ctx.moveTo(chx - 7, chy - 4); ctx.lineTo(chx, chy + 3); ctx.lineTo(chx + 7, chy - 4); ctx.stroke();
    ctx.restore();
  }

  // ---- accent ----
  if (aw > 0.5 && ah > 0.5) {
    const x = mx + ax - aw / 2, y = my + ay - ah / 2;
    const big = clamp01((ah - 40) / 80);
    ctx.save();
    if (big > 0) { ctx.shadowColor = `rgba(52,208,124,${(0.28 * big).toFixed(3)})`; ctx.shadowBlur = 50 * k; ctx.shadowOffsetY = 10 * k; }
    rr(ctx, x, y, aw, ah, ar);
    const ag = ctx.createLinearGradient(0, y, 0, y + ah);
    ag.addColorStop(0, C.accentHi); ag.addColorStop(1, C.accentLo);
    ctx.fillStyle = ag; ctx.fill();
    ctx.restore();
    if (ah > 24) {
      ctx.save(); rr(ctx, x, y, aw, ah, ar); ctx.clip();
      const hl = ctx.createLinearGradient(0, y, 0, y + Math.min(ah, 60));
      hl.addColorStop(0, "rgba(255,255,255,0.28)"); hl.addColorStop(0.08, "rgba(255,255,255,0.06)"); hl.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = hl; ctx.fillRect(x, y, aw, Math.min(ah, 60));
      ctx.restore();
    }
    // Tab labels turn dark where the green indicator sits under them.
    if (t >= at("seasons") && t < at("creative")) {
      const v2 = vis(t, "seasons", 0.2);
      ctx.save();
      rr(ctx, x, y, aw, ah, ar);
      ctx.clip();
      SEASONS.forEach((q, i) => T(q.s, TAB(i).x, TAB(i).y + 10 * Lb + v2.dy, { size: 26 * Lb, weight: 500, family: sans, color: C.onAccent, align: "center", alpha: v2.a }));
      ctx.restore();
    }
    const ratio = Math.max(aw / Math.max(ah, 1), ah / Math.max(aw, 1));
    const gkA = clamp01((ah - 70) / 40) * clamp01(1 - (ratio - 1) / 0.4) * (t > at("outro") - 0.1 ? 1 : 0);
    if (gkA > 0.003) {
      text(ctx, "GK", mx + ax, my + ay + ah * 0.145, { size: ah * 0.4, weight: 500, family: sans, color: C.onAccent, align: "center", ls: -ah * 0.012, alpha: gkA });
    }
  }
  ctx.restore();

  // Rim
  ctx.save();
  rr(ctx, left + 0.5 / zoom, top + 0.5 / zoom, sw - 1 / zoom, sh - 1 / zoom, radius);
  const rim = ctx.createLinearGradient(0, top, 0, bottom);
  rim.addColorStop(0, "rgba(255,255,255,0.16)"); rim.addColorStop(0.35, "rgba(255,255,255,0.07)"); rim.addColorStop(1, "rgba(255,255,255,0.045)");
  ctx.strokeStyle = rim; ctx.lineWidth = 1.4 / zoom; ctx.stroke();
  ctx.restore();

  // Vignette + cursor
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const gv = ctx.createRadialGradient(W / 2, H / 2, W * 0.32, W / 2, H / 2, W * 0.78);
  gv.addColorStop(0, "rgba(0,0,0,0)"); gv.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = gv; ctx.fillRect(0, 0, W, H);
  drawCursor(ctx, W / 2 + cx * k, H / 2 + cy * k, S * p.cursor * (1 - 0.1 * press));
};
