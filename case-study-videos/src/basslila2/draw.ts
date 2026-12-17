// Basslila case study on the one-shape engine (see piu2, nursery2). The
// cursor drags a divider from Meta's on-paper ROAS to the backend revenue
// the dashboard can't see. Copy and figures are verbatim from the old cut.

import { clamp01, easeInCubic, easeOutCubic, spring, track, type Key } from "../hero2/motion";
import { drawCursor, measure, rr, text } from "../hero2/draw";

const b = (n: number) => n * 0.5;
export const LOOP_SECONDS = b(46);

export type Assets = { logo: HTMLImageElement; sans: string; mono: string };
export type Profile = { zoom: Record<Id, number>; L: number; cursor: number };
type Id = "logo" | "title" | "start" | "offer" | "compare" | "why" | "metrics" | "outro" | "logoEnd";

const STATES: { id: Id; at: number }[] = [
  { id: "logo", at: b(0) },
  { id: "title", at: b(1) },
  { id: "start", at: b(5) },
  { id: "offer", at: b(11) },
  { id: "compare", at: b(17) },
  { id: "why", at: b(23.5) },
  { id: "metrics", at: b(29.5) },
  { id: "outro", at: b(37) },
  { id: "logoEnd", at: b(43) },
];
const EV = {
  bullets: [b(6.5), b(7), b(7.5)],
  underline: b(12.5),
  chips: [b(12.75), b(13.25), b(13.75)],
  grab: b(18.75),
  dragStart: b(19),
  release: b(21.25),
  metrics: [b(30.25), b(30.75), b(31.25), b(31.75)],
};

export const DESKTOP: Profile = {
  zoom: { logo: 1.1, title: 1.25, start: 1.16, offer: 1.16, compare: 1.14, why: 1.16, metrics: 1.2, outro: 1.35, logoEnd: 1.1 },
  L: 1,
  cursor: 1.2,
};
export const PHONE: Profile = {
  zoom: { logo: 1.8, title: 1.4, start: 1.3, offer: 1.3, compare: 1.28, why: 1.3, metrics: 1.3, outro: 1.6, logoEnd: 1.8 },
  L: 1.6,
  cursor: 1.7,
};

const C = {
  ground: "#0a0f0d", edge: "#060908", surfTop: "#151d19", surfBot: "#0c1210",
  text: "#f4f5f1", muted: "#8a948d", faint: "#5f6964",
  accent: "#34d07c", accentHi: "#4fe093", accentLo: "#27b56a", onAccent: "#04140b", amber: "#c08a52",
};

const SHAPE: Record<Id, [number, number, number]> = {
  logo: [220, 220, 56], title: [1240, 300, 48], start: [1320, 520, 44], offer: [1320, 520, 44],
  compare: [1300, 560, 44], why: [1320, 420, 44], metrics: [1300, 520, 44], outro: [980, 300, 48], logoEnd: [220, 220, 56],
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

const K0 = -580, K1 = 580, KY = 205;
type R = { x: number; y: number; w: number; h: number; r: number };

const cursorPts = () => [
  { t: 0, x: 190, y: 190 },
  { t: at("title") + 0.3, x: 560, y: 210 },
  { t: at("start") + 0.3, x: 600, y: 320 },
  { t: EV.chips[0] - 0.3, x: 520, y: 300 },
  { t: EV.grab - 0.7, x: K0, y: KY },
  { t: EV.dragStart, x: K1, y: KY, w: 4.6, z: 1 },
  { t: EV.release + 0.45, x: 620, y: 340 },
  { t: at("why") + 0.3, x: 600, y: 280 },
  { t: at("metrics") + 0.3, x: 600, y: 330 },
  { t: at("outro") + 0.3, x: 420, y: 200 },
  { t: at("logoEnd") + 0.2, x: 190, y: 190 },
];
const CK = (axis: "x" | "y") => cursorPts().map((q) => ({ t: q.t, v: q[axis], w: q.w ?? 11, z: q.z ?? 1 }));
const CXK = CK("x");
const CYK = CK("y");
const held = (t: number) => clamp01((t - EV.grab) / 0.08) * (1 - clamp01((t - EV.release) / 0.1));
const knobX = (t: number) => {
  if (t < EV.grab) return K0;
  if (t < EV.release) return Math.min(K1, Math.max(K0, track(t, CXK)));
  const r = Math.min(K1, Math.max(K0, track(EV.release, CXK)));
  return r + (K1 - r) * spring(t - EV.release, 26, 0.9);
};

export const draw = (ctx: CanvasRenderingContext2D, W: number, H: number, t: number, p: Profile, A: Assets) => {
  const S = W / 1920;
  const { sans, mono } = A;
  const L = p.L;
  const Lb = 1 + (L - 1) * 0.5;

  const cx = track(t, CXK), cy = track(t, CYK);
  const press = held(t);

  const zoom = track(t, keysOf((id) => p.zoom[id], 7.5, 1));
  const k = S * zoom;
  const left = track(t, keysOf((id) => -SHAPE[id][0] / 2, 19, 0.8));
  const right = track(t, keysOf((id) => SHAPE[id][0] / 2, 23, 0.8));
  const top = track(t, keysOf((id) => -SHAPE[id][1] / 2, 21, 0.8));
  const bottom = track(t, keysOf((id) => SHAPE[id][1] / 2, 18, 0.8));
  const radius = track(t, keysOf((id) => SHAPE[id][2], 21, 0.8));
  const mx = (left + right) / 2, my = (top + bottom) / 2;
  const sw = right - left, sh = bottom - top;

  // Offer headline geometry, measured so the accent can underline the course.
  const OX = -590, OS = 56;
  const preW = measure(ctx, "with a four-month ", OS, 500, sans, -1.4);
  const crsW = measure(ctx, "advanced course", OS, 500, sans, -1.4);

  const ak: { t: number; a: R }[] = [
    { t: 0, a: { x: 0, y: 0, w: 0, h: 0, r: 0 } },
    { t: at("title"), a: { x: -372 + 6, y: -88, w: 10, h: 10, r: 5 } },
    { t: at("start"), a: { x: -590 + 6, y: -203, w: 10, h: 10, r: 5 } },
    { t: at("offer"), a: { x: OX + preW + 4, y: -72, w: 8, h: 4, r: 2 } },
    { t: EV.underline, a: { x: OX + preW + crsW / 2, y: -72, w: crsW, h: 4, r: 2 } },
    { t: at("compare"), a: { x: K1, y: KY, w: 60, h: 60, r: 30 } },
    { t: at("why"), a: { x: -590 + 6, y: -150, w: 10, h: 10, r: 5 } },
    { t: at("metrics"), a: { x: 325, y: 246, w: 64, h: 5, r: 2.5 } },
    { t: at("outro"), a: { x: -375, y: 0, w: 150, h: 150, r: 38 } },
    { t: at("logoEnd"), a: { x: 0, y: 0, w: 0, h: 0, r: 0 } },
  ];
  const tr = (f: (a: R) => number, w: number) => track(t, ak.map((q) => ({ t: q.t, v: f(q.a), w, z: 0.82 })));
  let aL = tr((a) => a.x - a.w / 2, 18), aR = tr((a) => a.x + a.w / 2, 26);
  const aT = tr((a) => a.y - a.h / 2, 20), aB = tr((a) => a.y + a.h / 2, 20);
  const ar = tr((a) => a.r, 20);
  if (t >= at("compare") && t < at("why")) {
    // On the compare card the accent is the drag knob.
    const dx = (knobX(t) - K1) * spring(t - at("compare"), 20, 0.82);
    aL += dx; aR += dx;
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
  const g1 = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(380 * S, Math.max(sw, sh) * k * 0.75) * br);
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
  const eyebrow = (id: Id, s: string, x: number, y: number, dot: boolean) => {
    const v = vis(t, id, 0);
    const fs = 19 * L;
    T(s, x + (dot ? 22 : 0), y + fs * 0.36 + v.dy, { size: fs, family: mono, color: C.muted, ls: fs * 0.16, alpha: v.a, blur: v.blur });
  };
  const lines = (id: Id, x0: number, ys: number[], parts: [string, string][][], size: number, delay = 0.05) => {
    const v = vis(t, id, delay);
    parts.forEach((ln, i) => {
      let x = x0;
      ln.forEach(([s, col]) => {
        T(s, x, ys[i] + v.dy, { size, weight: 500, family: sans, color: col, ls: -size * 0.025, alpha: v.a, blur: v.blur });
        x += measure(ctx, s, size, 500, sans, -size * 0.025);
      });
    });
  };
  const body = (id: Id, x0: number, y: number, rows: string[], size: number, color: string, delay = 0.15) => {
    const v = vis(t, id, delay);
    rows.forEach((s, i) => T(s, x0, y + i * size * 1.45 + v.dy, { size, family: sans, color, alpha: v.a, blur: v.blur }));
  };

  // Logo tile: fills the shape in the logo states, sits left on the title.
  {
    const keys = (f: (id: Id) => number) => keysOf(f, 20, 0.82);
    const lx = track(t, keys((id) => (id === "title" || id === "start" ? -500 : 0)));
    const ls = track(t, keys((id) => (id === "logo" || id === "logoEnd" ? 220 : id === "title" ? 160 : 0)));
    const la = t < at("start") || t >= at("logoEnd") ? 1 : 1 - easeOutCubic((t - at("start")) / 0.25);
    if (ls > 2 && la > 0.003) {
      ctx.save();
      ctx.globalAlpha = la;
      rr(ctx, mx + lx - ls / 2, my - ls / 2, ls, ls, ls * 0.25);
      ctx.clip();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(mx + lx - ls / 2, my - ls / 2, ls, ls);
      ctx.drawImage(A.logo, mx + lx - ls / 2, my - ls / 2, ls, ls);
      ctx.restore();
    }
  }

  // Title
  {
    const v = vis(t, "title", 0.05), v2 = vis(t, "title", 0.15);
    eyebrow("title", "MUSIC ACADEMY · WEBINAR FUNNEL", -372, -88, true);
    T("Basslila", -372, 38 + v.dy, { size: 112, weight: 500, family: sans, color: C.text, ls: -3, alpha: v.a, blur: v.blur });
    T("Meta Ads case study · their first paid webinar", -372, 92 + (L - 1) * 14 + v2.dy, { size: 26 * L, family: sans, color: C.muted, alpha: v2.a, blur: v2.blur });
  }

  // Starting point
  {
    eyebrow("start", "THE STARTING POINT", -590, -203, true);
    lines("start", -590, [-118, -46], [[["A real, engaged audience.", C.text]], [["No funnel.", C.amber]]], 64);
    body("start", -590, 12, ["Built over years through genuinely helpful content."], 30 * Lb, C.text);
    const items = ["About 1.4 lakh subscribers on YouTube", "Never run a paid webinar before", "No existing funnel and no past data to build from"];
    const ex = easeInCubic((t - (nextAt("start") - 0.2)) / 0.16);
    items.forEach((s, i) => {
      const e = easeOutCubic((t - EV.bullets[i]) / 0.45);
      const a = e * (1 - ex), bl = (1 - e) * 6 + ex * 8;
      const y = 92 + i * 50 * Lb + (1 - e) * 14;
      T("—", -590, y, { size: 28 * Lb, family: sans, color: C.faint, alpha: a, blur: bl });
      T(s, -590 + 42 * Lb, y, { size: 28 * Lb, family: sans, color: C.muted, alpha: a, blur: bl, ls: -0.3 });
    });
  }

  // Offer
  {
    eyebrow("offer", "THE OFFER", OX, -236, false);
    lines("offer", OX, [-150, -84, -18], [
      [["A ₹499 webinar for serious learners,", C.text]],
      [["with a four-month ", C.text], ["advanced course", C.accent]],
      [["behind it.", C.text]],
    ], OS);
    const ss = 24 * Lb;
    body("offer", OX, 40, ["The webinar was the front door.", "Basslila’s team closed the course sales."], ss, C.muted);
    const fs = 18 * L;
    const ex = easeInCubic((t - (nextAt("offer") - 0.2)) / 0.16);
    let x = OX;
    const y = 40 + ss * 1.45 + 34;
    ["₹499 webinar", "4.5 hours", "4-month advanced course behind it"].forEach((c, i) => {
      const e = easeOutCubic((t - EV.chips[i]) / 0.4), a = e * (1 - ex);
      const cw = measure(ctx, c, fs, 400, mono, fs * 0.04) + 36, ch = fs + 26;
      if (a > 0.003) {
        ctx.save();
        ctx.globalAlpha = a;
        rr(ctx, mx + x, my + y + (1 - e) * 12, cw, ch, ch / 2);
        ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.restore();
        T(c, x + 18, y + ch / 2 + fs * 0.36 + (1 - e) * 12, { size: fs, family: mono, color: C.text, ls: fs * 0.04, alpha: a, blur: (1 - e) * 6 + ex * 8 });
      }
      x += cw + 14;
    });
  }

  // Compare: drag from what Meta reports to what actually came back.
  {
    const v = vis(t, "compare", 0.02);
    if (v.a > 0.003) {
      const hx = mx + knobX(t);
      const layer = (paper: boolean) => {
        const col = paper ? C.amber : C.accent;
        const cs = 17 * L, label = paper ? "META-ATTRIBUTED" : "ALL SOURCES · ESTIMATE";
        const lw = measure(ctx, label, cs, 400, mono, cs * 0.14);
        const cw = lw + 52, chh = cs + 22, cxl = mx - 650 + 48, cyl = my - 280 + 54 - chh / 2;
        ctx.save();
        ctx.globalAlpha = v.a;
        rr(ctx, cxl, cyl + v.dy, cw, chh, chh / 2);
        ctx.fillStyle = paper ? "rgba(192,138,82,0.08)" : "rgba(52,208,124,0.08)"; ctx.fill();
        ctx.strokeStyle = paper ? "rgba(192,138,82,0.35)" : "rgba(52,208,124,0.35)"; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(cxl + 18, cyl + chh / 2 + v.dy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        text(ctx, label, cxl + 30, cyl + chh / 2 + cs * 0.36 + v.dy, { size: cs, family: mono, color: paper ? C.amber : C.text, ls: cs * 0.14, alpha: v.a, blur: v.blur });
        const v2 = vis(t, "compare", 0.1);
        T(paper ? "Meta ROAS for this campaign" : "Estimated revenue, all sources", 0, -96 + v2.dy, { size: 28 * L, family: sans, color: C.muted, align: "center", alpha: v2.a, blur: v2.blur });
        T(paper ? "1.15x" : "₹1,59,880+", 0, 56 + v2.dy, { size: 150, weight: 500, family: sans, color: col, align: "center", ls: -5, alpha: v2.a, blur: v2.blur });
        T(paper ? "₹49,900 attributed on ₹43,210 spent" : "Webinar + client-reported course sales", 0, 120 + (L - 1) * 10 + v2.dy, { size: 26 * Lb, family: paper ? sans : mono, color: paper ? C.text : C.accent, align: "center", alpha: v2.a, blur: v2.blur });
      };
      ctx.save(); ctx.beginPath(); ctx.rect(hx, my - 300, 4000, 600); ctx.clip(); layer(true); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(hx - 4000, my - 300, 4000, 600); ctx.clip(); layer(false); ctx.restore();
      ctx.save();
      ctx.globalAlpha = v.a;
      const lg = ctx.createLinearGradient(0, my - 280, 0, my + 280);
      lg.addColorStop(0, "rgba(255,255,255,0)"); lg.addColorStop(0.2, "rgba(255,255,255,0.28)");
      lg.addColorStop(0.85, "rgba(255,255,255,0.28)"); lg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = lg; ctx.fillRect(hx - 1, my - 280, 2, 560);
      ctx.restore();
    }
  }

  // Why the dashboard misses it
  {
    eyebrow("why", "ACROSS ALL SOURCES", -590, -150, true);
    lines("why", -590, [-74, -8], [[["120+ people paid for the webinar,", C.text]], [["and two joined the ", C.text], ["advanced course.", C.accent]]], 52);
    body("why", -590, 66, ["Course sales were reported by the client and closed by", "their team, so I don’t count them as an ad result."], 26 * Lb, C.muted);
  }

  // Metrics
  {
    const v = vis(t, "metrics", 0);
    eyebrow("metrics", "META-ATTRIBUTED TOTALS", -580, -190, false);
    ctx.save();
    ctx.globalAlpha = v.a;
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(mx - 0.6, my - 130, 1.2, 360);
    ctx.fillRect(mx - 600, my + 62, 1200, 1.2);
    ctx.restore();
    const cells = [
      { x: -325, y: -40, v: "104", l: "Meta-attributed purchases", c: C.text },
      { x: 325, y: -40, v: "₹415", l: "Cost per Meta purchase", c: C.text },
      { x: -325, y: 160, v: "₹43,210", l: "Meta ad spend (campaign)", c: C.text },
      { x: 325, y: 160, v: "1.15x", l: "Meta ROAS (₹49,900 attributed)", c: C.accent },
    ];
    const ex = easeInCubic((t - (nextAt("metrics") - 0.2)) / 0.16);
    cells.forEach((c, i) => {
      const e = easeOutCubic((t - EV.metrics[i]) / 0.5), a = e * (1 - ex);
      if (a <= 0.003) return;
      T(c.v, c.x, c.y + (1 - e) * 30, { size: 84, weight: 500, family: sans, color: c.c, align: "center", ls: -2.4, alpha: a, blur: (1 - e) * 8 + ex * 8 });
      T(c.l, c.x, c.y + 50 + (L - 1) * 16, { size: 24 * L, family: sans, color: C.muted, align: "center", alpha: a, blur: (1 - e) * 6 + ex * 8 });
    });
  }

  // Outro
  {
    const v = vis(t, "outro", 0.05), v2 = vis(t, "outro", 0.2);
    T("Gautam Khetwani", -256, -6 + v.dy, { size: 76, weight: 500, family: sans, color: C.text, ls: -1.8, alpha: v.a, blur: v.blur });
    const fs = 20 * L, lab = "FULL CASE STUDY BELOW";
    T(lab, -254, 52 + (L - 1) * 10 + v2.dy, { size: fs, family: mono, color: C.accent, ls: fs * 0.14, alpha: v2.a, blur: v2.blur });
    const lw = measure(ctx, lab, fs, 400, mono, fs * 0.14);
    const bob = Math.sin((t - at("outro")) * Math.PI * 2) * 4;
    ctx.save();
    ctx.globalAlpha = v2.a;
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const chx = mx - 256 + lw + 22, chy = my + 44 + (L - 1) * 10 + bob + v2.dy;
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
    // Knob chevrons while it is the drag handle.
    const kv = vis(t, "compare", 0.1);
    if (kv.a > 0.003 && ah > 40 && ah < 80) {
      ctx.save();
      ctx.globalAlpha = kv.a;
      ctx.strokeStyle = C.onAccent; ctx.lineWidth = 3.2; ctx.lineCap = "round"; ctx.lineJoin = "round";
      const kx = mx + ax, ky = my + ay;
      ctx.beginPath();
      ctx.moveTo(kx - 5, ky - 8); ctx.lineTo(kx - 12, ky); ctx.lineTo(kx - 5, ky + 8);
      ctx.moveTo(kx + 5, ky - 8); ctx.lineTo(kx + 12, ky); ctx.lineTo(kx + 5, ky + 8);
      ctx.stroke();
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
