"use client";

import { useEffect, useRef, useState } from "react";
import { get, set } from "idb-keyval";
import { toCanvas } from "html-to-image";
import CardNews from "./CardNews";
import { CARD_H, CARD_W, DEFAULT_CARDNEWS, DESIGNS, normalizeCardNews, type CardId, type CardNewsData, type CardSection } from "@/lib/cardnews";
import { download } from "@/lib/image";
import { Area, DownloadIcon, EditorHeader, Field, Footer, Section, Text, btnCls, primaryBtnCls } from "./ui";

const STORE_KEY = "kncdc-cardnews-v1";
const IDS: CardId[] = ["a", "b"];
const HALVES = [
  ["top", "위"],
  ["bottom", "아래"],
] as const;

export default function CardNewsEditor() {
  const [data, setData] = useState<CardNewsData>(DEFAULT_CARDNEWS);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<CardId | "all" | null>(null);
  const [status, setStatus] = useState("");
  const [overflow, setOverflow] = useState<string[]>([]);
  const refs = { a: useRef<HTMLDivElement>(null), b: useRef<HTMLDivElement>(null) };
  const previewRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  /* persistence */
  useEffect(() => {
    get(STORE_KEY)
      .then((saved) => saved && setData(normalizeCardNews(saved)))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => set(STORE_KEY, data).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [data, loaded]);

  /* fit cards to the preview column */
  useEffect(() => {
    const pv = previewRef.current;
    if (!pv) return;
    // two cards side by side
    const ro = new ResizeObserver(() => setScale(Math.min(0.6, (pv.clientWidth - 48 - 24) / 2 / CARD_W)));
    ro.observe(pv);
    return () => ro.disconnect();
  }, []);

  /* warn when a half of the box can't hold its text (the stacks resize as the text changes) */
  useEffect(() => {
    const roots = IDS.map((id) => refs[id].current).filter((n): n is HTMLDivElement => !!n);
    const check = () => {
      const bad: string[] = [];
      for (const root of roots)
        root.querySelectorAll<HTMLElement>("[data-area]").forEach((area) => {
          const stack = area.querySelector<HTMLElement>("[data-stack]");
          if (stack && (stack.offsetHeight > area.clientHeight + 1 || stack.scrollWidth > area.clientWidth + 1)) bad.push(area.dataset.area!);
        });
      setOverflow((prev) => (prev.join() === bad.join() ? prev : bad));
    };
    const ro = new ResizeObserver(check);
    roots.forEach((r) => r.querySelectorAll("[data-stack]").forEach((el) => ro.observe(el)));
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setSection = (id: CardId, half: "top" | "bottom", patch: Partial<CardSection>) =>
    setData((d) => ({ ...d, cards: { ...d.cards, [id]: { ...d.cards[id], [half]: { ...d.cards[id][half], ...patch } } } }));

  const onPreviewClick = (e: React.MouseEvent) => {
    const field = (e.target as HTMLElement).closest("[data-field]")?.getAttribute("data-field");
    const input = field ? (document.getElementById(field) as HTMLElement | null) : null;
    if (!input) return;
    input.closest("details")?.setAttribute("open", "");
    input.scrollIntoView({ behavior: "smooth", block: "center" });
    input.focus({ preventScroll: true });
  };

  async function render(id: CardId) {
    const node = refs[id].current!;
    await document.fonts.ready;
    const opts = { pixelRatio: 1, width: CARD_W, height: CARD_H, cacheBust: false, style: { transform: "none" } };
    await toCanvas(node, { ...opts, pixelRatio: 0.05 }); // warm-up: Safari sometimes drops fonts/images on the first pass
    const canvas = await toCanvas(node, opts);
    return canvas.toDataURL("image/jpeg", 0.92);
  }

  async function exportCards(which: CardId | "all") {
    setBusy(which);
    setStatus("이미지를 만드는 중…");
    try {
      const ids = which === "all" ? IDS : [which];
      for (const id of ids) {
        download(await render(id), `젤리디너_카드뉴스_${IDS.indexOf(id) + 1}_${CARD_W}x${CARD_H}px.jpg`);
        if (ids.length > 1) await new Promise((r) => setTimeout(r, 400)); // let the browser start each download
      }
      setStatus(`${ids.length}장 저장 완료`);
    } catch (err) {
      setStatus(`실패: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-1 flex-col lg:h-dvh lg:max-h-dvh lg:min-h-0 lg:flex-none lg:flex-row lg:overflow-hidden">
      {/* -------- panel -------- */}
      <aside className="flex w-full flex-col [font-family:var(--font-template)] border-neutral-200 lg:w-[420px] lg:shrink-0 lg:overflow-y-auto lg:border-r dark:border-neutral-800">
        <EditorHeader />

        {IDS.map((id) => (
          <Section key={id} title={DESIGNS[id].label}>
            {HALVES.map(([half, label]) => {
              const s = data.cards[id][half];
              const f = `${id}-${half}`;
              return (
                <div key={half} className="space-y-3">
                  <Field label={`${label} · 제목`}>
                    <Text id={`${f}-title`} value={s.title} onChange={(v) => setSection(id, half, { title: v })} />
                  </Field>
                  {DESIGNS[id][half].main && (
                    <Field label={`${label} · 큰 글`}>
                      <Area id={`${f}-main`} rows={Math.max(1, s.main.split("\n").length)} value={s.main} onChange={(v) => setSection(id, half, { main: v })} />
                    </Field>
                  )}
                  <Field label={`${label} · 안내`}>
                    <Area id={`${f}-notes`} rows={Math.max(2, s.notes.split("\n").length + 1)} value={s.notes} onChange={(v) => setSection(id, half, { notes: v })} />
                  </Field>
                  {overflow.includes(f) && <p className="text-xs text-amber-600">글이 박스 칸을 넘쳐요. 내용을 줄여 주세요.</p>}
                </div>
              );
            })}
          </Section>
        ))}

        <Section title="다운로드">
          <p className="text-xs text-neutral-500">
            인스타그램 4:5 · {CARD_W} × {CARD_H}px JPG
          </p>
          <div className="flex gap-2">
            {IDS.map((id) => (
              <button key={id} className={`${btnCls} flex-1`} disabled={busy !== null} onClick={() => exportCards(id)}>
                {DESIGNS[id].label}
              </button>
            ))}
          </div>
          <button className={primaryBtnCls} disabled={busy !== null} onClick={() => exportCards("all")}>
            <DownloadIcon busy={busy !== null} />
            {busy ? "만드는 중…" : "모두 다운로드"}
          </button>
          {status && <p className="text-xs text-neutral-500">{status}</p>}
        </Section>

        <Footer className="mt-auto px-5 py-6" />
      </aside>

      {/* -------- preview -------- */}
      <main ref={previewRef} className="flex flex-1 items-start justify-center gap-6 bg-neutral-100 p-6 lg:items-center lg:overflow-y-auto dark:bg-neutral-950" onClick={onPreviewClick}>
        {IDS.map((id) => (
          <div key={id} style={{ width: CARD_W * scale, height: CARD_H * scale }} className="shrink-0 shadow-sm">
            <div style={{ width: CARD_W, transform: `scale(${scale})`, transformOrigin: "top left" }} className="cursor-pointer">
              <CardNews ref={refs[id]} id={id} card={data.cards[id]} />
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}
