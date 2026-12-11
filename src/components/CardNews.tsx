"use client";

/* eslint-disable @next/next/no-img-element */
import { forwardRef } from "react";
import { CARD_H, CARD_W, DESIGNS, FRAME_SRC, type Card, type CardId, type CardSection } from "@/lib/cardnews";

// Design px on the 1080 × 1350 card, measured from the reference cards.
const FONT = '"Pretendard Variable", Pretendard, sans-serif';
const GREEN = "#3e7a5e";
const INK = "#231815";
const BOX = { x0: 67, x1: 1015, pad: 38 }; // inside of the white box; text column 105 … 977
// The upper half starts below the jelly illustration that overlaps the box; the lower half sits under the divider.
const AREA = { top: [500, 821], bottom: [823, 1178] } as const;

const BIG = { fs: 71.6, lh: 80 }; // title + main line
const NOTE = { fs: 26.9, lh: 40 };
const HANG = 29; // "※ " — continuation lines hang under the text

function Notes({ text, align, field }: { text: string; align: "center" | "left"; field: string }) {
  const lines = text.split("\n");
  return (
    <div data-field={field} style={{ fontSize: NOTE.fs, lineHeight: `${NOTE.lh}px`, textAlign: align, alignSelf: "stretch" }}>
      {lines.map((l, i) => {
        const bullet = l.trimStart().startsWith("※");
        return (
          <div key={i} style={align === "left" ? { paddingLeft: HANG, textIndent: bullet ? -HANG : 0 } : undefined}>
            {l || " "}
          </div>
        );
      })}
    </div>
  );
}

function Section({ s, area, showMain, notesAlign, notesGap, field }: { s: CardSection; area: readonly [number, number]; showMain: boolean; notesAlign: "center" | "left"; notesGap: number; field: string }) {
  const hasMain = showMain && s.main.trim() !== "";
  const hasNotes = s.notes.trim() !== "";
  return (
    <div
      style={{
        position: "absolute",
        left: BOX.x0 + BOX.pad,
        width: BOX.x1 - BOX.x0 - BOX.pad * 2,
        top: area[0],
        height: area[1] - area[0],
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
      data-area={field}
    >
      {/* the stack is measured by the editor to warn when the text no longer fits */}
      <div data-stack style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
      {s.title.trim() && (
        <div data-field={`${field}-title`} style={{ color: GREEN, fontSize: BIG.fs, lineHeight: `${BIG.lh}px`, whiteSpace: "pre-wrap" }}>
          {s.title}
        </div>
      )}
      {hasMain && (
        <div data-field={`${field}-main`} style={{ marginTop: s.title.trim() ? 17 : 0, fontSize: BIG.fs, lineHeight: `${BIG.lh}px`, whiteSpace: "pre-wrap" }}>
          {s.main}
        </div>
      )}
      {hasNotes && (
        <div style={{ marginTop: hasMain ? notesGap : s.title.trim() ? 19 : 0, alignSelf: "stretch" }}>
          <Notes text={s.notes} align={notesAlign} field={`${field}-notes`} />
        </div>
      )}
      </div>
    </div>
  );
}

const CardNews = forwardRef<HTMLDivElement, { id: CardId; card: Card }>(function CardNews({ id, card }, ref) {
  const d = DESIGNS[id];
  return (
    <div
      ref={ref}
      style={{
        position: "relative",
        width: CARD_W,
        height: CARD_H,
        overflow: "hidden",
        background: "#f7c73d",
        color: INK,
        fontFamily: FONT,
        fontWeight: 700,
        letterSpacing: 0,
        wordBreak: "keep-all",
        overflowWrap: "break-word",
      }}
    >
      <img src={FRAME_SRC} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: CARD_W, height: CARD_H, maxWidth: "none" }} />
      <Section s={card.top} area={AREA.top} showMain={d.top.main} notesAlign={d.top.notesAlign} notesGap={d.top.notesGap} field={`${id}-top`} />
      <Section s={card.bottom} area={AREA.bottom} showMain={d.bottom.main} notesAlign={d.bottom.notesAlign} notesGap={d.bottom.notesGap} field={`${id}-bottom`} />
    </div>
  );
});

export default CardNews;
