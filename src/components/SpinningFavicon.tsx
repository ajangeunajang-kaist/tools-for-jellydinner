"use client";

import { useEffect } from "react";

const SIZE = 64;
const TURN_MS = 4000; // one full turn
const FRAME_MS = 100; // favicon updates are cheap but not free; ~10 fps reads as smooth at 16–32px

/** Rotates the screw favicon (app/icon.svg) by redrawing it on a canvas. Safari ignores favicon changes, so it stays still there. */
export default function SpinningFavicon() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = (angle: number) => {
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(angle);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#000";
      ctx.fillStyle = "#fcf2ed";
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath(); // the slot, same as icon.svg (12.5,46 → 51.5,18 around the centre)
      ctx.moveTo(-19.5, 14);
      ctx.lineTo(19.5, -14);
      ctx.stroke();
      ctx.restore();
      const href = canvas.toDataURL("image/png");
      document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach((l) => {
        l.href = href;
        l.type = "image/png";
      });
    };

    const start = performance.now();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") draw((((performance.now() - start) % TURN_MS) / TURN_MS) * Math.PI * 2);
    }, FRAME_MS);
    return () => window.clearInterval(id);
  }, []);
  return null;
}
