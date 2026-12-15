"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { get, set } from "idb-keyval";
import { toCanvas } from "html-to-image";
import Poster from "./Poster";
import {
  BG_IDS,
  BUILTIN_BG,
  DEFAULT_POSTER,
  PRINT_SIZES,
  BLEED_MM,
  canvasFor,
  normalizePoster,
  POSTER_STORE_KEY,
  BOX_MAX_LINES,
  BOX_MAX_W,
  limitLines,
  LOGO2_SCALE_RANGE,
  type Format,
  type PosterBox,
  type PosterData,
  type PrintSize,
} from "@/lib/poster";
import { buildPosterPdf, effectiveDpi } from "@/lib/posterPdf";
import { download, loadImageFile, safeFileName } from "@/lib/image";
import {
  Area,
  EditorHeader,
  Field,
  FileInput,
  Footer,
  Range,
  Section,
  btnCls,
  btnOnCls,
  inputCls,
  primaryBtnCls,
  DownloadIcon,
} from "./ui";

const STORE_KEY = POSTER_STORE_KEY;
const SAFARI_MAX_PIXELS = 16_777_216;
const WEB_PRESETS: [number, number, string][] = [
  [1080, 1440, "3:4 인스타그램"],
  [700, 990, "A4 비율"],
  [1080, 1527, "A4 비율"],
];
// editor order / names (the boxes array order is the stacking order: info is drawn above times)
const BOX_SECTIONS: [string, string][] = [
  // 박스 1 (제목) is fixed — see FIXED_BOXES
  ["info", "안무·일자·장소"],
  ["times", "시간"],
];

const tabCls = "rounded-md px-3 py-2 text-sm text-neutral-500 transition-colors hover:text-neutral-900 dark:hover:text-neutral-100";
const tabOnCls = "bg-white font-semibold text-neutral-900 shadow-sm dark:bg-neutral-700 dark:text-neutral-100";

type Updater = (d: PosterData) => PosterData;

export default function PosterEditor() {
  const [data, setDataRaw] = useState<PosterData>(DEFAULT_POSTER);
  const [loaded, setLoaded] = useState(false);
  const [mode, setMode] = useState<"web" | "print">("web");
  const [webW, setWebW] = useState(1080);
  const [webH, setWebH] = useState(1440);
  const [printSize, setPrintSize] = useState<PrintSize>("A2");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const posterRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ w: 800, h: 900, lg: true });

  const setData = useCallback((u: Updater) => setDataRaw((d) => u(d)), []);
  const setBox = (i: number, patch: Partial<PosterBox>) =>
    setData((d) => ({
      ...d,
      boxes: d.boxes.map((b, j) => (j === i ? { ...b, ...patch } : b)),
    }));

  /* width limits: if an edit makes a box wider than allowed, undo that edit */
  const goodText = useRef<Record<string, string>>({});
  const [tooWide, setTooWide] = useState<string | null>(null);
  const boxTexts = data.boxes.map((b) => b.text).join("\u0000");
  useLayoutEffect(() => {
    for (const b of data.boxes) {
      const max = BOX_MAX_W[b.id];
      const el = posterRef.current?.querySelector<HTMLElement>(`[data-box="${b.id}"]`);
      if (!max || !el) continue;
      if (el.offsetWidth > max + 0.5) {
        const prev = goodText.current[b.id];
        if (prev !== undefined && prev !== b.text) {
          setTooWide(b.id);
          setData((d) => ({ ...d, boxes: d.boxes.map((x) => (x.id === b.id ? { ...x, text: prev } : x)) }));
        }
      } else {
        goodText.current[b.id] = b.text;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boxTexts]);

  const format: Format =
    mode === "web"
      ? { kind: "web", w: webW, h: webH }
      : { kind: "print", size: printSize };
  const canvas = canvasFor(format);
  const outerW = canvas.w + canvas.bleed * 2;
  const outerH = canvas.h + canvas.bleed * 2;

  /* persistence */
  useEffect(() => {
    get<PosterData>(STORE_KEY)
      .then(
        (saved) =>
          saved?.version === 1 &&
          Array.isArray(saved.boxes) &&
          setDataRaw(normalizePoster(saved)),
      )
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => set(STORE_KEY, data).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [data, loaded]);

  /* fit preview into its column (and into the viewport height on desktop) */
  useEffect(() => {
    const pv = previewRef.current;
    if (!pv) return;
    const ro = new ResizeObserver(() =>
      setView({
        w: pv.clientWidth,
        h: pv.clientHeight,
        lg: window.matchMedia("(min-width: 1024px)").matches,
      }),
    );
    ro.observe(pv);
    return () => ro.disconnect();
  }, []);
  const scale = Math.max(
    0.05,
    Math.min(
      (view.w - 48) / outerW,
      view.lg ? (view.h - 48) / outerH : Infinity,
      1.5,
    ),
  );

  /* clicking a box or the logo in the preview jumps to its field */
  const onPointerDown = (e: React.PointerEvent) => {
    const t = e.target as HTMLElement;
    jumpTo(
      t.closest("[data-logo]")
        ? "logo"
        : t.closest("[data-field]")?.getAttribute("data-field"),
    );
  };

  function jumpTo(field?: string | null) {
    if (!field) return;
    const input = document.getElementById(field) as HTMLElement | null;
    if (!input) return;
    input.closest("details")?.setAttribute("open", "");
    input.scrollIntoView({ behavior: "smooth", block: "center" });
    input.focus({ preventScroll: true });
  }

  const baseName = safeFileName(
    (data.boxes[0]?.text.split("\n").filter(Boolean).pop() || "포스터").replace(
      /\s+[A-Za-z].*$/,
      "",
    ),
    "포스터",
  );

  async function exportWeb() {
    const node = posterRef.current;
    if (!node) return;
    setBusy(true);
    setStatus("이미지를 만드는 중…");
    try {
      await document.fonts.ready;
      const ratio = webW / outerW;
      const opts = {
        pixelRatio: ratio,
        backgroundColor: "#ffffff",
        cacheBust: false,
        filter: (n: Node) =>
          !(n instanceof HTMLElement && n.dataset.guide !== undefined),
      };
      await toCanvas(node, { ...opts, pixelRatio: 0.05 }); // warm-up for Safari
      const src = await toCanvas(node, opts);
      const out = document.createElement("canvas");
      out.width = webW;
      out.height = webH;
      const ctx = out.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, webW, webH);
      ctx.drawImage(src, 0, 0, webW, webH);
      const url = out.toDataURL("image/jpeg", 0.92);
      if (url.length < 100)
        throw new Error("캔버스가 너무 큽니다. 크기를 줄여 주세요.");
      download(url, `${baseName}_포스터_${webW}x${webH}px.jpg`);
      setStatus(`${webW} × ${webH}px 저장 완료`);
    } catch (err) {
      setStatus(`실패: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }

  async function exportPdf() {
    const node = posterRef.current;
    if (!node) return;
    setBusy(true);
    setStatus("PDF를 만드는 중… (일러스트 원본을 받느라 몇 초 걸려요)");
    try {
      await document.fonts.ready;
      const bytes = await buildPosterPdf(data, PRINT_SIZES[printSize], node, canvas);
      const url = URL.createObjectURL(
        new Blob([bytes as BlobPart], { type: "application/pdf" }),
      );
      const t = PRINT_SIZES[printSize];
      download(
        url,
        `${baseName}_포스터_${printSize}_${t.w + BLEED_MM * 2}x${t.h + BLEED_MM * 2}mm_도련${BLEED_MM}mm.pdf`,
      );
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setStatus(
        `${printSize} PDF 저장 완료 (${(bytes.length / 1024 / 1024).toFixed(1)}MB)`,
      );
    } catch (err) {
      setStatus(`실패: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }

  const tooBigForSafari = webW * webH > SAFARI_MAX_PIXELS;
  const dpi = mode === "print" ? effectiveDpi(data, printSize, canvas) : 0;

  return (
    <div className="flex flex-1 flex-col lg:h-dvh lg:max-h-dvh lg:min-h-0 lg:flex-none lg:flex-row lg:overflow-hidden">
      {/* -------- panel -------- */}
      <aside className="flex w-full flex-col [font-family:var(--font-template)] border-neutral-200 lg:w-[420px] lg:shrink-0 lg:overflow-y-auto lg:border-r dark:border-neutral-800">
        <EditorHeader />


        <Section title="배경 일러스트">
          <div className="grid grid-cols-2 gap-2">
            {BG_IDS.map((id) => (
              <button
                key={id}
                onClick={() => setData((d) => ({ ...d, bg: { ...d.bg, id } }))}
                className="flex flex-col items-center gap-1.5 text-xs"
              >
                <img
                  src={BUILTIN_BG[id].src}
                  alt=""
                  className={`aspect-square w-full max-w-36 rounded-full object-cover ring-offset-2 ring-offset-white dark:ring-offset-neutral-950 ${data.bg.id === id ? "ring-2 ring-neutral-900 dark:ring-neutral-100" : "ring-1 ring-neutral-300 dark:ring-neutral-700"}`}
                />
                <span className={data.bg.id === id ? "font-semibold" : "text-neutral-500"}>{BUILTIN_BG[id].label}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="우상단 로고 추가">
          <div className="flex items-center gap-3">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white p-2 dark:border-neutral-800">
              {data.logo2 ? (
                <img src={data.logo2.src} alt="" className="max-h-full max-w-full" />
              ) : (
                <span className="text-xs text-neutral-400">없음</span>
              )}
            </div>
            {data.logo2 && (
              <button className={btnCls} onClick={() => setData((d) => ({ ...d, logo2: null }))}>
                로고 빼기
              </button>
            )}
          </div>
          <FileInput
            id="logo"
            label={data.logo2 ? "로고 교체" : "로고 추가"}
            accept="image/png,image/svg+xml,image/jpeg,image/webp"
            hint="국립현대무용단 로고 아래에 렌즈가 하나 더 생기고 그 안에 들어가요. 배경이 투명한 PNG 또는 SVG 파일의 원형 로고 권장"
            onFile={async (f) => {
              const img = await loadImageFile(f, 2000);
              setData((d) => ({ ...d, logo2: img }));
            }}
          />
          {data.logo2 && (
            <div className="space-y-2">
              <Range label="로고 크기" value={data.logo2Scale} min={LOGO2_SCALE_RANGE[0]} max={LOGO2_SCALE_RANGE[1]} step={0.01} onChange={(v) => setData((d) => ({ ...d, logo2Scale: v }))} />
              <span className="block text-xs text-neutral-500">렌즈의 흰 원 밖으로 나가는 부분은 잘려요.</span>
              {data.logo2Scale !== 1 && (
                <button className={btnCls} onClick={() => setData((d) => ({ ...d, logo2Scale: 1 }))}>
                  기본 크기로
                </button>
              )}
            </div>
          )}
        </Section>

        {BOX_SECTIONS.map(([id, title]) => {
          const i = data.boxes.findIndex((x) => x.id === id);
          const b = data.boxes[i];
          if (!b) return null;
          return (
            <Section key={b.id} title={title} divider={id === "times"}>
              <Area
                id={`box-${i}-text`}
                rows={Math.min(Math.max(2, b.text.split("\n").length + 1), BOX_MAX_LINES[id] ?? Infinity)}
                value={b.text}
                onChange={(v) => {
                  setTooWide(null);
                  setBox(i, { text: limitLines(id, v) });
                }}
              />
              {tooWide === id && <p className="text-xs text-amber-600">박스가 너무 넓어져요. 줄을 나눠 주세요.</p>}
            </Section>
          );
        })}

        <Section title="다운로드 형식">
          {/* segmented tab — deliberately unlike the option buttons below */}
          <div role="tablist" className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-neutral-900">
            <button
              role="tab"
              aria-selected={mode === "web"}
              className={`${tabCls} ${mode === "web" ? tabOnCls : ""}`}
              onClick={() => setMode("web")}
            >
              웹용 (JPG)
            </button>
            <button
              role="tab"
              aria-selected={mode === "print"}
              className={`${tabCls} ${mode === "print" ? tabOnCls : ""}`}
              onClick={() => setMode("print")}
            >
              인쇄용 (PDF)
            </button>
          </div>

          {mode === "web" ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {WEB_PRESETS.map(([w, h, label]) => (
                  <button
                    key={`${w}x${h}`}
                    className={`${btnCls} ${w === webW && h === webH ? btnOnCls : ""}`}
                    onClick={() => {
                      setWebW(w);
                      setWebH(h);
                    }}
                  >
                    {w}×{h} <span className="opacity-60">{label}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-end gap-2">
                <Field label="너비 (px)">
                  <input
                    type="number"
                    min={100}
                    max={8000}
                    className={inputCls}
                    value={webW || ""}
                    onChange={(e) =>
                      setWebW(Math.max(0, Math.round(Number(e.target.value))))
                    }
                  />
                </Field>
                <span className="pb-2 text-neutral-400">×</span>
                <Field label="높이 (px)">
                  <input
                    type="number"
                    min={100}
                    max={8000}
                    className={inputCls}
                    value={webH || ""}
                    onChange={(e) =>
                      setWebH(Math.max(0, Math.round(Number(e.target.value))))
                    }
                  />
                </Field>
              </div>
              <button
                className={btnCls}
                onClick={() => setWebH(Math.round((webW * 594) / 420))}
              >
                높이를 A2 비율로 맞추기
              </button>
              {tooBigForSafari && (
                <p className="text-xs text-amber-600">
                  Safari에서는 이 크기가 실패할 수 있어요. Chrome을 쓰거나
                  크기를 줄이세요.
                </p>
              )}
              <button
                className={primaryBtnCls}
                disabled={busy || webW < 100 || webH < 100}
                onClick={exportWeb}
              >
                <DownloadIcon busy={busy} />
                {busy ? "만드는 중…" : `${webW} × ${webH}px 이미지 다운로드`}
              </button>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(PRINT_SIZES) as PrintSize[]).map((s) => (
                  <button
                    key={s}
                    className={`${btnCls} ${s === printSize ? btnOnCls : ""}`}
                    onClick={() => setPrintSize(s)}
                  >
                    {s}{" "}
                    <span className="opacity-60">
                      {PRINT_SIZES[s].w}×{PRINT_SIZES[s].h}mm
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-neutral-500">
                사방 도련 {BLEED_MM}mm · 300dpi CMYK
                {dpi > 0 && dpi < 250 && (
                  <span className="block text-amber-600">
                    배경 일러스트 인쇄용 파일의 실제 해상도가 약{" "}
                    {Math.round(dpi)}dpi예요. 더 큰 원본으로 교체하는 걸
                    권장합니다.
                  </span>
                )}
              </p>
              <button
                className={primaryBtnCls}
                disabled={busy}
                onClick={exportPdf}
              >
                <DownloadIcon busy={busy} />
                {busy ? "만드는 중…" : `${printSize} 인쇄용 PDF 다운로드`}
              </button>
            </>
          )}
          {status && <p className="text-xs text-neutral-500">{status}</p>}
        </Section>

        <Footer className="mt-auto px-5 py-6" />
      </aside>

      {/* -------- preview -------- */}
      <main
        ref={previewRef}
        className="flex flex-1 items-start justify-center bg-neutral-100 p-6 lg:items-center lg:overflow-auto dark:bg-neutral-950"
        onPointerDown={onPointerDown}
      >
        <div
          style={{ width: outerW * scale, height: outerH * scale }}
          className="shrink-0 shadow-sm"
        >
          <div
            style={{
              width: outerW,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            <Poster
              ref={posterRef}
              data={data}
              canvas={canvas}
              guides={mode === "print"}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
