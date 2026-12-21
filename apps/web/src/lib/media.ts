// 端末内だけで扱う画像処理。サーバー送信・保存・カメラロールへの書き込みはしない。

export const MAX_SIDE = 2048; // 比較用に縮小（メモリ節約・EXIF除去を兼ねる）
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export async function startCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
}

export function stopStream(s: MediaStream | null | undefined) {
  s?.getTracks().forEach((t) => t.stop());
}

function toBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.92));
}

function drawScaled(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const k = Math.min(1, MAX_SIDE / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export async function captureFrame(video: HTMLVideoElement): Promise<{ blob: Blob; canvas: HTMLCanvasElement }> {
  const c = drawScaled(video, video.videoWidth, video.videoHeight);
  return { blob: await toBlob(c), canvas: c };
}

/** 端末の画像ファイルを読み込み、再エンコード（EXIF等のメタデータを落とす）。 */
export async function loadFile(file: File): Promise<{ blob: Blob; canvas: HTMLCanvasElement }> {
  if (file.size > MAX_FILE_BYTES) throw new Error("too_large");
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) && file.type !== "") throw new Error("type");
  const bmp = await createImageBitmap(file).catch(() => { throw new Error("decode"); });
  if (bmp.width * bmp.height > 50_000_000) { bmp.close(); throw new Error("too_large"); }
  const c = drawScaled(bmp, bmp.width, bmp.height);
  bmp.close();
  return { blob: await toBlob(c), canvas: c };
}

export function wipeCanvas(c: HTMLCanvasElement | null | undefined) {
  if (!c) return;
  c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  c.width = 0;
  c.height = 0;
}

export type QualityFlag = "low_light" | "overexposed" | "blur" | "color_cast";

/** 再撮影の案内のための簡易チェック（診断ではない・画像は補正しない）。 */
export function checkQuality(src: HTMLCanvasElement): QualityFlag[] {
  const W = 160;
  const H = Math.max(1, Math.round((src.height / src.width) * W));
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const g = new Float32Array(W * H);
  let sum = 0, r = 0, gr = 0, b = 0, hi = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    g[p] = y; sum += y; r += d[i]; gr += d[i + 1]; b += d[i + 2];
    if (y > 245) hi++;
  }
  const n = W * H;
  const mean = sum / n;
  let lap = 0, lapSq = 0, m = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const p = y * W + x;
    const v = 4 * g[p] - g[p - 1] - g[p + 1] - g[p - W] - g[p + W];
    lap += v; lapSq += v * v; m++;
  }
  const variance = lapSq / m - (lap / m) ** 2;
  wipeCanvas(c);
  const flags: QualityFlag[] = [];
  if (mean < 55) flags.push("low_light");
  if (hi / n > 0.25) flags.push("overexposed");
  if (variance < 60) flags.push("blur");
  const avg = (r + gr + b) / 3 / n;
  const dev = Math.max(Math.abs(r / n - avg), Math.abs(gr / n - avg), Math.abs(b / n - avg));
  if (avg > 30 && dev / avg > 0.35) flags.push("color_cast");
  return flags;
}

export const QUALITY_TEXT: Record<QualityFlag, string> = {
  low_light: "暗く写っています。明るい場所で撮り直すと比較しやすくなります。",
  overexposed: "白飛びしています。光の反射を避けて撮り直してください。",
  blur: "ぼやけている可能性があります。ピントを合わせて撮り直してください。",
  color_cast: "色が偏っています。照明の色で見え方が変わります。",
};

/** 指定範囲を切り抜いた新しい画像を作る（元画像は呼び出し側で破棄する）。 */
export async function cropCanvas(src: HTMLCanvasElement, r: { x: number; y: number; w: number; h: number }): Promise<{ blob: Blob; canvas: HTMLCanvasElement }> {
  const c = document.createElement("canvas");
  c.width = Math.round(r.w);
  c.height = Math.round(r.h);
  c.getContext("2d")!.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return { blob: await toBlob(c), canvas: c };
}
