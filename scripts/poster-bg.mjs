#!/usr/bin/env node
// Replace one of the two poster background illustrations.
//
//   npm run poster-bg -- simple /path/to/illustration.tif
//   npm run poster-bg -- full   /path/to/illustration.tif
//
// Input: TIFF / JPG / PNG / WebP (save PSDs from Photoshop first — a CMYK TIFF is best).
// Any aspect ratio works, but the poster is A-series (≈ 1 : 1.414), so a similar ratio crops the least.
// CMYK input keeps its CMYK numbers untouched in the print file (and its profile is used for the web
// file); RGB input is converted to CMYK with Japan Color 2001 Coated.
// Writes:
//   public/poster/bg-<id>.jpg     web/preview version (sRGB, ≤ 4000px wide)
//   public/poster/print-<id>.jpg  print version, CMYK, sized to cover
//                                 A1 + 3mm bleed (600 × 847mm) at 300dpi — so A1 and A2 PDFs are ≥ 300dpi
//   src/lib/posterBg.json         pixel sizes the app uses for layout
// Set CMYK_PROFILE=/path/to/profile.icc to use another CMYK profile.

import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [id, input] = process.argv.slice(2);
const IDS = ["simple", "full"];
const PROFILE = process.env.CMYK_PROFILE || "/Library/Application Support/Adobe/Color/Profiles/Recommended/JapanColor2001Coated.icc";
const PRINT_MIN = { w: Math.ceil((600 / 25.4) * 300), h: Math.ceil((847 / 25.4) * 300) }; // 7087 × 10004

function fail(msg) {
  console.error(`\n✗ ${msg}\n\n사용법: npm run poster-bg -- <simple|full> <이미지 파일>\n`);
  process.exit(1);
}
if (!IDS.includes(id)) fail(`첫 번째 값은 simple 또는 full이어야 합니다. (받은 값: ${id ?? "없음"})`);
if (!input || !fs.existsSync(input)) fail(`이미지 파일을 찾을 수 없습니다: ${input ?? "(없음)"}`);
if (/\.psd$/i.test(input)) fail("PSD는 직접 읽을 수 없어요. Photoshop에서 TIFF(CMYK 유지)로 저장한 파일을 넣어 주세요.");

sharp.cache(false);
const meta = await sharp(input).metadata();
const isCmyk = meta.space === "cmyk";
if (!isCmyk && !fs.existsSync(PROFILE)) fail(`CMYK 프로파일이 없습니다: ${PROFILE}\nCMYK_PROFILE 환경변수로 .icc 파일 경로를 지정하세요.`);
const w = meta.autoOrient?.width ?? meta.width;
const h = meta.autoOrient?.height ?? meta.height;
if (!w || !h) fail("이미지 크기를 읽을 수 없습니다.");

const outDir = path.join(root, "public/poster");
const webW = Math.min(w, 4000);
const webH = Math.round((h * webW) / w);
const scale = Math.max(PRINT_MIN.w / w, PRINT_MIN.h / h);
const printW = Math.round(w * scale);
const printH = Math.round(h * scale);

console.log(`→ ${id}: 원본 ${w} × ${h}px ${isCmyk ? "CMYK (값 그대로 인쇄용에 사용)" : meta.space}`);

await sharp(input)
  .rotate()
  .resize(webW, webH, { kernel: "lanczos3" })
  .flatten({ background: "#ffffff" })
  .toColourspace("srgb")
  .jpeg({ quality: 90, mozjpeg: true })
  .toFile(path.join(outDir, `bg-${id}.jpg`));
console.log(`  웹용   public/poster/bg-${id}.jpg     ${webW} × ${webH}px`);

const print = sharp(input, { limitInputPixels: false }).rotate();
if (isCmyk) {
  // keep the designer's CMYK numbers: resample in CMYK, no colour conversion
  await print.pipelineColourspace("cmyk").resize(printW, printH, { kernel: "lanczos3" }).toColourspace("cmyk").keepIccProfile().jpeg({ quality: 88 }).toFile(path.join(outDir, `print-${id}.jpg`));
} else {
  await print.resize(printW, printH, { kernel: "lanczos3" }).flatten({ background: "#ffffff" }).withIccProfile(PROFILE).jpeg({ quality: 88 }).toFile(path.join(outDir, `print-${id}.jpg`));
}
const pm = await sharp(path.join(outDir, `print-${id}.jpg`)).metadata();
if (pm.space !== "cmyk") fail(`인쇄용 파일이 CMYK로 변환되지 않았습니다 (${pm.space}).`);
console.log(`  인쇄용 public/poster/print-${id}.jpg  ${printW} × ${printH}px CMYK${isCmyk ? " (원본 값 유지)" : ` (${path.basename(PROFILE)})`}`);

const jsonPath = path.join(root, "src/lib/posterBg.json");
const sizes = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
sizes[id] = { w: webW, h: webH, printW, printH };
fs.writeFileSync(jsonPath, JSON.stringify(sizes, null, 2) + "\n");
console.log(`  크기 정보 src/lib/posterBg.json 갱신\n✓ 완료`);
