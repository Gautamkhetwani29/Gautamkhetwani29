// Beat map for the hero loop. One shape morphs through every state below;
// retiming the film is an edit to this file only.
//
// 120 BPM, 32 beats, 16 s. Something lands on every beat.

export const BPM = 120;
export const BEAT = 60 / BPM;
export const b = (n: number) => n * BEAT;
export const LOOP_BEATS = 32;
export const LOOP_SECONDS = b(LOOP_BEATS);
export const FPS = 60;
export const LOOP_FRAMES = Math.round(LOOP_SECONDS * FPS);

export type StateId =
  | "logo"
  | "name"
  | "field"
  | "grid"
  | "loader"
  | "stats"
  | "compare"
  | "tagline"
  | "button"
  | "logoEnd";

export const STATES: { id: StateId; at: number }[] = [
  { id: "logo", at: b(0) },
  { id: "name", at: b(1) },
  { id: "field", at: b(3.5) },
  { id: "grid", at: b(7) },
  { id: "loader", at: b(11) },
  { id: "stats", at: b(12.5) },
  { id: "compare", at: b(17.5) },
  { id: "tagline", at: b(23) },
  { id: "button", at: b(26.75) },
  { id: "logoEnd", at: b(28.75) },
];

export const EV = {
  fieldClick: b(4),
  typeStart: b(4.5),
  typeEnd: b(6.25),
  enterPress: b(6.75),
  tilesStart: b(7.25),
  hover: b(9.5),
  hoverEnd: b(10.5),
  statsRoll: [b(13), b(13.5), b(14), b(14.5)],
  grab: b(18.5),
  dragStart: b(18.75),
  release: b(21),
  words: b(23.3),
  d2cWipe: b(25),
  buttonClick: b(27.75),
};

export const QUERY = "D2C & ecommerce brands";

// ---------------------------------------------------------------------------
// Profiles. Same beats, same states; the phone band is a 16:9 strip about
// 390px wide, so it zooms tighter and sets the small labels larger.

export type Profile = {
  name: "desktop" | "phone";
  zoom: Record<StateId, number>;
  label: number; // multiplier for small labels
  statsCols: 2 | 4;
  cursor: number;
};

export const DESKTOP: Profile = {
  name: "desktop",
  // The desktop band is object-fit: cover, so states stay inside the
  // 1420 x 780 box every crop leaves (see hero/layout.ts).
  zoom: {
    logo: 1.0,
    name: 1.2,
    field: 1.3,
    grid: 1.08,
    loader: 1.5,
    stats: 1.04,
    compare: 1.08,
    tagline: 1.15,
    button: 1.4,
    logoEnd: 1.0,
  },
  label: 1,
  statsCols: 4,
  cursor: 1.2,
};

export const PHONE: Profile = {
  name: "phone",
  zoom: {
    logo: 1.8,
    name: 1.62,
    field: 1.78,
    grid: 1.38,
    loader: 2.1,
    stats: 1.55,
    compare: 1.3,
    tagline: 1.42,
    button: 2.2,
    logoEnd: 1.8,
  },
  label: 1.6,
  statsCols: 2,
  cursor: 1.7,
};

// ---------------------------------------------------------------------------
// Geometry, in world units (px at zoom 1 on the 1920 frame), origin at the
// shape's centre.

export type Rect = { x: number; y: number; w: number; h: number; r: number };

export const KNOB_Y = 205;

export const statsGeom = (p: Profile) => {
  if (p.statsCols === 4) {
    const w = 1320;
    const h = 300;
    const cw = w / 4;
    return {
      w,
      h,
      cells: [0, 1, 2, 3].map((i) => ({ x: -w / 2 + cw * (i + 0.5), y: 0 })),
      cellW: cw,
    };
  }
  const w = 1000;
  const h = 560;
  return {
    w,
    h,
    cells: [
      { x: -250, y: -140 },
      { x: 250, y: -140 },
      { x: -250, y: 140 },
      { x: 250, y: 140 },
    ],
    cellW: 500,
  };
};

export const shapeFor = (id: StateId, p: Profile): Rect => {
  switch (id) {
    case "logo":
    case "logoEnd":
      return { x: 0, y: 0, w: 200, h: 200, r: 54 };
    case "name":
      return { x: 0, y: 0, w: 1000, h: 200, r: 48 };
    case "field":
      return { x: 0, y: 0, w: 940, h: 120, r: 60 };
    case "grid":
      return { x: 0, y: 0, w: 1240, h: 620, r: 40 };
    case "loader":
      return { x: 0, y: 0, w: 740, h: 120, r: 60 };
    case "stats": {
      const g = statsGeom(p);
      return { x: 0, y: 0, w: g.w, h: g.h, r: 40 };
    }
    case "compare":
      return { x: 0, y: 0, w: 1240, h: 580, r: 40 };
    case "tagline":
      return { x: 0, y: 0, w: 1200, h: 150, r: 75 };
    case "button":
      return { x: 0, y: 0, w: 640, h: 120, r: 60 };
  }
};

// The one green element, in shape-local coordinates. It travels between
// states instead of the shape ever flooding to green.
export const accentFor = (id: StateId, p: Profile): Rect => {
  switch (id) {
    case "logo":
    case "logoEnd":
      return { x: 0, y: 0, w: 200, h: 200, r: 54 };
    case "name":
      return { x: -500 + 36 + 64, y: 0, w: 128, h: 128, r: 32 };
    case "field":
      return { x: -470 + 52, y: 0, w: 14, h: 14, r: 7 };
    case "grid":
      return { x: -620 + 48, y: -310 + 52, w: 12, h: 12, r: 6 };
    case "loader":
      return { x: -370 + 62, y: 0, w: 12, h: 12, r: 6 };
    case "stats": {
      const g = statsGeom(p);
      const c = g.cells[3];
      return { x: c.x, y: c.y + (p.statsCols === 4 ? 104 : 100), w: 56, h: 5, r: 2.5 };
    }
    case "compare":
      return { x: -620 + 70, y: KNOB_Y, w: 60, h: 60, r: 30 };
    case "tagline":
      // Placeholder; draw() measures "D2C" and parks a short dash at its
      // left edge, which then grows under the word with the colour wipe.
      return { x: 0, y: 48, w: 8, h: 4, r: 2 };
    case "button":
      return { x: 0, y: 0, w: 640, h: 120, r: 60 };
  }
};

export const KNOB_START = -620 + 70;
export const KNOB_END = 620 - 70;
