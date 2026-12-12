import { PDFDocument, cmyk, type PDFImage, type PDFPage, type PDFFont } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { fetchBytes } from "./image";
import { BLEED_MM, BOX_STYLE, boxBorder, LENS, PRINT_SIZES, VECTOR_CMYK, bgImage, bgRect, lensRect, logoRect, type ImgRef, type PosterData, type PrintSize } from "./poster";

export type TrimMm = { w: number; h: number };

const MM = 72 / 25.4;

/** #RRGGBB → CMYK (0..1). Black/white and our own artwork colours map to clean print values. */
export function hexToCmyk(hex: string) {
  const h = hex.toLowerCase();
  const known = VECTOR_CMYK[h];
  if (known) return cmyk(...known);
  const r = parseInt(h.slice(1, 3), 16) / 255;
  const g = parseInt(h.slice(3, 5), 16) / 255;
  const b = parseInt(h.slice(5, 7), 16) / 255;
  if (Math.max(r, g, b) - Math.min(r, g, b) < 0.02) return cmyk(0, 0, 0, 1 - (r + g + b) / 3); // neutral → K only
  const k = 1 - Math.max(r, g, b);
  return cmyk((1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k);
}

async function embedRaster(doc: PDFDocument, src: string): Promise<PDFImage> {
  const bytes = await fetchBytes(src);
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  return isPng ? doc.embedPng(bytes) : doc.embedJpg(bytes);
}

/** Draw one of our own path-only SVGs as vectors. Falls back to raster for anything else. */
async function drawArt(doc: PDFDocument, page: PDFPage, img: ImgRef, x: number, yTop: number, w: number, h: number) {
  if (img.vector) {
    const svg = new DOMParser().parseFromString(await (await fetch(img.src)).text(), "image/svg+xml");
    const vb = (svg.documentElement.getAttribute("viewBox") || `0 0 ${img.w} ${img.h}`).split(/[\s,]+/).map(Number);
    const scale = w / vb[2];
    for (const p of Array.from(svg.querySelectorAll("path"))) {
      const d = p.getAttribute("d");
      if (!d) continue;
      const fill = p.getAttribute("fill") || "#000000";
      const stroke = p.getAttribute("stroke");
      page.drawSvgPath(d, {
        x: x - vb[0] * scale,
        y: yTop + vb[1] * scale,
        scale,
        color: fill === "none" ? undefined : hexToCmyk(fill),
        borderColor: stroke && stroke !== "none" ? hexToCmyk(stroke) : undefined,
        borderWidth: stroke && stroke !== "none" ? Number(p.getAttribute("stroke-width") || 1) * scale : 0,
      });
    }
    return;
  }
  const emb = await embedRaster(doc, img.src);
  page.drawImage(emb, { x, y: yTop - h, width: w, height: h });
}

type Fonts = { ko: PDFFont; lat: PDFFont; hasLatin: (cp: number) => boolean };
const NO_ALTERNATES = { calt: false, clig: false }; // must match the CSS on the poster boxes

async function loadFonts(doc: PDFDocument): Promise<Fonts> {
  const [koBytes, latBytes] = await Promise.all([fetchBytes("/fonts/Pretendard-Bold.ttf"), fetchBytes("/fonts/GoogleSans-Bold.ttf")]);
  // subset: false — pdf-lib's subsetter drops glyphs from these fonts
  const ko = await doc.embedFont(koBytes, { subset: false, features: NO_ALTERNATES });
  const lat = await doc.embedFont(latBytes, { subset: false, features: NO_ALTERNATES });
  const latFace = fontkit.create(latBytes);
  return { ko, lat, hasLatin: (cp) => latFace.hasGlyphForCodePoint(cp) };
}

function segmentByFont(str: string, ko: boolean, hasLatin: (cp: number) => boolean) {
  const out: { text: string; ko: boolean }[] = [];
  for (const ch of str) {
    const useKo = ko || !hasLatin(ch.codePointAt(0)!);
    const last = out[out.length - 1];
    if (last && last.ko === useKo) last.text += ch;
    else out.push({ text: ch, ko: useKo });
  }
  return out;
}

/**
 * Build the print PDF. Geometry comes from the rendered poster DOM (so the PDF matches the preview exactly);
 * text stays live vector text in Pretendard Bold, boxes are vector, the illustration is a 300dpi CMYK JPEG.
 */
export async function buildPosterPdf(
  data: PosterData,
  trim: TrimMm,
  node: HTMLElement,
  canvas: { w: number; h: number; bleed: number },
  opts: { bg?: "print" | "web" } = {},
) {
  const pageW = (trim.w + BLEED_MM * 2) * MM;
  const pageH = (trim.h + BLEED_MM * 2) * MM;
  const CW = canvas.w + canvas.bleed * 2;
  const CH = canvas.h + canvas.bleed * 2;
  const k = pageW / CW; // pt per design px
  const Y = (y: number) => pageH - y * k;

  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(data.boxes[0]?.text.split("\n").join(" ") || "Poster");
  doc.setCreator("Design Tools for Jelly Dinner");
  doc.setProducer("Design Tools for Jelly Dinner (pdf-lib)");

  const page = doc.addPage([pageW, pageH]);
  page.setBleedBox(0, 0, pageW, pageH);
  page.setTrimBox(BLEED_MM * MM, BLEED_MM * MM, trim.w * MM, trim.h * MM);

  /* 1. illustration */
  const builtin = bgImage(data);
  const bg = bgRect(data, CW, CH, builtin);
  const bgImg = await embedRaster(doc, opts.bg === "web" ? builtin.src : builtin.print);
  page.drawImage(bgImg, { x: bg.x * k, y: Y(bg.y + bg.h), width: bg.w * k, height: bg.h * k });

  /* 2. logo */
  /* 2a. lens overlay — vector */
  const lens = lensRect(canvas);
  await drawArt(doc, page, LENS, lens.x * k, Y(lens.y), lens.w * k, lens.h * k);

  const lr = logoRect(data, canvas);
  if (lr && data.logo) await drawArt(doc, page, data.logo, lr.x * k, Y(lr.y), lr.w * k, lr.h * k);

  /* 3. boxes — measured from the DOM */
  let fonts: Fonts | null = null;
  const root = node.getBoundingClientRect();
  const s = root.width / CW; // screen px per design px (preview is scaled)
  const rel = (r: DOMRect) => ({ x: (r.left - root.left) / s, y: (r.top - root.top) / s, w: r.width / s, h: r.height / s });
  const { fill, stroke, text } = BOX_STYLE;

  for (const b of data.boxes) {
    const el = node.querySelector<HTMLElement>(`[data-box="${b.id}"]`);
    if (!el) continue;
    const r = rel(el.getBoundingClientRect());
    const border = boxBorder(b.id);
    if (border > 0) page.drawRectangle({ x: r.x * k, y: Y(r.y + r.h), width: r.w * k, height: r.h * k, color: hexToCmyk(stroke) });
    page.drawRectangle({
      x: (r.x + border) * k,
      y: Y(r.y + r.h - border),
      width: Math.max(0, r.w - border * 2) * k,
      height: Math.max(0, r.h - border * 2) * k,
      color: hexToCmyk(fill),
    });

    for (const line of Array.from(el.querySelectorAll<HTMLElement>("[data-line]"))) {
      const runs = Array.from(line.querySelectorAll<HTMLElement>("[data-run]"));
      if (!runs.length) continue;
      const baseY = Y(rel(line.querySelector("[data-baseline]")!.getBoundingClientRect()).y);
      const size = b.fontSize * k;
      const fs = (fonts ??= await loadFonts(doc));
      for (const run of runs) {
        const str = run.textContent || "";
        if (!str.trim()) continue;
        let x = rel(run.getBoundingClientRect()).x * k;
        // Hangul runs → Pretendard. Other runs → Google Sans, except characters it lacks (e.g. ⓒ) → Pretendard.
        for (const seg of segmentByFont(str, run.dataset.run === "ko", fs.hasLatin)) {
          const font = seg.ko ? fs.ko : fs.lat;
          page.drawText(seg.text, { x, y: baseY, size, font, color: hexToCmyk(text) });
          x += font.widthOfTextAtSize(seg.text, size);
        }
      }
    }
  }

  return doc.save();
}

/** Effective resolution of the illustration on the printed sheet. */
export function effectiveDpi(data: PosterData, size: PrintSize, canvas: { w: number; h: number; bleed: number }) {
  const img = bgImage(data);
  const bg = bgRect(data, canvas.w + canvas.bleed * 2, canvas.h + canvas.bleed * 2, img);
  const mmPerDesign = PRINT_SIZES[size].w / canvas.w;
  return img.printW / ((bg.w * mmPerDesign) / 25.4);
}
