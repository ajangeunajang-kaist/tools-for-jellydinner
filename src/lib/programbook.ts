import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, cmyk, rgb, clip, endPath, popGraphicsState, pushGraphicsState, rectangle, type PDFPage } from "pdf-lib";
import geometry from "../../public/programbook/geometry.json";
import { fetchBytes } from "./image";
import { BLEED_MM, REF_W, canvasForTrim, type PosterData } from "./poster";
import { buildPosterPdf } from "./posterPdf";
import { CREDITS_FONT, DEFAULT_CREDITS, RULE_WIDTH, type CreditsLayout, type CreditsText } from "./credits";

/* 국립현대무용단 〈젤리디너〉 프로그램북 — 160×240mm, 20쪽.
 * Pages 2–20 come from the InDesign PDF (public/programbook/base-*.pdf, built by scripts/programbook-assets.py).
 * Only the cover (page 1), the credits on page 19 and the Coming Next poster on page 20 can be changed. */

export const STORE_KEY = "kncdc-programbook-v1";
export const TRIM_MM = { w: 160, h: 240 };
export const PAGE_COUNT = 20;
const MM = 72 / 25.4;

/** One page in design px (same scale as the poster: REF_W wide). */
export const PAGE_W = REF_W;
export const PAGE_H = (REF_W * TRIM_MM.h) / TRIM_MM.w;
export const COVER_CANVAS = canvasForTrim(TRIM_MM);

/** Coming Next slot on page 20, design px from the page's trim top-left. */
const [tx, ty, tw, th] = geometry.trim;
const [sx, sy, sw, sh] = geometry.nextSlot;
export const NEXT_SLOT = {
  x: ((sx - tx) / tw) * PAGE_W,
  y: ((ty + th - (sy + sh)) / th) * PAGE_H,
  w: (sw / tw) * PAGE_W,
  h: (sh / th) * PAGE_H,
};
export const DEFAULT_NEXT = "/programbook/coming-next.jpg";
/** SVG viewBox that maps PDF points (y from the media top) onto one page's trim area. */
export const PAGE_VIEWBOX = `${tx} ${geometry.media[1] - ty - th} ${tw} ${th}`;

export type ProgramBookData = {
  version: 1;
  /** null → the poster from the poster editor */
  cover: { src: string | null };
  /** null → the default Coming Next poster */
  next: { src: string | null };
  /** page 19, left and right column (see lib/credits.ts for the format) */
  credits: CreditsText;
};
export const CREDITS_PAGE = 19;
export const DEFAULT_PROGRAMBOOK: ProgramBookData = { version: 1, cover: { src: null }, next: { src: null }, credits: DEFAULT_CREDITS };

export function normalizeProgramBook(d: unknown): ProgramBookData {
  const x = d as Partial<ProgramBookData> | null;
  if (!x || x.version !== 1) return DEFAULT_PROGRAMBOOK;
  const credits: CreditsText =
    Array.isArray(x.credits) && x.credits.length === 2 && x.credits.every((c) => typeof c === "string") ? [x.credits[0], x.credits[1]] : DEFAULT_CREDITS;
  return { version: 1, cover: { src: x.cover?.src ?? null }, next: { src: x.next?.src ?? null }, credits };
}

export const pageSrc = (n: number) => `/programbook/p${String(n).padStart(2, "0")}.jpg`;

/** Facing pages: the cover alone on the right, then 2–3 … 18–19, and 20 alone on the left. */
export function spreads(): [number | null, number | null][] {
  const out: [number | null, number | null][] = [[null, 1]];
  for (let n = 2; n < PAGE_COUNT; n += 2) out.push([n, n + 1 <= PAGE_COUNT ? n + 1 : null]);
  if (PAGE_COUNT % 2 === 0) out.push([PAGE_COUNT, null]);
  return out;
}

/* ---------------- PDF ---------------- */

export type PdfMode = "web" | "print";

async function embedRaster(doc: PDFDocument, src: string) {
  const bytes = await fetchBytes(src);
  return bytes[0] === 0x89 && bytes[1] === 0x50 ? doc.embedPng(bytes) : doc.embedJpg(bytes);
}

/** Cover-fit an image of size iw×ih into a box; returns the drawn rect (may overflow the box). */
function coverFit(iw: number, ih: number, box: { x: number; y: number; w: number; h: number }) {
  const s = Math.max(box.w / iw, box.h / ih);
  const w = iw * s;
  const h = ih * s;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

/** Page boxes around a trim rect at (x, y) in PDF user space: print adds the bleed, web shows the trim only. */
function setBoxes(page: PDFPage, x: number, y: number, mode: PdfMode) {
  const W = TRIM_MM.w * MM;
  const H = TRIM_MM.h * MM;
  const b = mode === "print" ? BLEED_MM * MM : 0;
  page.setMediaBox(x - b, y - b, W + b * 2, H + b * 2);
  page.setCropBox(x - b, y - b, W + b * 2, H + b * 2);
  page.setBleedBox(x - b, y - b, W + b * 2, H + b * 2);
  page.setTrimBox(x, y, W, H);
}

/** Draw a raster that may hang into a clipped area (pdf-lib has no clip op on drawImage, so we clip by hand). */
function drawClipped(page: PDFPage, img: Awaited<ReturnType<typeof embedRaster>>, rect: { x: number; y: number; w: number; h: number }, clipRect: { x: number; y: number; w: number; h: number }) {
  page.pushOperators(pushGraphicsState(), rectangle(clipRect.x, clipRect.y, clipRect.w, clipRect.h), clip(), endPath());
  page.drawImage(img, { x: rect.x, y: rect.y, width: rect.w, height: rect.h });
  page.pushOperators(popGraphicsState());
}


export async function buildProgramBookPdf(opts: {
  mode: PdfMode;
  data: ProgramBookData;
  poster: PosterData;
  /** the rendered cover poster (needed when the cover is the live poster) */
  coverNode: HTMLElement | null;
  /** page 19 credits, laid out in the browser (layoutCredits) so the PDF breaks lines like the preview */
  credits: CreditsLayout;
  onProgress?: (msg: string) => void;
}) {
  const { mode, data, poster, coverNode, credits, onProgress } = opts;
  const doc = await PDFDocument.create();
  doc.setTitle("국립현대무용단 어린이 무용 〈젤리디너〉 프로그램북");
  doc.setCreator("Design Tools for Jelly Dinner");
  doc.setProducer("Design Tools for Jelly Dinner (pdf-lib)");

  const B = BLEED_MM * MM;
  const W = TRIM_MM.w * MM;
  const H = TRIM_MM.h * MM;

  /* 1. cover */
  onProgress?.("표지를 만드는 중…");
  if (data.cover.src) {
    const page = doc.addPage([W + B * 2, H + B * 2]);
    const img = await embedRaster(doc, data.cover.src);
    const full = { x: 0, y: 0, w: W + B * 2, h: H + B * 2 };
    drawClipped(page, img, coverFit(img.width, img.height, full), full);
    setBoxes(page, B, B, mode);
  } else {
    if (!coverNode) throw new Error("표지 포스터를 찾을 수 없어요.");
    const bytes = await buildPosterPdf(poster, TRIM_MM, coverNode, COVER_CANVAS, { bg: "web" });
    const src = await PDFDocument.load(bytes);
    const [page] = await doc.copyPages(src, [0]);
    doc.addPage(page);
    setBoxes(page, B, B, mode);
  }

  /* 2. pages 2–20 */
  onProgress?.("본문 페이지를 불러오는 중…");
  const base = await PDFDocument.load(await fetchBytes(`/programbook/base-${mode}.pdf`));
  const pages = await doc.copyPages(base, base.getPageIndices());
  for (const p of pages) {
    doc.addPage(p);
    setBoxes(p, tx, ty, mode);
  }

  /* 3. credits on page 19 — live text */
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await fetchBytes(CREDITS_FONT.file), { subset: false });
  const creditsPage = pages[CREDITS_PAGE - 2];
  const mediaH = geometry.media[1];
  const ink = cmyk(0, 0, 0, 1);
  for (const t of credits.texts) creditsPage.drawText(t.text, { x: t.x, y: mediaH - t.y, size: CREDITS_FONT.size, font, color: ink });
  for (const r of credits.rules) creditsPage.drawLine({ start: { x: r.x1, y: mediaH - r.y }, end: { x: r.x2, y: mediaH - r.y }, thickness: RULE_WIDTH, color: ink });

  /* 4. Coming Next poster on the last page */
  const last = pages[pages.length - 1];
  const nextImg = await embedRaster(doc, data.next.src ?? DEFAULT_NEXT);
  const slot = { x: sx, y: sy, w: sw, h: sh };
  drawClipped(last, nextImg, coverFit(nextImg.width, nextImg.height, slot), slot);

  onProgress?.("PDF로 저장하는 중…");
  if (mode === "web") return (await toSpreads(doc)).save();
  return doc.save();
}

/** Gutter (fold) line between facing pages — preview and web PDF. */
export const GUTTER = { color: "#9a9a9a", widthPt: 0.5 };

/** Web PDF: facing pages side by side (cover alone, 2–3 … 18–19, 20 alone) with a gutter line. */
async function toSpreads(singles: PDFDocument) {
  const W = TRIM_MM.w * MM;
  const H = TRIM_MM.h * MM;
  await singles.flush(); // pdf-lib writes embedded images only on save/flush — do it before re-embedding the pages
  const out = await PDFDocument.create();
  out.setTitle(singles.getTitle() ?? "");
  out.setCreator("Design Tools for Jelly Dinner");
  out.setProducer("Design Tools for Jelly Dinner (pdf-lib)");
  const src = singles.getPages();
  const embedded = await out.embedPages(
    src,
    src.map((p) => {
      const t = p.getTrimBox();
      return { left: t.x, bottom: t.y, right: t.x + t.width, top: t.y + t.height };
    }),
  );
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(GUTTER.color.slice(i, i + 2), 16) / 255);
  for (const [l, rt] of spreads()) {
    const both = l && rt;
    const page = out.addPage([both ? W * 2 : W, H]);
    if (l) page.drawPage(embedded[l - 1], { x: 0, y: 0, width: W, height: H });
    if (rt) page.drawPage(embedded[rt - 1], { x: both ? W : 0, y: 0, width: W, height: H });
    if (both) page.drawLine({ start: { x: W, y: 0 }, end: { x: W, y: H }, thickness: GUTTER.widthPt, color: rgb(r, g, b) });
  }
  return out;
}
