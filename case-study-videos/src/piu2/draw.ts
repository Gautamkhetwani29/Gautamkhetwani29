// Piu Snooze case study, rebuilt on the hero loop's rules: one shape that
// never cuts, a cursor that does the work, 120 BPM, one travelling green
// accent. Copy and figures are verbatim from the site's case-study card.

import { clamp01, easeInCubic, easeOutCubic, lerp, spring, track, bump, type Key } from "../hero2/motion";
import { drawCursor, measure, rr, setBlur, text, font } from "../hero2/draw";

export const BEAT = 0.5;
const b = (n: number) => n * BEAT;
export const LOOP_SECONDS = b(46);

export type Assets = { logo: HTMLImageElement; ads: HTMLImageElement; sans: string; mono: string };
export type Profile = { zoom: Record<Id, number>; L: number; cursor: number };
type Id = "logo" | "title" | "problem" | "approach" | "catalogue" | "result" | "metrics" | "outro" | "logoEnd";

const STATES: { id: Id; at: number }[] = [
  { id: "logo", at: b(0) },
  { id: "title", at: b(1) },
  { id: "problem", at: b(5) },
  { id: "approach", at: b(11) },
  { id: "catalogue", at: b(17.5) },
  { id: "result", at: b(24) },
  { id: "metrics", at: b(30) },
  { id: "outro", at: b(37) },
  { id: "logoEnd", at: b(43) },
];
const EV = {
  bullets: [b(6.5), b(7), b(7.5)],
  checks: [b(13), b(14), b(15)],
  grab: b(19.5),
  dragStart: b(19.75),
  release: b(22),
  valueRise: b(24.75),
  barGrow: b(25.5),
  chip: b(26.5),
  metrics: [b(30.75), b(31.25), b(31.75), b(32.25)],
};

export const DESKTOP: Profile = {
  zoom: { logo: 1.1, title: 1.3, problem: 1.18, approach: 1.2, catalogue: 1.1, result: 1.2, metrics: 1.2, outro: 1.35, logoEnd: 1.1 },
  L: 1,
  cursor: 1.2,
};
export const PHONE: Profile = {
  zoom: { logo: 1.8, title: 1.45, problem: 1.3, approach: 1.32, catalogue: 1.2, result: 1.3, metrics: 1.3, outro: 1.6, logoEnd: 1.8 },
  L: 1.6,
  cursor: 1.7,
};

const C = {
  ground: "#0a0f0d", edge: "#060908", surfTop: "#151d19", surfBot: "#0c1210",
  text: "#f4f5f1", muted: "#8a948d", faint: "#5f6964",
  accent: "#34d07c", accentHi: "#4fe093", accentLo: "#27b56a", onAccent: "#04140b", amber: "#c08a52",
};

const SHAPE: Record<Id, [number, number, number]> = {
  logo: [220, 220, 56], title: [1160, 300, 48], problem: [1300, 480, 44], approach: [1250, 500, 44],
  catalogue: [1400, 760, 40], result: [1300, 520, 44], metrics: [1300, 520, 44], outro: [980, 300, 48], logoEnd: [220, 220, 56],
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

// ---- geometry shared by drawing, accent and cursor -------------------------
const BOX = (k: number) => ({ x: -625 + 70 + 17, y: 60 + k * 66 - 11 });
const REGION = { l: -620, r: 620, t: -30, b: 322 };
const ADS_H = REGION.b - REGION.t + 70;
const ADS_OVER = (assetsW: number) => Math.max(0, (ADS_H * assetsW) / 524 - (REGION.r - REGION.l));
const BAR = { before: 330, after: 480, w: 110, base: 190, hb: 65, ha: 300 };

type R = { x: number; y: number; w: number; h: number; r: number };
const accentKeys = (): { t: number; a: R }[] => [
  { t: 0, a: { x: 0, y: 0, w: 0, h: 0, r: 0 } },
  { t: at("title"), a: { x: -332 + 6, y: -88, w: 10, h: 10, r: 5 } },
  { t: at("problem"), a: { x: -580 + 6, y: -183, w: 10, h: 10, r: 5 } },
  { t: at("approach"), a: { x: BOX(0).x, y: BOX(0).y, w: 10, h: 10, r: 5 } },
  { t: EV.checks[0] - 0.05, a: { x: BOX(0).x, y: BOX(0).y, w: 34, h: 34, r: 9 } },
  { t: EV.checks[1] - 0.05, a: { x: BOX(1).x, y: BOX(1).y, w: 34, h: 34, r: 9 } },
  { t: EV.checks[2] - 0.05, a: { x: BOX(2).x, y: BOX(2).y, w: 34, h: 34, r: 9 } },
  { t: at("catalogue"), a: { x: REGION.l + 90, y: REGION.b + 22, w: 180, h: 5, r: 2.5 } },
  { t: at("result"), a: { x: BAR.after, y: BAR.base - 2, w: BAR.w, h: 4, r: 2 } },
  { t: EV.barGrow, a: { x: BAR.after, y: BAR.base - BAR.ha / 2, w: BAR.w, h: BAR.ha, r: 6 } },
  { t: at("metrics"), a: { x: -325, y: 32, w: 64, h: 5, r: 2.5 } },
  { t: at("outro"), a: { x: -375, y: 0, w: 150, h: 150, r: 38 } },
  { t: at("logoEnd"), a: { x: 0, y: 0, w: 0, h: 0, r: 0 } },
];

// ---- cursor ------------------------------------------------------------------
const cursorPts = (overW: number) => [
  { t: 0, x: 190, y: 190 },
  { t: at("title") + 0.3, x: 520, y: 210 },
  { t: at("problem") + 0.3, x: 560, y: 300 },
  { t: EV.checks[0] - 0.6, x: BOX(0).x + 4, y: BOX(0).y + 6 },
  { t: EV.checks[1] - 0.55, x: BOX(1).x + 4, y: BOX(1).y + 6 },
  { t: EV.checks[2] - 0.55, x: BOX(2).x + 4, y: BOX(2).y + 6 },
  { t: EV.checks[2] + 0.45, x: 470, y: 300 },
  { t: EV.grab - 0.75, x: 380, y: 140 },
  { t: EV.dragStart, x: 380 - overW, y: 150, w: 5.2, z: 1 },
  { t: EV.release + 0.4, x: 600, y: 420 },
  { t: at("result") + 0.3, x: 600, y: 330 },
  { t: at("metrics") + 0.3, x: 600, y: 330 },
  { t: at("outro") + 0.3, x: 420, y: 200 },
  { t: at("logoEnd") + 0.2, x: 190, y: 190 },
];

export const draw = (ctx: CanvasRenderingContext2D, W: number, H: number, t: number, tf: number, p: Profile, A: Assets) => {
  const S = W / 1920;
  const { sans, mono } = A;
  const L = p.L;
  const Lb = 1 + (L - 1) * 0.5;
  const over = ADS_OVER(A.ads.naturalWidth);

  const pts = cursorPts(over);
  const cx = track(t, pts.map((q) => ({ t: q.t, v: q.x, w: q.w ?? 11, z: q.z ?? 1 })));
  const cy = track(t, pts.map((q) => ({ t: q.t, v: q.y, w: q.w ?? 11, z: q.z ?? 1 })));
  const held = clamp01((t - EV.grab) / 0.08) * (1 - clamp01((t - EV.release) / 0.1));
  const press = Math.max(held, ...EV.checks.map((c) => bump(t, c)));
  const grabX = 380;
  const drag = t < EV.grab ? 0 : t < EV.release ? clamp01((grabX - cx) / over) : clamp01((grabX - track(EV.release, pts.map((q) => ({ t: q.t, v: q.x, w: q.w ?? 11, z: q.z ?? 1 })))) / over);

  const zoom = track(t, keysOf((id) => p.zoom[id], 7.5, 1));
  const k = S * zoom;
  let left = track(t, keysOf((id) => -SHAPE[id][0] / 2, 19, 0.8));
  let right = track(t, keysOf((id) => SHAPE[id][0] / 2, 23, 0.8));
  let top = track(t, keysOf((id) => -SHAPE[id][1] / 2, 21, 0.8));
  let bottom = track(t, keysOf((id) => SHAPE[id][1] / 2, 18, 0.8));
  const radius = track(t, keysOf((id) => SHAPE[id][2], 21, 0.8));
  const sq = 1 - 0.01 * Math.max(...EV.checks.map((c) => bump(t, c)));
  const mx = (left + right) / 2, my = (top + bottom) / 2;
  left = mx + (left - mx) * sq; right = mx + (right - mx) * sq; top = my + (top - my) * sq; bottom = my + (bottom - my) * sq;
  const sw = right - left, sh = bottom - top;

  const ak = accentKeys();
  const atr = (f: (a: R) => number) => track(t, ak.map((q) => ({ t: q.t, v: f(q.a), w: 20, z: 0.82 })));
  let ax = atr((a) => a.x);
  const ay = atr((a) => a.y), aw = atr((a) => a.w), ah = atr((a) => a.h), ar = atr((a) => a.r);
  if (t >= at("catalogue") && t < at("result")) {
    // The scrollbar thumb follows the drag.
    ax += drag * (REGION.r - REGION.l - 180) * spring(t - at("catalogue"), 20, 0.82) * (1 - spring(t - at("result"), 20, 0.82));
  }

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
    // Only the title and problem eyebrows carry the green dot.
    const dx = id === "title" || id === "problem" ? 22 : 0;
    T(s, x + dx, y + fs * 0.36 + v.dy, { size: fs, family: mono, color: C.muted, ls: fs * 0.16, alpha: v.a, blur: v.blur });
  };

  // Logo element: fills the shape in the logo states, a tile on the title plate.
  {
    const lt = t < at("problem") ? 1 : t >= at("logoEnd") ? 1 : 0;
    const keys = (f: (id: Id) => number) => keysOf(f, 20, 0.82);
    const lx = track(t, keys((id) => (id === "title" ? -460 : id === "problem" ? -460 : 0)));
    const ls = track(t, keys((id) => (id === "logo" || id === "logoEnd" ? 220 : id === "title" ? 160 : 0)));
    const la = lt ? 1 : 1 - easeOutCubic((t - at("problem")) / 0.25);
    if (ls > 2 && la > 0.003) {
      ctx.save();
      ctx.globalAlpha = la;
      rr(ctx, mx + lx - ls / 2, my - ls / 2, ls, ls, ls * 0.25);
      ctx.clip();
      ctx.drawImage(A.logo, mx + lx - ls / 2, my - ls / 2, ls, ls);
      ctx.restore();
    }
  }

  // Title
  {
    const v = vis(t, "title", 0.05), v2 = vis(t, "title", 0.15);
    const x0 = -332;
    eyebrow("title", "SLEEPWEAR · D2C FASHION", x0, -88);
    T("Piu Snooze", x0, 38 + v.dy, { size: 112, weight: 500, family: sans, color: C.text, ls: -3, alpha: v.a, blur: v.blur });
    T("Meta Ads case study · Nov 2025 – Jan 2026", x0, 92 + (L - 1) * 14 + v2.dy, { size: 26 * L, family: sans, color: C.muted, alpha: v2.a, blur: v2.blur });
  }

  // Problem
  {
    const v = vis(t, "problem", 0.05), v2 = vis(t, "problem", 0.15);
    const x0 = -580;
    eyebrow("problem", "THE PROBLEM", x0, -183);
    const hs = 80;
    const w1 = measure(ctx, "Stuck at ", hs, 500, sans, -2);
    const w2 = measure(ctx, "₹22,478", hs, 500, sans, -2);
    const o = { size: hs, weight: 500, family: sans, ls: -2, alpha: v.a, blur: v.blur };
    T("Stuck at ", x0, -80 + v.dy, { ...o, color: C.text });
    T("₹22,478", x0 + w1, -80 + v.dy, { ...o, color: C.amber });
    T(" a month.", x0 + w1 + w2, -80 + v.dy, { ...o, color: C.text });
    T("Not failing. Just flat.", x0, -22 + v2.dy, { size: 34 * Lb, family: sans, color: C.muted, alpha: v2.a, blur: v2.blur });
    const items = ["Twelve, thirteen orders a month", "Meta spend that came and went", "No fast checkout for shoppers from the ads"];
    const ex = easeInCubic((t - (nextAt("problem") - 0.2)) / 0.16);
    items.forEach((s, i) => {
      const e = easeOutCubic((t - EV.bullets[i]) / 0.45);
      const a = e * (1 - ex);
      const y = 70 + i * 52 * Lb + (1 - e) * 14;
      T("—", x0, y, { size: 30 * Lb, family: sans, color: C.faint, alpha: a, blur: (1 - e) * 6 + ex * 8 });
      T(s, x0 + 44 * Lb, y, { size: 30 * Lb, family: sans, color: C.text, alpha: a, blur: (1 - e) * 6 + ex * 8, ls: -0.3 });
    });
  }

  // Approach: the cursor checks off each change.
  {
    const v = vis(t, "approach", 0.05);
    const x0 = -555;
    eyebrow("approach", "WHAT I DID", x0, -190);
    T("I didn’t touch the product", x0, -110 + v.dy, { size: 64, weight: 500, family: sans, color: C.text, ls: -1.6, alpha: v.a, blur: v.blur });
    T("or the offer.", x0, -38 + v.dy, { size: 64, weight: 500, family: sans, color: C.text, ls: -1.6, alpha: v.a, blur: v.blur });
    const items = ["Rebuilt the campaign structure", "Tightened who we were retargeting", "Went back to basics on creative"];
    items.forEach((s, i) => {
      const iv = vis(t, "approach", 0.25 + i * 0.12);
      const bx = mx + BOX(i).x, by = my + BOX(i).y;
      ctx.save();
      ctx.globalAlpha = iv.a;
      rr(ctx, bx - 17, by - 17 + iv.dy, 34, 34, 9);
      ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1.4; ctx.stroke();
      if (t > EV.checks[i] + 0.4) {
        ctx.strokeStyle = C.accent; ctx.lineWidth = 3.2; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(bx - 8, by + iv.dy); ctx.lineTo(bx - 2, by + 6 + iv.dy); ctx.lineTo(bx + 9, by - 7 + iv.dy); ctx.stroke();
      }
      ctx.restore();
      const done = t > EV.checks[i] + 0.05;
      T(String(i + 1).padStart(2, "0"), x0 + 56, BOX(i).y + 7 + iv.dy, { size: 18 * Lb, family: mono, color: C.faint, alpha: iv.a, blur: iv.blur });
      T(s, x0 + 56 + 44 * Lb, BOX(i).y + 11 + iv.dy, { size: 32 * Lb, family: sans, color: done ? C.text : C.muted, alpha: iv.a, blur: iv.blur, ls: -0.3 });
    });
  }

  // Catalogue: the strip of real ads is dragged by the cursor.
  {
    const v = vis(t, "catalogue", 0.05), v2 = vis(t, "catalogue", 0.15);
    const x0 = -630;
    eyebrow("catalogue", "THE SURPRISE", x0, -330);
    T("Plain catalogue ads", x0, -250 + v.dy, { size: 60, weight: 500, family: sans, color: C.text, ls: -1.4, alpha: v.a, blur: v.blur });
    T("outperformed everything.", x0, -186 + v.dy, { size: 60, weight: 500, family: sans, color: C.accent, ls: -1.4, alpha: v.a, blur: v.blur });
    const ss = 24 * Lb;
    T("Video, product reels, UGC-style content: all tested.", x0, -132 + v2.dy, { size: ss, family: sans, color: C.muted, alpha: v2.a, blur: v2.blur });
    T("The least “creative” option quietly won.", x0, -132 + ss * 1.45 + v2.dy, { size: ss, family: sans, color: C.muted, alpha: v2.a, blur: v2.blur });
    const iv = vis(t, "catalogue", 0.3);
    if (iv.a > 0.003) {
      const rw = REGION.r - REGION.l, rh = REGION.b - REGION.t;
      const iw = (ADS_H * A.ads.naturalWidth) / 524;
      ctx.save();
      ctx.globalAlpha = iv.a;
      setBlur(ctx, iv.blur);
      rr(ctx, mx + REGION.l, my + REGION.t + iv.dy, rw, rh, 18);
      ctx.clip();
      ctx.fillStyle = "#e9ecea";
      ctx.fillRect(mx + REGION.l, my + REGION.t + iv.dy, rw, rh);
      ctx.drawImage(A.ads, mx + REGION.l - drag * over, my + REGION.t + iv.dy, iw, ADS_H);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = iv.a;
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      rr(ctx, mx + REGION.l, my + REGION.b + 20, rw, 5, 2.5);
      ctx.fill();
      ctx.restore();
    }
  }

  // Result
  {
    const v = vis(t, "result", 0.05);
    const x0 = -580;
    eyebrow("result", "ONE MONTH LATER", x0, -190);
    T("Monthly store sales", x0, -112 + v.dy, { size: 32 * Lb, family: sans, color: C.muted, alpha: v.a, blur: v.blur });
    riseLeft(ctx, "₹1,04,106", mx + x0, my + 40, 140, C.accent, EV.valueRise, t, sans, v.a, v.blur);
    const ce = easeOutCubic((t - EV.chip) / 0.4) * v.a;
    if (ce > 0.003) {
      const fs = 20 * L, label = "↗ +363% vs previous avg month";
      const lw = measure(ctx, label, fs, 400, mono, fs * 0.06);
      ctx.save();
      ctx.globalAlpha = ce;
      rr(ctx, mx + x0, my + 92 + (1 - ce) * 10, lw + 32, fs + 22, (fs + 22) / 2);
      ctx.strokeStyle = "rgba(52,208,124,0.35)"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
      T(label, x0 + 16, 92 + (fs + 22) / 2 + fs * 0.36 + (1 - ce) * 10, { size: fs, family: mono, color: C.text, ls: fs * 0.06, alpha: ce });
    }
    // Before bar (the after bar is the accent itself).
    ctx.save();
    ctx.globalAlpha = v.a;
    ctx.fillStyle = "rgba(255,255,255,0.09)";
    rr(ctx, mx + BAR.before - BAR.w / 2, my + BAR.base - BAR.hb + v.dy, BAR.w, BAR.hb, 6);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(mx + 250, my + BAR.base + 0.5, 300, 1.2);
    ctx.restore();
    const fs = 28;
    T("₹22.5K", BAR.before, BAR.base - BAR.hb - 18 + v.dy, { size: fs * Lb, weight: 500, family: sans, color: C.amber, align: "center", alpha: v.a, blur: v.blur });
    const ga = easeOutCubic((t - EV.barGrow - 0.25) / 0.4) * v.a;
    T("₹1.04L", BAR.after, BAR.base - BAR.ha - 18, { size: fs * Lb, weight: 500, family: sans, color: C.text, align: "center", alpha: ga });
    const ls = 16 * L;
    T("JUL–OCT AVG", BAR.before, BAR.base + 36, { size: ls, family: mono, color: C.faint, align: "center", ls: ls * 0.14, alpha: v.a });
    T("NOV 2025", BAR.after, BAR.base + 36, { size: ls, family: mono, color: C.faint, align: "center", ls: ls * 0.14, alpha: v.a });
  }

  // Metrics
  {
    const v = vis(t, "metrics", 0);
    eyebrow("metrics", "THE NUMBERS", -580, -190);
    ctx.save();
    ctx.globalAlpha = v.a;
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(mx - 0.6, my - 130, 1.2, 360);
    ctx.fillRect(mx - 600, my + 62, 1200, 1.2);
    ctx.restore();
    const cells: { x: number; y: number; parts: [string, string][]; label: string }[] = [
      { x: -325, y: -40, parts: [["1.12", C.amber], [" → ", C.faint], ["3.18", C.accent]], label: "Meta ROAS, 3 months" },
      { x: 325, y: -40, parts: [["₹1,584", C.amber], [" → ", C.faint], ["₹615", C.accent]], label: "Cost per Meta purchase" },
      { x: -325, y: 160, parts: [["+414%", C.text]], label: "Avg. monthly store sales" },
      { x: 325, y: 160, parts: [["72%", C.text]], label: "Of purchases from one catalogue campaign" },
    ];
    const ex = easeInCubic((t - (nextAt("metrics") - 0.2)) / 0.16);
    cells.forEach((c, i) => {
      const e = easeOutCubic((t - EV.metrics[i]) / 0.5);
      const a = e * (1 - ex);
      if (a <= 0.003) return;
      const fs = 76;
      const ws = c.parts.map(([s]) => measure(ctx, s, fs, 500, sans, -2));
      let x = c.x - ws.reduce((p, q) => p + q, 0) / 2;
      c.parts.forEach(([s, col], j) => {
        T(s, x, c.y + (1 - e) * 30, { size: fs, weight: 500, family: sans, color: col, ls: -2, alpha: a, blur: (1 - e) * 8 + ex * 8 });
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
  {
    const x = mx + ax - aw / 2, y = my + ay - ah / 2;
    if (aw > 0.5 && ah > 0.5) {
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
      // A dark check inside the accent while it is a checkbox.
      if (t >= at("approach") && t < at("catalogue") && ah > 26 && ah < 40) {
        const cxm = mx + ax, cym = my + ay;
        const ci = EV.checks.findIndex((c, i) => t >= c && (i === 2 || t < EV.checks[i + 1]));
        if (ci >= 0) {
          const pr = easeOutCubic((t - EV.checks[ci]) / 0.18);
          ctx.save();
          ctx.strokeStyle = C.onAccent; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.lineJoin = "round";
          ctx.beginPath(); ctx.moveTo(cxm - 8, cym);
          ctx.lineTo(lerp(cxm - 8, cxm - 2, clamp01(pr * 2)), lerp(cym, cym + 6, clamp01(pr * 2)));
          if (pr > 0.5) ctx.lineTo(lerp(cxm - 2, cxm + 9, (pr - 0.5) * 2), lerp(cym + 6, cym - 7, (pr - 0.5) * 2));
          ctx.stroke();
          ctx.restore();
        }
      }
      // GK while it is the sign-off square.
      const ratio = Math.max(aw / Math.max(ah, 1), ah / Math.max(aw, 1));
      const sqr = clamp01(1 - (ratio - 1) / 0.4);
      const gkA = clamp01((ah - 70) / 40) * sqr * (t > at("outro") - 0.1 ? 1 : 0);
      if (gkA > 0.003) {
        text(ctx, "GK", mx + ax, my + ay + ah * 0.145, { size: ah * 0.4, weight: 500, family: sans, color: C.onAccent, align: "center", ls: -ah * 0.012, alpha: gkA });
      }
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
  void tf;
  drawCursor(ctx, W / 2 + cx * k, H / 2 + cy * k, S * p.cursor * (1 - 0.1 * press));
};

// Glyphs rise into place, left-aligned. Only the true figure is ever drawn.
function riseLeft(ctx: CanvasRenderingContext2D, str: string, x0: number, base: number, size: number, color: string, start: number, t: number, sans: string, alpha: number, blurPx: number) {
  if (alpha <= 0.003) return;
  ctx.save();
  font(ctx, size, 500, sans, 0);
  const ls = -size * 0.035;
  const chars = [...str];
  const ws = chars.map((c) => ctx.measureText(c).width);
  const total = ws.reduce((a, c) => a + c, 0) + ls * (chars.length - 1);
  ctx.beginPath();
  ctx.rect(x0 - 20, base - size * 0.95, total + 40, size * 1.2);
  ctx.clip();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  let x = x0;
  chars.forEach((c, i) => {
    const e = 1 - Math.pow(1 - clamp01((t - start - i * 0.045) / 0.55), 4);
    if (e > 0.001) {
      ctx.save();
      ctx.globalAlpha *= clamp01(e * 1.6);
      setBlur(ctx, blurPx + (1 - e) * 6);
      ctx.fillText(c, x + ws[i] / 2, base + (1 - e) * size * 0.95);
      ctx.restore();
    }
    x += ws[i] + ls;
  });
  ctx.restore();
}
