const SAFE_PIXELS = 16_000_000; // stay under Safari's canvas area limit

function loadImg(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("이미지를 읽을 수 없습니다."));
    el.src = url;
  });
}

// Read an uploaded image, downscale it to a sane size and return a data URL + natural size.
// SVGs are rasterised (scaled up to maxSide) to a transparent PNG.
export async function loadImageFile(file: File, maxSide = 2800): Promise<{ src: string; w: number; h: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
    const nw = img.naturalWidth || 1000;
    const nh = img.naturalHeight || 1000;
    let scale = isSvg ? maxSide / Math.max(nw, nh) : Math.min(1, maxSide / Math.max(nw, nh));
    scale = Math.min(scale, Math.sqrt(SAFE_PIXELS / (nw * nh)));
    const w = Math.max(1, Math.round(nw * scale));
    const h = Math.max(1, Math.round(nh * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, w, h);
    const keepAlpha = isSvg || file.type === "image/png" || file.type === "image/webp" || file.type === "image/gif";
    return { src: canvas.toDataURL(keepAlpha ? "image/png" : "image/jpeg", 0.92), w, h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export async function fetchBytes(src: string): Promise<Uint8Array> {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`파일을 불러오지 못했습니다: ${src}`);
  return new Uint8Array(await res.arrayBuffer());
}

/** Prefix on every downloaded file name. */
export const FILE_PREFIX = "[협조적블루]";

export function download(href: string, filename: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = FILE_PREFIX + filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function safeFileName(s: string, fallback: string) {
  return s.replace(/[〈〉<>:/\\?*"|\n]/g, " ").replace(/\s+/g, " ").trim() || fallback;
}
