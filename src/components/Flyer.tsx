"use client";

/* eslint-disable @next/next/no-img-element */
import { forwardRef } from "react";
import { DESIGN_WIDTH, type FlyerData, type Row } from "@/lib/flyer";
import Poster from "./Poster";
import { canvasFor, type PosterData } from "@/lib/poster";

// All numbers are design px measured from the reference PDF (750 wide). Vertical positions are given
// relative to the block they belong to, so the layout still holds when text gets longer or shorter.

const FONT = "var(--font-template)"; // Google Sans, Hangul → Pretendard
const YELLOW = "#f7c73d";
const INK = "#000000";
const STROKE = 3.5; // stripes, screws, divider, photo ring
const BOX_BORDER = 3; // credit / info boxes (same as the poster boxes)
const RULE = 1.5; // table row lines

/** The poster at A-series ratio, as in the reference (750 × 1050). */
const HERO_CANVAS = canvasFor({ kind: "web", w: 750, h: 1050 });

/** Distance from the top of a line box to its baseline, per (font size, line height) — measured in the browser. */
const BASE: Record<string, number> = { "30/44": 32.6, "20/32": 23.4, "20/30": 22.4 };
const base = (fs: number, lh: number) => BASE[`${fs}/${lh}`] ?? (lh - fs) / 2 + fs * 0.84;

/* ---------- decorations ---------- */

type ScrewDef = { x: number; y: number; r: number; a: [number, number, number, number] };

/** Round screw head with a slot (centre x/y, radius, slot ends relative to the centre). */
function Screw({ x, y, r, a }: ScrewDef) {
  const s = r + STROKE;
  return (
    <svg aria-hidden width={s * 2} height={s * 2} viewBox={`${-s} ${-s} ${s * 2} ${s * 2}`} style={{ position: "absolute", left: x - s, top: y - s, overflow: "visible" }}>
      <circle r={r} fill="#fcf2ed" stroke={INK} strokeWidth={STROKE} />
      <line x1={a[0]} y1={a[1]} x2={a[2]} y2={a[3]} stroke={INK} strokeWidth={STROKE} />
    </svg>
  );
}

const STRIPE_PERIOD = 601; // one light + one dark segment
const STRIPE_LIGHT = 384.5;

/** Pink (left) and green (right) segmented side stripes, phased as in the reference (relative to the panel top). */
function Stripes() {
  const side = (left: number, width: number, phase: number, light: string, dark: string, key: string) => (
    <div key={key} style={{ position: "absolute", top: 0, bottom: 0, left, width, background: dark, overflow: "hidden" }}>
      {Array.from({ length: 12 }, (_, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: phase + i * STRIPE_PERIOD - STROKE / 2,
            height: STRIPE_LIGHT + STROKE,
            boxSizing: "border-box",
            background: light,
            borderTop: `${STROKE}px solid ${INK}`,
            borderBottom: `${STROKE}px solid ${INK}`,
          }}
        />
      ))}
    </div>
  );
  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: 2, pointerEvents: "none" }}>
      {side(0, 50, -128.5, "#f5acc9", "#f491b8", "l")}
      {side(701.5, 48.5, -319, "#6cc098", "#3e7a5e", "r")}
      <div style={{ position: "absolute", top: 0, bottom: 0, left: 50 - STROKE / 2, width: STROKE, background: INK }} />
      <div style={{ position: "absolute", top: 0, bottom: 0, left: 701.5 - STROKE / 2, width: STROKE, background: INK }} />
    </div>
  );
}

function Illust({ src, x, y, w, h }: { src: string; x: number; y: number; w: number; h: number }) {
  return <img src={src} alt="" draggable={false} style={{ position: "absolute", left: x, top: y, width: w, height: h, maxWidth: "none", zIndex: 0 }} />;
}

/* ---------- text ---------- */

/** Centred text block whose first baseline sits `first` px below the block's top edge. */
function Copy({ text, fs, lh, weight, first, field }: { text: string; fs: number; lh: number; weight: number; first: number; field: string }) {
  return (
    <div
      data-field={field}
      style={{
        position: "relative",
        zIndex: 1,
        marginTop: first - base(fs, lh),
        fontSize: fs,
        lineHeight: `${lh}px`,
        fontWeight: weight,
        textAlign: "center",
        whiteSpace: "pre-wrap",
        wordBreak: "keep-all",
      }}
    >
      {text || " "}
    </div>
  );
}

/** Credits / info table: a hairline above each row, label on the left, value on the right (or in a column). */
function Rows({
  rows,
  lh,
  above,
  below,
  valueX,
  field,
}: {
  rows: Row[];
  lh: number;
  above: number; // rule → first baseline
  below: number; // last baseline → next rule
  valueX: number | "right";
  field: string;
}) {
  const b = base(20, lh);
  return (
    <div>
      {rows.map((r, i) => (
        <div
          key={i}
          data-field={`${field}-${i}-value`}
          style={{ position: "relative", display: "flex", paddingTop: above - b, paddingBottom: below - (lh - b), lineHeight: `${lh}px` }}
        >
          <div style={{ position: "absolute", left: 0, right: 0, top: -RULE / 2, height: RULE, background: INK }} />
          <div style={{ flex: valueX === "right" ? "1 1 auto" : `0 0 ${valueX}px`, whiteSpace: "pre" }}>{r.label}</div>
          <div style={{ whiteSpace: "pre", textAlign: valueX === "right" ? "right" : "left" }}>{r.value || " "}</div>
        </div>
      ))}
    </div>
  );
}

/* ---------- flyer ---------- */

const Flyer = forwardRef<HTMLDivElement, { data: FlyerData; poster: PosterData }>(function Flyer({ data, poster }, ref) {
  return (
    <div ref={ref} style={{ width: DESIGN_WIDTH, background: YELLOW, color: INK, fontFamily: FONT, WebkitFontSmoothing: "antialiased" }}>
      {/* Hero — the poster from the poster editor, or an uploaded image */}
      {data.hero.src ? (
        <img src={data.hero.src} alt="" data-field="hero" style={{ display: "block", width: DESIGN_WIDTH, height: "auto" }} />
      ) : (
        <div data-field="hero" style={{ position: "relative", width: DESIGN_WIDTH, height: (DESIGN_WIDTH * HERO_CANVAS.h) / HERO_CANVAS.w, overflow: "hidden" }}>
          <div style={{ width: HERO_CANVAS.w, transform: `scale(${DESIGN_WIDTH / HERO_CANVAS.w})`, transformOrigin: "top left", pointerEvents: "none" }}>
            <Poster data={poster} canvas={HERO_CANVAS} />
          </div>
        </div>
      )}

      {/* Yellow panel */}
      <div style={{ position: "relative", overflow: "hidden", paddingBottom: 0 }}>
        <Stripes />

        {/* Intro */}
        <section style={{ position: "relative", display: "flow-root" }}>
          <Screw x={109.5} y={62.3} r={21.3} a={[-15.8, 11.9, 14.8, -12.1]} />
          <Screw x={640.5} y={62.3} r={22.7} a={[19.6, 3.1, -19, -2.3]} />
          <Copy field="lead" text={data.lead} fs={30} lh={44} weight={600} first={165.3} />
          <div style={{ position: "relative", height: 144.2, marginTop: 475.3 - 429.3 - (44 - base(30, 44)) }}>
            <Illust src="/flyer/illust-friends.png" x={238.8} y={0} w={275.3} h={144.2} />
          </div>
          <Copy field="body" text={data.body} fs={20} lh={32} weight={600} first={687.3 - 619.5} />
          {/* illustrations standing on the divider line */}
          <div style={{ position: "relative", height: 517 - 25.9, marginTop: 25.9 - (32 - base(20, 32)) }}>
            <Illust src="/flyer/illust-conveyor.png" x={50} y={0} w={271.1} h={415.1} />
            <Illust src="/flyer/illust-tower.png" x={331} y={6.8} w={285.2} h={485.4} />
            <Screw x={109.5} y={422.1} r={22.4} a={[-9, -17.6, 9.3, 16.7]} />
            <Screw x={640.5} y={422.1} r={20} a={[14, -14, -13, 14]} />
          </div>
          <div style={{ position: "relative", zIndex: 1, marginLeft: 50, width: 652, height: STROKE, marginTop: -STROKE / 2, marginBottom: -STROKE / 2, background: INK }} />
        </section>

        {/* Choreographer */}
        <section style={{ position: "relative", display: "flow-root" }}>
          <Screw x={109.5} y={71} r={22.1} a={[-10.2, 17, 10.4, -16]} />
          <Screw x={640.5} y={71} r={21.6} a={[16.2, -11.4, -16, 10.4]} />
          <div data-field="choreo-photo" style={{ position: "relative", height: 432 + 55.6 - 1 }}>
            <svg aria-hidden width={400} height={436} viewBox="199.1 2627.6 400 436" style={{ position: "absolute", left: 199.1, top: 53.6 }}>
              <path
                d="M496.21,3015.59 C574.9,2970.16 594.67,2857.09 540.37,2763.04 C486.06,2668.98 378.26,2629.57 299.57,2675 C220.88,2720.43 201.11,2833.5 255.41,2927.55 C309.72,3021.6 417.52,3061.02 496.21,3015.59 Z"
                fill="#7c50a0"
                stroke={INK}
                strokeWidth={STROKE}
              />
            </svg>
            <img
              src={data.choreo.photo}
              alt=""
              style={{
                position: "absolute",
                left: 207.5,
                top: 59.4,
                width: 350.4,
                height: 525.6,
                maxWidth: "none",
                objectFit: "cover",
                clipPath:
                  'path("M285.51,363.40 C353.19,324.33 368.57,224.26 319.86,139.89 C271.14,55.52 176.79,18.80 109.12,57.88 C41.44,96.95 26.07,197.02 74.78,281.39 C123.49,365.76 217.84,402.48 285.51,363.40 Z")',
              }}
            />
            <svg aria-hidden width={400} height={436} viewBox="199.1 2627.6 400 436" style={{ position: "absolute", left: 199.1, top: 53.6 }}>
              <path
                d="M493.01,2996.8 C560.69,2957.73 576.07,2857.66 527.36,2773.29 C478.64,2688.92 384.29,2652.2 316.62,2691.28 C248.94,2730.35 233.57,2830.42 282.28,2914.79 C330.99,2999.16 425.34,3035.88 493.01,2996.8 Z"
                fill="none"
                stroke={INK}
                strokeWidth={STROKE}
              />
            </svg>
          </div>
          <Copy field="choreo-title" text={data.choreo.title} fs={30} lh={44} weight={600} first={510 - (432 + 55.6 - 1)} />
          <Copy field="choreo-bio" text={data.choreo.bio} fs={20} lh={32} weight={600} first={577 - 510 - (44 - base(30, 44))} />
        </section>

        {/* Credits + info */}
        <section style={{ position: "relative", display: "flow-root", marginTop: 130.5 - (32 - base(20, 32)), paddingBottom: 166.7 }}>
          <div style={{ position: "relative" }}>
            <Illust src="/flyer/illust-belt-right.png" x={367.2} y={45.3} w={384} h={347.4} />
            <div style={{ position: "relative", zIndex: 1, marginLeft: 96.8, width: 453.4, boxSizing: "border-box", border: `${BOX_BORDER}px solid ${INK}`, background: "#fff", padding: "18px 17.5px 83.4px 17.4px", fontSize: 20, fontWeight: 700 }}>
              <Rows rows={data.credits} lh={32} above={23.5} below={12.5} valueX="right" field="credit" />
            </div>
          </div>
          <div style={{ position: "relative", marginTop: -62.6 }}>
            <Illust src="/flyer/illust-rider.png" x={48.2} y={140.5} w={210.9} h={214.1} />
            <Illust src="/flyer/illust-belt-bottom.png" x={438.7} y={75.9} w={261.3} h={627} />
            <div style={{ position: "relative", zIndex: 1, marginLeft: 189.2, width: 464, boxSizing: "border-box", border: `${BOX_BORDER}px solid ${INK}`, background: "#fff", padding: "18px 17.4px 109px 17.6px", fontSize: 20, fontWeight: 700 }}>
              <Rows rows={data.info} lh={30} above={23.7} below={12.3} valueX={144.2} field="info" />
            </div>
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 166.7 - 95.7, height: 0 }}>
            <Screw x={109.5} y={0} r={20} a={[-14, -14, 13, 14]} />
            <Screw x={375} y={0} r={22.8} a={[19.3, 4.5, -18.4, -5]} />
            <Screw x={640.5} y={0} r={21.6} a={[16.2, -11.4, -16, 10.4]} />
          </div>
        </section>
      </div>
    </div>
  );
});

export default Flyer;
