// Poster template (젤리디너). Layout units are "design px" on a 700 × 990 (A4 ratio) reference.
// Background illustrations are fixed (two options). Replace them with `npm run poster-bg` (see scripts/poster-bg.mjs),
// which also updates posterBg.json.
// Every other output size keeps the same layout: boxes stay anchored to their corner and are scaled by
// W/700 (or, for formats wider than A-series, √(W/700 · H/990)); the illustration covers the canvas. The lens (logo holder) is a separate overlay fixed
// to the top-right corner, in front of the illustration, and the logo sits inside it.

import BG from "./posterBg.json";

/** IndexedDB key of the poster editor (the flyer reads it to show the same poster). */
export const POSTER_STORE_KEY = "kncdc-poster-v1";

export const REF_W = 700;
export const REF_H = 990;

export type ImgRef = {
  src: string;
  w: number;
  h: number;
  /** our own SVG made only of <path fill d> — drawn as vectors in the print PDF */
  vector?: boolean;
};

export type BgId = "simple" | "full";
export type Anchor = "tl" | "tr" | "bl" | "br";
/** Logo centre, measured from the top-right (trim) corner, and logo width — design px. */
export type LogoPos = { right: number; top: number; width: number };

export type PosterBox = {
  id: string;
  text: string;
  fontSize: number;
  lineHeight: number;
  pad: [number, number, number, number]; // top right bottom left (inside the border)
  anchor: Anchor;
  dx: number; // distance from the anchored canvas edge (left or right) to the box
  dy: number; // distance from the anchored canvas edge (top or bottom) to the box
};

export type PosterData = {
  version: 1;
  bg: { id: BgId; zoom: number; panX: number; panY: number };
  logo: ImgRef | null;
  logoPos: LogoPos;
  boxes: PosterBox[];
};

export const BUILTIN_BG: Record<BgId, { label: string; src: string; print: string; w: number; h: number; printW: number }> = {
  simple: { label: "Simple", src: `/poster/bg-simple.jpg?v=${BG.simple.w}x${BG.simple.h}`, print: `/poster/print-simple.jpg?v=${BG.simple.printW}x${BG.simple.printH}`, ...BG.simple },
  full: { label: "Full", src: `/poster/bg-full.jpg?v=${BG.full.w}x${BG.full.h}`, print: `/poster/print-full.jpg?v=${BG.full.printW}x${BG.full.printH}`, ...BG.full },
};
export const BG_IDS: BgId[] = ["simple", "full"];

export const DEFAULT_LOGO: ImgRef = { src: "/poster/logo-kncdc.svg", w: 43.79, h: 53.74, vector: true };

// Lens overlay (우상단렌즈.svg, vector). Placed as in the PSD master: its left edge 599.2 design px from the
// trim's left, its inner circle centred ~94.4 px below the trim top. It runs past the top and right trim
// edges (into the bleed and beyond — clipped by the page).
const LENS_W = 121.5;
export const LENS: ImgRef & { right: number; top: number } = {
  src: "/poster/lens.svg",
  w: LENS_W,
  h: (LENS_W * 329.76) / 217.66,
  vector: true,
  right: 599.2 + LENS_W - REF_W, // how far it overhangs the trim's right edge
  top: 94.4 - (229.92 * LENS_W) / 217.66, // negative: overhangs the trim's top edge
};
export const DEFAULT_LOGO_POS: LogoPos = { right: 43.6, top: 92.5, width: 53.8 };

// CMYK used in the print PDF for the colours of our own vector artwork (Japan Color 2001 Coated).
export const VECTOR_CMYK: Record<string, [number, number, number, number]> = {
  "#858585": [0, 0, 0, 0.63],
  "#241714": [0, 0, 0, 1],
  "#231815": [0, 0, 0, 1],
  "#00a8bd": [0.76, 0.11, 0.26, 0],
  "#e5084a": [0.02, 1, 0.62, 0],
  "#f08a00": [0.01, 0.58, 1, 0],
  // lens
  "#80c16c": [0.55, 0.02, 0.73, 0],
  "#00967d": [0.82, 0.21, 0.62, 0],
  "#c4e1bd": [0.27, 0.02, 0.33, 0],
};

/** Fixed box look (not editable). Border ≈ the illustration's outline weight. Print: black = K100, white = 0%. */
export const BOX_STYLE = { border: 3, fill: "#FFFFFF", stroke: "#000000", text: "#000000" } as const;
/** Outline width per box: the two lower boxes are slightly lighter than the title box. */
export const boxBorder = (id: string) => (id === "title" ? BOX_STYLE.border : 2.5);

export const uid = () => Math.random().toString(36).slice(2, 10);

// Measured from the 1020px master (scaled by 700/1020).
export const DEFAULT_POSTER: PosterData = {
  version: 1,
  bg: { id: "simple", zoom: 1, panX: 0, panY: 0 },
  logo: DEFAULT_LOGO,
  logoPos: DEFAULT_LOGO_POS,
  boxes: [
    {
      id: "title",
      text: "국립현대무용단 KNCDC\n어린이 무용\n젤리디너 Jelly Dinner",
      fontSize: 20.9,
      lineHeight: 27.7,
      pad: [19.8, 40, 16.4, 20.1],
      anchor: "tl",
      dx: 35,
      dy: 35,
    },
    {
      id: "times",
      text: "화  3PM  금  3PM  7:30PM\n수  목  토  일  11AM  3PM",
      fontSize: 13.8,
      lineHeight: 19.6,
      pad: [23, 30, 12.5, 15.4],
      anchor: "br",
      dx: 80,
      dy: 35,
    },
    {
      id: "info",
      text: "안무 이재영\n2027.5.16(토)–24(일)\n예술의전당 자유소극장",
      fontSize: 13.8,
      lineHeight: 18.6,
      pad: [15.2, 24.1, 13.8, 12.8],
      anchor: "br",
      dx: 35,
      dy: 97.1,
    },
  ],
};

/* ---------- output formats ---------- */

export type PrintSize = "A1" | "A2";
export const PRINT_SIZES: Record<PrintSize, { w: number; h: number }> = {
  A1: { w: 594, h: 841 },
  A2: { w: 420, h: 594 },
};
export const BLEED_MM = 3;
export const PRINT_DPI = 300;

export type Format = { kind: "web"; w: number; h: number } | { kind: "print"; size: PrintSize };

/** Canvas geometry in design px: visible (trim) size plus bleed on each side. */
export function canvasFor(f: Format): { w: number; h: number; bleed: number } {
  if (f.kind === "web") {
    const W = Math.max(1, f.w);
    const H = Math.max(1, f.h);
    const kw = W / REF_W;
    const kh = H / REF_H;
    // Taller than A-series: fit the width. Wider: halfway (geometric mean) between fitting the height and
    // the width, so the boxes grow slightly with the extra width instead of staying height-sized.
    const k = kw <= kh ? kw : Math.sqrt(kw * kh);
    return { w: W / k, h: H / k, bleed: 0 };
  }
  return canvasForTrim(PRINT_SIZES[f.size]);
}

/** Print canvas for any trim size in mm (design width REF_W) with BLEED_MM on every side. */
export function canvasForTrim(trim: { w: number; h: number }) {
  const perMm = REF_W / trim.w;
  return { w: REF_W, h: trim.h * perMm, bleed: BLEED_MM * perMm };
}

/** Where the illustration lands on the full canvas (including bleed), in design px. */
export function bgRect(data: PosterData, cw: number, ch: number, img: { w: number; h: number }) {
  const s = Math.max(cw / img.w, ch / img.h) * data.bg.zoom;
  const w = img.w * s;
  const h = img.h * s;
  return { x: ((cw - w) * (1 + data.bg.panX)) / 2, y: (ch - h) * (BG_ALIGN_Y + data.bg.panY / 2), w, h };
}
/** Vertical placement of the illustration when it is cropped top/bottom: 0.5 = centred; a bit more pulls it up. */
export const BG_ALIGN_Y = 0.6;

export function bgImage(data: PosterData) {
  return BUILTIN_BG[data.bg.id === "full" ? "full" : "simple"];
}

/** Lens and logo rectangles on the full canvas (incl. bleed), design px. */
export function lensRect(canvas: { w: number; h: number; bleed: number }) {
  const right = canvas.bleed + canvas.w; // trim right edge
  return { x: right + LENS.right - LENS.w, y: canvas.bleed + LENS.top, w: LENS.w, h: LENS.h };
}
export function logoRect(data: PosterData, canvas: { w: number; h: number; bleed: number }) {
  if (!data.logo) return null;
  const p = data.logoPos;
  const w = p.width;
  const h = (w * data.logo.h) / data.logo.w;
  return { x: canvas.bleed + canvas.w - p.right - w / 2, y: canvas.bleed + p.top - h / 2, w, h };
}

/** Bring older saved projects (e.g. with an uploaded background) in line with the current model. */
/** Max number of lines per box (boxes not listed are unlimited). */
export const BOX_MAX_LINES: Record<string, number> = { title: 5 };
/** Max box width (incl. border), design px — the title box may take at most 40% of the poster's width. */
export const BOX_MAX_W: Record<string, number> = { title: REF_W * 0.4 };
export function limitLines(id: string, text: string) {
  const max = BOX_MAX_LINES[id];
  return max ? text.split("\n").slice(0, max).join("\n") : text;
}

export function normalizePoster(d: PosterData): PosterData {
  const id: BgId = d.bg?.id === "full" ? "full" : "simple";
  const { style: _legacyStyle, ...rest } = d as PosterData & { style?: unknown }; // box style is fixed now
  void _legacyStyle;
  return {
    ...rest,
    bg: { id, zoom: 1, panX: 0, panY: 0 }, // the illustration is fixed: no crop/zoom adjustments
    logoPos: DEFAULT_LOGO_POS, // fixed: centred in the lens
    // boxes are fixed (position, size, padding): only their text comes from the saved data
    boxes: DEFAULT_POSTER.boxes.map((def) => ({ ...def, text: limitLines(def.id, (d.boxes?.find((b) => b.id === def.id)?.text ?? def.text).replace(/\b2026(?=\.\d)/g, "2027")) })),
  };
}


/* ---------- text runs ---------- */

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/;

/** Split a line into Hangul / non-Hangul runs. Spaces stay with the run before them. */
export function splitRuns(line: string): { text: string; ko: boolean }[] {
  const runs: { text: string; ko: boolean }[] = [];
  for (const ch of line) {
    const last = runs[runs.length - 1];
    const ko = /\s/.test(ch) && last ? last.ko : HANGUL.test(ch);
    if (last && last.ko === ko) last.text += ch;
    else runs.push({ text: ch, ko });
  }
  return runs;
}
