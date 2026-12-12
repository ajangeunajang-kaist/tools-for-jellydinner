"use client";

/* eslint-disable @next/next/no-img-element */
import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { get, set } from "idb-keyval";
import Poster from "./Poster";
import { download, loadImageFile } from "@/lib/image";
import { BLEED_MM, DEFAULT_POSTER, POSTER_STORE_KEY, normalizePoster, type PosterData } from "@/lib/poster";
import { CREDITS_COLOR, CREDITS_FONT, RULE_WIDTH, canvasMeasure, layoutCredits, type CreditsLayout } from "@/lib/credits";
import {
  COVER_CANVAS,
  CREDITS_PAGE,
  DEFAULT_NEXT,
  DEFAULT_PROGRAMBOOK,
  GUTTER,
  NEXT_SLOT,
  PAGE_COUNT,
  PAGE_H,
  PAGE_VIEWBOX,
  PAGE_W,
  STORE_KEY,
  TRIM_MM,
  buildProgramBookPdf,
  normalizeProgramBook,
  pageSrc,
  spreads,
  type PdfMode,
  type ProgramBookData,
} from "@/lib/programbook";
import { DownloadIcon, EditorHeader, Field, FileInput, Footer, Section, btnCls, inputCls, primaryBtnCls } from "./ui";

const ZOOM_MIN = 0.1;
const ZOOM_MAX = 1.5;
const SPREAD_GAP = 56; // design px between spreads
const GUTTER_PX = (GUTTER.widthPt / ((TRIM_MM.w * 72) / 25.4)) * PAGE_W; // gutter line width in design px

/** An image that fills its box like CSS object-fit: cover. */
const fill: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" };

const Cover = forwardRef<HTMLDivElement, { data: ProgramBookData; poster: PosterData }>(function Cover({ data, poster }, ref) {
  const b = COVER_CANVAS.bleed;
  // render the full bleed area and let the page clip it, so the preview crops exactly like the PDF
  return (
    <div style={{ position: "absolute", left: -b, top: -b, width: PAGE_W + b * 2, height: PAGE_H + b * 2 }}>
      {data.cover.src ? <img src={data.cover.src} alt="" style={fill} /> : <Poster ref={ref} data={poster} canvas={COVER_CANVAS} />}
    </div>
  );
});

const EMPTY_LAYOUT: CreditsLayout = { texts: [], rules: [], overflow: [] };

/** Page 19's credits, drawn in PDF points straight from the shared layout. */
function Credits({ layout }: { layout: CreditsLayout }) {
  return (
    <svg viewBox={PAGE_VIEWBOX} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} aria-hidden>
      {layout.rules.map((r, i) => (
        <line key={`r${i}`} x1={r.x1} x2={r.x2} y1={r.y} y2={r.y} stroke={CREDITS_COLOR} strokeWidth={RULE_WIDTH} />
      ))}
      <g fill={CREDITS_COLOR} fontFamily={CREDITS_FONT.family} fontWeight={CREDITS_FONT.weight} fontSize={CREDITS_FONT.size} style={{ fontKerning: "none", whiteSpace: "pre" }}>
        {layout.texts.map((t, i) => (
          <text key={i} x={t.x} y={t.y}>
            {t.text}
          </text>
        ))}
      </g>
    </svg>
  );
}

function Page({ n, data, poster, coverRef, credits }: { n: number; data: ProgramBookData; poster: PosterData; coverRef: React.Ref<HTMLDivElement>; credits: CreditsLayout }) {
  const field = n === 1 ? "cover" : n === PAGE_COUNT ? "next" : n === CREDITS_PAGE ? "credits-0" : undefined;
  return (
    <div data-field={field} style={{ position: "relative", width: PAGE_W, height: PAGE_H, overflow: "hidden", background: "#fff", cursor: field ? "pointer" : undefined }}>
      {n === 1 ? (
        <Cover ref={coverRef} data={data} poster={poster} />
      ) : (
        <img src={pageSrc(n)} alt="" style={fill} />
      )}
      {n === CREDITS_PAGE && <Credits layout={credits} />}
      {n === PAGE_COUNT && (
        <div style={{ position: "absolute", left: NEXT_SLOT.x, top: NEXT_SLOT.y, width: NEXT_SLOT.w, height: NEXT_SLOT.h, overflow: "hidden" }}>
          <img src={data.next.src ?? DEFAULT_NEXT} alt="" style={fill} />
        </div>
      )}
    </div>
  );
}

export default function ProgramBookEditor() {
  const [data, setData] = useState<ProgramBookData>(DEFAULT_PROGRAMBOOK);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<PdfMode | null>(null);
  const [status, setStatus] = useState("");
  const coverRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  /* credits: laid out once the font is in, so the preview and the PDF break lines the same way */
  const [fontReady, setFontReady] = useState(false);
  useEffect(() => {
    document.fonts
      .load(`${CREDITS_FONT.weight} 16px ${CREDITS_FONT.family}`, "가A")
      .catch(() => {})
      .finally(() => setFontReady(true));
  }, []);
  const credits = useMemo(() => (fontReady ? layoutCredits(data.credits, canvasMeasure()) : EMPTY_LAYOUT), [data.credits, fontReady]);
  const setCredit = (i: number, v: string) => setData((d) => ({ ...d, credits: i === 0 ? [v, d.credits[1]] : [d.credits[0], v] }));

  const [fitScale, setFitScale] = useState(0.4);
  const [zoom, setZoom] = useState<number | null>(null); // null = fit one spread to the preview column
  const scale = zoom ?? fitScale;

  /* the cover shows the poster from the poster editor (re-read whenever this tab regains focus) */
  const [poster, setPoster] = useState<PosterData>(DEFAULT_POSTER);
  useEffect(() => {
    const load = () =>
      get<PosterData>(POSTER_STORE_KEY)
        .then((p) => setPoster(p?.version === 1 && Array.isArray(p.boxes) ? normalizePoster(p) : DEFAULT_POSTER))
        .catch(() => {});
    load();
    const onVis = () => document.visibilityState === "visible" && load();
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  /* persistence */
  useEffect(() => {
    get(STORE_KEY)
      .then((saved) => saved && setData(normalizeProgramBook(saved)))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => set(STORE_KEY, data).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [data, loaded]);

  /* fit one spread to the preview column */
  useEffect(() => {
    const pv = previewRef.current;
    if (!pv) return;
    const ro = new ResizeObserver(() => setFitScale(Math.min(0.5, (pv.clientWidth - 48) / (PAGE_W * 2))));
    ro.observe(pv);
    return () => ro.disconnect();
  }, []);

  /* click on preview → jump to the matching field */
  const onPreviewClick = (e: React.MouseEvent) => {
    const field = (e.target as HTMLElement).closest("[data-field]")?.getAttribute("data-field");
    const input = field && (document.getElementById(field) as HTMLElement | null);
    if (!input) return;
    input.closest("details")?.setAttribute("open", "");
    input.scrollIntoView({ behavior: "smooth", block: "center" });
    input.focus({ preventScroll: true });
  };

  async function exportPdf(mode: PdfMode) {
    setBusy(mode);
    setStatus("PDF를 만드는 중…");
    try {
      await document.fonts.ready;
      const bytes = await buildProgramBookPdf({ mode, data, poster, coverNode: coverRef.current, credits, onProgress: setStatus });
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
      const size = mode === "print" ? `${TRIM_MM.w + BLEED_MM * 2}x${TRIM_MM.h + BLEED_MM * 2}mm_도련${BLEED_MM}mm` : `펼침면_${TRIM_MM.w * 2}x${TRIM_MM.h}mm`;
      download(url, `젤리디너_프로그램북_${mode === "print" ? "인쇄용" : "웹용"}_${size}.pdf`);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setStatus(`${mode === "print" ? "인쇄용" : "웹용"} PDF 저장 완료 (${PAGE_COUNT}쪽, ${(bytes.length / 1024 / 1024).toFixed(1)}MB)`);
    } catch (err) {
      setStatus(`실패: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(null);
    }
  }

  const thumb = "w-24 rounded border border-neutral-200 dark:border-neutral-800";

  return (
    <div className="flex flex-1 flex-col lg:h-dvh lg:max-h-dvh lg:min-h-0 lg:flex-none lg:flex-row lg:overflow-hidden">
      {/* -------- panel -------- */}
      <aside className="flex w-full flex-col [font-family:var(--font-template)] border-neutral-200 lg:w-[420px] lg:shrink-0 lg:overflow-y-auto lg:border-r dark:border-neutral-800">
        <EditorHeader />

        <Section title="표지 포스터">
          {data.cover.src ? (
            <div className="flex items-center gap-3">
              <img src={data.cover.src} alt="" className={thumb} />
              <button className={btnCls} onClick={() => setData((d) => ({ ...d, cover: { src: null } }))}>포스터로 되돌리기</button>
            </div>
          ) : null}
          <FileInput
            id="cover"
            label="다른 이미지로 교체"
            hint={`${TRIM_MM.w}×${TRIM_MM.h}mm (사방 ${BLEED_MM}mm는 재단)`}
            onFile={async (f) => {
              const img = await loadImageFile(f, 3200);
              setData((d) => ({ ...d, cover: { src: img.src } }));
            }}
          />
        </Section>

        <Section title="뒷표지 Coming Next 포스터">
          <div className="flex items-center gap-3">
            <img src={data.next.src ?? DEFAULT_NEXT} alt="" className={thumb} />
            {data.next.src && (
              <button className={btnCls} onClick={() => setData((d) => ({ ...d, next: { src: null } }))}>기본 이미지로 되돌리기</button>
            )}
          </div>
          <FileInput
            id="next"
            label="다른 이미지로 교체"
            onFile={async (f) => {
              const img = await loadImageFile(f, 2400);
              setData((d) => ({ ...d, next: { src: img.src } }));
            }}
          />
        </Section>

        <Section title={`크레딧 (${CREDITS_PAGE}쪽)`}>
          <p className="text-[11px] leading-snug text-neutral-400">
            # 제목
            <br />
            역할 [Tab] 이름
          </p>
          {(["왼쪽 단", "오른쪽 단"] as const).map((label, i) => (
            <Field key={label} label={label}>
              <textarea
                id={`credits-${i}`}
                className={`${inputCls} font-[inherit] leading-relaxed`}
                style={{ tabSize: 14 }}
                rows={Math.min(24, data.credits[i].split("\n").length + 1)}
                value={data.credits[i]}
                onChange={(e) => setCredit(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Tab" || e.shiftKey || e.nativeEvent.isComposing) return;
                  e.preventDefault(); // Tab separates role and name instead of leaving the field
                  const el = e.currentTarget;
                  const { selectionStart: a, selectionEnd: b, value } = el;
                  setCredit(i, value.slice(0, a) + "\t" + value.slice(b));
                  requestAnimationFrame(() => el.setSelectionRange(a + 1, a + 1));
                }}
              />
              {credits.overflow.includes(i) && <span className="block text-xs text-amber-600">글이 박스 아래로 넘쳐요. 내용을 줄여 주세요.</span>}
            </Field>
          ))}
          <button className={btnCls} onClick={() => setData((d) => ({ ...d, credits: DEFAULT_PROGRAMBOOK.credits }))}>
            원래 크레딧으로 되돌리기
          </button>
        </Section>

        <Section title="다운로드">
          <button className={primaryBtnCls} disabled={!!busy || !fontReady} onClick={() => exportPdf("web")}>
            <DownloadIcon busy={busy === "web"} />
            웹용 PDF
          </button>
          <button className={primaryBtnCls} disabled={!!busy || !fontReady} onClick={() => exportPdf("print")}>
            <DownloadIcon busy={busy === "print"} />
            인쇄용 PDF (도련 {BLEED_MM}mm)
          </button>
          <p className="text-xs text-neutral-500">
            {TRIM_MM.w}×{TRIM_MM.h}mm, {PAGE_COUNT}page. 페이지 사방 {BLEED_MM}mm 도련
          </p>
          {status && <p className="text-xs text-neutral-500">{status}</p>}
        </Section>

        <Footer className="mt-auto px-5 py-6" />
      </aside>

      {/* -------- preview: facing pages -------- */}
      <main ref={previewRef} className="relative min-w-0 flex-1 bg-neutral-100 px-6 pb-6 lg:overflow-auto dark:bg-neutral-950" onClick={onPreviewClick}>
        {/* zoom */}
        <div className="sticky top-0 left-0 z-10 -mx-6 flex justify-end px-4 py-3" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2 rounded-full border border-neutral-200 bg-white/90 px-3 py-1.5 text-xs text-neutral-500 shadow-sm backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/90">
            <button className="px-1 text-base leading-none hover:text-neutral-900 dark:hover:text-neutral-100" aria-label="축소" onClick={() => setZoom(Math.max(ZOOM_MIN, Math.round((scale - 0.05) * 20) / 20))}>−</button>
            <input type="range" aria-label="확대·축소" className="w-28 accent-neutral-900 dark:accent-neutral-200" min={ZOOM_MIN} max={ZOOM_MAX} step={0.01} value={scale} onChange={(e) => setZoom(Number(e.target.value))} />
            <button className="px-1 text-base leading-none hover:text-neutral-900 dark:hover:text-neutral-100" aria-label="확대" onClick={() => setZoom(Math.min(ZOOM_MAX, Math.round((scale + 0.05) * 20) / 20))}>+</button>
            <span className="w-9 text-right tabular-nums">{Math.round(scale * 100)}%</span>
            <button className={`rounded-full px-2 py-0.5 ${zoom === null ? "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900" : "hover:text-neutral-900 dark:hover:text-neutral-100"}`} onClick={() => setZoom(null)}>맞춤</button>
          </div>
        </div>
        <div className="flex w-max min-w-full flex-col items-center" style={{ gap: SPREAD_GAP * scale }}>
          {spreads().map(([l, r]) => (
            <figure key={`${l}-${r}`} className="flex flex-col items-center gap-2">
              <div className="relative flex" style={{ width: PAGE_W * 2 * scale, height: PAGE_H * scale }}>
                {[l, r].map((n, i) => (
                  <div key={i} style={{ width: PAGE_W * scale, height: PAGE_H * scale }} className={n ? "shadow-sm" : ""}>
                    {n && (
                      <div style={{ width: PAGE_W, transform: `scale(${scale})`, transformOrigin: "top left" }}>
                        <Page n={n} data={data} poster={poster} coverRef={coverRef} credits={credits} />
                      </div>
                    )}
                  </div>
                ))}
                {l && r && (
                  <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2" style={{ width: Math.max(1, GUTTER_PX * scale), marginLeft: -Math.max(1, GUTTER_PX * scale) / 2, background: GUTTER.color }} />
                )}
              </div>
              <figcaption className="text-xs text-neutral-400 tabular-nums">{[l, r].filter(Boolean).join("–")}</figcaption>
            </figure>
          ))}
        </div>
      </main>
    </div>
  );
}
