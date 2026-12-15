/* eslint-disable @next/next/no-img-element */
import { forwardRef } from "react";
import { BOX_STYLE, boxBorder, boxDy, LENS, LENS2, bgImage, bgRect, lens2Rect, lensRect, logo2Rect, logoRect, splitRuns, type PosterBox, type PosterData } from "@/lib/poster";

// Google Sans for Latin/digits/punctuation, Pretendard for Hangul. Each run is its own span so the
// print PDF can place every run exactly where the browser put it.
const FONT = "var(--font-template)";
const KO_FONT = "'Pretendard Variable', Pretendard, sans-serif";
// line-height 0 on runs: mixing two fonts would otherwise grow the line box; the line's strut keeps it exact
const RUN_LAT: React.CSSProperties = { lineHeight: 0 };
const RUN_KO: React.CSSProperties = { lineHeight: 0, fontFamily: KO_FONT };

type Props = {
  data: PosterData;
  canvas: { w: number; h: number; bleed: number };
  guides?: boolean;
};

function boxPosition(b: PosterBox, dy: number, bleed: number): React.CSSProperties {
  const pos: React.CSSProperties = {};
  if (b.anchor[1] === "l") pos.left = bleed + b.dx;
  else pos.right = bleed + b.dx;
  if (b.anchor[0] === "t") pos.top = bleed + dy;
  else pos.bottom = bleed + dy;
  return pos;
}

/** The poster as DOM, in design px. Used for the preview, the web export (html-to-image) and as the
 *  measuring source for the vector print PDF (see lib/posterPdf.ts). */
const Poster = forwardRef<HTMLDivElement, Props>(function Poster({ data, canvas, guides }, ref) {
  const W = canvas.w + canvas.bleed * 2;
  const H = canvas.h + canvas.bleed * 2;
  const img = bgImage(data);
  const bg = bgRect(data, W, H, img);
  const lens = lensRect(canvas);
  const logo = logoRect(data, canvas);
  const logo2 = logo2Rect(data, canvas);
  const lens2 = lens2Rect(canvas);
  const style = BOX_STYLE;

  return (
    <div ref={ref} data-poster style={{ position: "relative", width: W, height: H, overflow: "hidden", background: "#fff" }}>
      <img
        data-field="bg"
        src={img.src}
        alt=""
        draggable={false}
        style={{ position: "absolute", left: bg.x, top: bg.y, width: bg.w, height: bg.h, maxWidth: "none", userSelect: "none" }}
      />

      {/* second lens with the extra logo — drawn first, so the main lens covers its hose */}
      {logo2 && data.logo2 && (
        <>
          {/* rotated around the white circle's centre */}
          <div
            style={{
              position: "absolute",
              left: lens2.x,
              top: lens2.y,
              width: lens2.w,
              height: lens2.h,
              transform: lens2.rot ? `rotate(${lens2.rot}deg)` : undefined,
              transformOrigin: `${lens2.cx - lens2.x}px ${lens2.cy - lens2.y}px`,
              pointerEvents: "none",
            }}
          >
            <img
              src={LENS2.src}
              alt=""
              draggable={false}
              style={{ display: "block", width: "100%", height: "100%", maxWidth: "none", userSelect: "none" }}
            />
          </div>
          {/* cropped to the lens's white circle */}
          <div
            style={{
              position: "absolute",
              left: logo2.clip.cx - logo2.clip.r,
              top: logo2.clip.cy - logo2.clip.r,
              width: logo2.clip.r * 2,
              height: logo2.clip.r * 2,
              borderRadius: "50%",
              overflow: "hidden",
            }}
          >
            <img
              data-logo
              data-field="logo"
              src={data.logo2.src}
              alt=""
              draggable={false}
              style={{
                position: "absolute",
                left: logo2.x - (logo2.clip.cx - logo2.clip.r),
                top: logo2.y - (logo2.clip.cy - logo2.clip.r),
                width: logo2.w,
                height: logo2.h,
                maxWidth: "none",
                cursor: "pointer",
                userSelect: "none",
              }}
            />
          </div>
        </>
      )}

      {/* lens: fixed to the top-right corner, in front of the illustration; the logo sits inside it */}
      <img
        data-lens
        src={LENS.src}
        alt=""
        draggable={false}
        style={{ position: "absolute", left: lens.x, top: lens.y, width: lens.w, height: lens.h, maxWidth: "none", userSelect: "none", pointerEvents: "none" }}
      />

      {logo && data.logo && (
        <img
          src={data.logo.src}
          alt=""
          draggable={false}
          style={{ position: "absolute", left: logo.x, top: logo.y, width: logo.w, height: logo.h, maxWidth: "none", userSelect: "none", pointerEvents: "none" }}
        />
      )}

      {data.boxes.map((b, i) => (
        <div
          key={b.id}
          data-box={b.id}
          data-field={`box-${i}-text`}
          style={{
            position: "absolute",
            ...boxPosition(b, boxDy(data, b), canvas.bleed),
            boxSizing: "border-box",
            border: `${boxBorder(b.id)}px solid ${style.stroke}`,
            background: style.fill,
            color: style.text,
            padding: b.pad.map((p) => `${p + style.border - boxBorder(b.id)}px`).join(" "),
            fontFamily: FONT,
            fontWeight: 700,
            // keep glyphs identical to the print PDF (pdf-lib can't size the contextual ".case" alternates)
            fontFeatureSettings: '"calt" 0, "clig" 0',
            fontKerning: "none",
            fontOpticalSizing: "none", // Google Sans opsz stays at its default, like the static PDF font
            fontSize: b.fontSize,
            lineHeight: `${b.lineHeight}px`,
            letterSpacing: 0, // fixed: Pretendard Bold's Hangul advance already equals the original's (0.864em)
            whiteSpace: "pre",
            cursor: "pointer",
            userSelect: "none",
          }}
        >
          {b.text.split("\n").map((line, j) => (
            <div key={j} data-line>
              <span data-baseline style={{ display: "inline-block", width: 0, height: 0, verticalAlign: "baseline" }} />
              {line
                ? splitRuns(line).map((r, k) => (
                    <span key={k} data-run={r.ko ? "ko" : "lat"} style={r.ko ? RUN_KO : RUN_LAT}>
                      {r.text}
                    </span>
                  ))
                : "\u00a0"}
            </div>
          ))}
        </div>
      ))}

      {guides && canvas.bleed > 0 && (
        <div
          data-guide
          style={{
            position: "absolute",
            left: canvas.bleed,
            top: canvas.bleed,
            width: canvas.w,
            height: canvas.h,
            outline: "1px dashed rgba(255,0,128,.9)",
            boxShadow: "0 0 0 9999px rgba(255,255,255,.45)",
            pointerEvents: "none",
          }}
        />
      )}
    </div>
  );
});

export default Poster;
