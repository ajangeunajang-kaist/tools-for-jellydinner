"use client";

import Link from "next/link";

/* Shared form primitives for both editors. */

export const inputCls =
  "w-full rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-sm text-neutral-900 outline-none focus:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-neutral-300";
export const btnCls =
  "rounded-md border border-neutral-300 px-2.5 py-1.5 text-xs hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:hover:bg-neutral-800";
export const btnOnCls = "border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-800 dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200";
export const primaryBtnCls =
  "flex w-full items-center justify-center gap-2 rounded-md bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-40 dark:bg-neutral-100 dark:text-neutral-900";

/** Download arrow (or a spinner while busy) for the primary download buttons. */
export function DownloadIcon({ busy = false }: { busy?: boolean }) {
  return busy ? (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0 animate-spin" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M8 1.75a6.25 6.25 0 1 1-6.25 6.25" strokeLinecap="round" />
    </svg>
  ) : (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2v8.5M4.5 7 8 10.5 11.5 7M2.5 13.5h11" />
    </svg>
  );
}
export function TrashIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.7 9.5h6.6L12 4M6.75 6.5v4.5M9.25 6.5v4.5" />
    </svg>
  );
}
const fileCls =
  "block w-full text-xs file:mr-3 file:rounded-md file:border file:border-neutral-300 file:bg-transparent file:px-2.5 file:py-1.5 file:text-xs dark:file:border-neutral-700";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs text-neutral-500">{label}</span>
      {children}
      {hint && <span className="block text-[11px] leading-snug text-neutral-400">{hint}</span>}
    </label>
  );
}

export function Text({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return <input id={id} className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} />;
}

export function Area({ id, value, onChange, rows = 6 }: { id: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <textarea
      id={id}
      className={`${inputCls} font-[inherit] leading-relaxed`}
      rows={rows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function Section({ title, children, defaultOpen = true, divider = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean; divider?: boolean }) {
  return (
    <details open={defaultOpen} className={`group ${divider ? "border-b border-neutral-200 dark:border-neutral-800" : ""}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 text-sm font-medium select-none">
        {title}
        <span className="text-neutral-400 transition group-open:rotate-90">›</span>
      </summary>
      <div className="space-y-4 px-5 pb-5">{children}</div>
    </details>
  );
}

export function FileInput({ id, label, hint, accept = "image/*", onFile }: { id: string; label: string; hint?: string; accept?: string; onFile: (f: File) => void }) {
  return (
    <Field label={label} hint={hint}>
      <input
        id={id}
        type="file"
        accept={accept}
        className={fileCls}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </Field>
  );
}

export function Range({ label, value, min, max, step, onChange, digits }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; digits?: number }) {
  return (
    <label className="flex items-center gap-3 text-xs text-neutral-500">
      <span className="w-12 shrink-0">{label}</span>
      <input type="range" className="flex-1 accent-neutral-900 dark:accent-neutral-200" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="w-10 text-right tabular-nums">{value.toFixed(digits ?? (step < 1 ? 2 : 0))}</span>
    </label>
  );
}

export function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <input type="color" className="h-7 w-10 cursor-pointer rounded border border-neutral-300 bg-transparent dark:border-neutral-700" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      <span className="flex-1">{label}</span>
      <span className="text-xs text-neutral-400 tabular-nums">{value}</span>
    </label>
  );
}

export function EditorHeader({ title, desc }: { title?: string; desc?: string }) {
  return (
    <header className="px-5 pt-5 pb-4">
      <Link href="/" className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100">
        <span className="font-symbol">←</span> 처음으로
      </Link>
      {title && <h1 className="mt-3 text-base font-semibold">{title}</h1>}
      {desc && <p className={`${title ? "mt-1" : "mt-3"} text-sm text-neutral-500`}>{desc}</p>}
    </header>
  );
}

export const PROJECT_TITLE = "Design Tools for Jelly Dinner";

/** `inquiriesFirst`: put the Inquiries line on top (home page). */
export function Footer({ className = "", inquiriesFirst = false }: { className?: string; inquiriesFirst?: boolean }) {
  const inquiries = (
    <p>
      Inquiries <span className="font-symbol">☞</span> cooperativeblue@gmail.com
    </p>
  );
  return (
    <footer className={`space-y-0.5 font-sans text-sm text-neutral-500 ${className}`}>
      {inquiriesFirst && inquiries}
      <p><span className="font-symbol">©</span> 2026. (cooperative) Blue. {PROJECT_TITLE}. All rights reserved.</p>
      {!inquiriesFirst && inquiries}
      <p>Design and Developed by <a href="https://www.ajangeunajang.com/" target="_blank" rel="noreferrer" className="border-b border-dotted pb-px">Euna Jang</a></p>
    </footer>
  );
}
