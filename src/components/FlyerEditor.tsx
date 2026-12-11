"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { get, set } from "idb-keyval";
import { toCanvas } from "html-to-image";
import Flyer from "./Flyer";
import { DEFAULT_DATA, DESIGN_WIDTH, normalizeFlyer, type FlyerData, type Row } from "@/lib/flyer";
import { download, loadImageFile } from "@/lib/image";
import { DEFAULT_POSTER, POSTER_STORE_KEY, normalizePoster, type PosterData } from "@/lib/poster";
import { Area, DownloadIcon, EditorHeader, Field, FileInput, Footer, Section, Text, btnCls, btnOnCls, inputCls, primaryBtnCls, TrashIcon } from "./ui";

const STORE_KEY = "kncdc-flyer-v2";
const WIDTH_PRESETS = [360, 700, 1080, 1400];
const SAFARI_MAX_PIXELS = 16_777_216;

type Updater = (d: FlyerData) => FlyerData;

/** Editable table rows (label + possibly multi-line value). */
function RowsEditor({ rows, field, onChange }: { rows: Row[]; field: string; onChange: (rows: Row[]) => void }) {
  const patch = (i: number, p: Partial<Row>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[7.5rem_1fr_auto] items-start gap-1.5">
          <Text id={`${field}-${i}-label`} value={r.label} onChange={(v) => patch(i, { label: v })} />
          <Area id={`${field}-${i}-value`} rows={Math.max(1, r.value.split("\n").length)} value={r.value} onChange={(v) => patch(i, { value: v })} />
          <button className={`${btnCls} flex h-[34px] items-center px-2 text-neutral-400 hover:text-neutral-700 dark:text-neutral-500 dark:hover:text-neutral-200`} title="이 줄 삭제" aria-label="이 줄 삭제" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
            <TrashIcon />
          </button>
        </div>
      ))}
      <button className={`${btnCls} w-full`} onClick={() => onChange([...rows, { label: "", value: "" }])}>
        + 줄 추가
      </button>
    </div>
  );
}

export default function FlyerEditor() {
  const [data, setDataRaw] = useState<FlyerData>(DEFAULT_DATA);
  const [loaded, setLoaded] = useState(false);
  const [exportWidth, setExportWidth] = useState(700);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const flyerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);
  const [zoom, setZoom] = useState<number | null>(null); // null = fit to the preview column
  const scale = zoom ?? fitScale;
  const [flyerH, setFlyerH] = useState(4900);

  const setData = useCallback((u: Updater) => setDataRaw((d) => u(d)), []);

  /* the hero shows the poster from the poster editor (re-read whenever this tab regains focus) */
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

  /* persistence (IndexedDB — survives reloads, holds images) */
  useEffect(() => {
    get<FlyerData>(STORE_KEY)
      .then((saved) => saved && setDataRaw(normalizeFlyer(saved)))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => set(STORE_KEY, data).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [data, loaded]);

  /* fit preview to its column */
  useEffect(() => {
    const pv = previewRef.current;
    const fl = flyerRef.current;
    if (!pv || !fl) return;
    const ro = new ResizeObserver(() => {
      setFitScale(Math.min(1, (pv.clientWidth - 48) / DESIGN_WIDTH));
      setFlyerH(fl.offsetHeight);
    });
    ro.observe(pv);
    ro.observe(fl);
    return () => ro.disconnect();
  }, []);

  /* click on preview → jump to the matching field */
  const onPreviewClick = (e: React.MouseEvent) => {
    const field = (e.target as HTMLElement).closest("[data-field]")?.getAttribute("data-field");
    if (!field) return;
    const input = document.getElementById(field) as HTMLElement | null;
    if (!input) return;
    input.closest("details")?.setAttribute("open", "");
    input.scrollIntoView({ behavior: "smooth", block: "center" });
    input.focus({ preventScroll: true });
  };

  const ratio = exportWidth / DESIGN_WIDTH;
  const outH = Math.round(flyerH * ratio);
  const tooBigForSafari = exportWidth * outH > SAFARI_MAX_PIXELS;

  async function doExport() {
    const node = flyerRef.current;
    if (!node || !exportWidth) return;
    setBusy(true);
    setStatus("이미지를 만드는 중…");
    try {
      await document.fonts.ready;
      const opts = { pixelRatio: ratio, backgroundColor: "#f7c73d", cacheBust: false };
      await toCanvas(node, { ...opts, pixelRatio: 0.05 }); // warm-up: Safari sometimes drops fonts/images on the first pass
      const canvas = await toCanvas(node, opts);
      const url = canvas.toDataURL("image/jpeg", 0.92);
      if (url.length < 100) throw new Error("캔버스가 너무 큽니다. 너비를 줄여 주세요.");
      download(url, `젤리디너_웹전단_${exportWidth}px.jpg`);
      setStatus(`${exportWidth} × ${canvas.height}px 저장 완료`);
    } catch (err) {
      setStatus(`실패: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col lg:h-dvh lg:max-h-dvh lg:min-h-0 lg:flex-none lg:flex-row lg:overflow-hidden">
      {/* -------- panel -------- */}
      <aside className="flex w-full flex-col [font-family:var(--font-template)] border-neutral-200 lg:w-[420px] lg:shrink-0 lg:overflow-y-auto lg:border-r dark:border-neutral-800">
        <EditorHeader />

        <Section title="메인 포스터">
          {data.hero.src && (
            <div className="flex items-center gap-3">
              <img src={data.hero.src} alt="" className="w-24 rounded border border-neutral-200 dark:border-neutral-800" />
              <button className={btnCls} onClick={() => setData((d) => ({ ...d, hero: { src: null } }))}>포스터로 되돌리기</button>
            </div>
          )}
          <FileInput
            id="hero"
            label="다른 이미지로 교체"
            onFile={async (f) => {
              const img = await loadImageFile(f, 3000);
              setData((d) => ({ ...d, hero: { src: img.src } }));
            }}
          />
        </Section>

        <Section title="소개" divider={false}>
          <Field label="큰 글">
            <Area id="lead" rows={data.lead.split("\n").length + 1} value={data.lead} onChange={(v) => setData((d) => ({ ...d, lead: v }))} />
          </Field>
          <Field label="본문">
            <Area id="body" rows={data.body.split("\n").length + 1} value={data.body} onChange={(v) => setData((d) => ({ ...d, body: v }))} />
          </Field>
        </Section>

        <Section title="크레딧" divider={false}>
          <RowsEditor rows={data.credits} field="credit" onChange={(credits) => setData((d) => ({ ...d, credits }))} />
        </Section>

        <Section title="공연 정보">
          <RowsEditor rows={data.info} field="info" onChange={(info) => setData((d) => ({ ...d, info }))} />
        </Section>

        <Section title="다운로드">
          <div className="flex flex-wrap gap-1.5">
            {WIDTH_PRESETS.map((w) => (
              <button key={w} className={`${btnCls} ${w === exportWidth ? btnOnCls : ""}`} onClick={() => setExportWidth(w)}>
                {w}px
              </button>
            ))}
          </div>
          <Field label="너비 (px)">
            <input type="number" min={100} max={4000} className={inputCls} value={exportWidth || ""} onChange={(e) => setExportWidth(Math.max(0, Math.round(Number(e.target.value))))} />
          </Field>
          <p className="text-xs text-neutral-500">
            결과 크기 약 {exportWidth || 0} × {outH}px
            {tooBigForSafari && <span className="block text-amber-600">Safari에서는 이 크기가 실패할 수 있어요. Chrome을 쓰거나 너비를 줄이세요.</span>}
          </p>
          <button className={primaryBtnCls} disabled={busy || exportWidth < 100} onClick={doExport}>
            <DownloadIcon busy={busy} />
            {busy ? "만드는 중…" : "JPG 다운로드"}
          </button>
          {status && <p className="text-xs text-neutral-500">{status}</p>}
        </Section>

        <Footer className="mt-auto px-5 py-6" />
      </aside>

      {/* -------- preview -------- */}
      <main ref={previewRef} className="relative min-w-0 flex-1 bg-neutral-100 pb-6 lg:overflow-auto dark:bg-neutral-950" onClick={onPreviewClick}>
        {/* zoom */}
        <div className="sticky top-0 left-0 z-10 flex justify-end px-4 py-3" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2 rounded-full border border-neutral-200 bg-white/90 px-3 py-1.5 text-xs text-neutral-500 shadow-sm backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/90">
            <button className="px-1 text-base leading-none hover:text-neutral-900 dark:hover:text-neutral-100" aria-label="축소" onClick={() => setZoom(Math.max(0.2, Math.round((scale - 0.1) * 10) / 10))}>−</button>
            <input type="range" aria-label="확대·축소" className="w-28 accent-neutral-900 dark:accent-neutral-200" min={0.2} max={1.5} step={0.01} value={scale} onChange={(e) => setZoom(Number(e.target.value))} />
            <button className="px-1 text-base leading-none hover:text-neutral-900 dark:hover:text-neutral-100" aria-label="확대" onClick={() => setZoom(Math.min(1.5, Math.round((scale + 0.1) * 10) / 10))}>+</button>
            <span className="w-9 text-right tabular-nums">{Math.round(scale * 100)}%</span>
            <button className={`rounded-full px-2 py-0.5 ${zoom === null ? "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900" : "hover:text-neutral-900 dark:hover:text-neutral-100"}`} onClick={() => setZoom(null)}>맞춤</button>
          </div>
        </div>
        <div style={{ width: DESIGN_WIDTH * scale, height: flyerH * scale }} className="mx-auto shadow-sm">
          <div style={{ width: DESIGN_WIDTH, transform: `scale(${scale})`, transformOrigin: "top left" }} className="cursor-pointer">
            <Flyer ref={flyerRef} data={data} poster={poster} />
          </div>
        </div>
      </main>
    </div>
  );
}
