import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PdfPageItem, SearchMatch, TextLineBox } from '../types/pdf';
import { getDisplayedPageSize, normalizeRotation } from './pdfOps';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

const docCache = new Map<string, Promise<pdfjsLib.PDFDocumentProxy>>();
const thumbCache = new Map<string, string>();
const imgElementCache = new Map<string, Promise<HTMLImageElement>>();
const textLinesCache = new Map<string, TextLineBox[]>();
const activeRenderTasks = new WeakMap<HTMLCanvasElement, pdfjsLib.RenderTask>();
const renderTokenMap = new WeakMap<HTMLCanvasElement, number>();

export function getPdfJsDocument(sourceKey: string, bytes: Uint8Array): Promise<pdfjsLib.PDFDocumentProxy> {
  const existing = docCache.get(sourceKey);
  if (existing) return existing;

  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);

  const loadingTask = pdfjsLib.getDocument({
    data: copy,
    useSystemFonts: true,
  });

  const promise = loadingTask.promise.catch((err) => {
    docCache.delete(sourceKey);
    throw err;
  });

  docCache.set(sourceKey, promise);
  return promise;
}

export function clearPdfRendererCache(): void {
  docCache.forEach((p) => {
    p.then((doc) => doc.cleanup()).catch(() => {});
  });
  docCache.clear();
  thumbCache.clear();
  textLinesCache.clear();
}

export function removePdfSourceFromCache(sourceKey: string): void {
  const existing = docCache.get(sourceKey);
  if (existing) {
    existing.then((doc) => doc.cleanup()).catch(() => {});
    docCache.delete(sourceKey);
  }
  for (const key of thumbCache.keys()) {
    if (key.startsWith(`${sourceKey}:`)) thumbCache.delete(key);
  }
  for (const key of textLinesCache.keys()) {
    if (key.startsWith(`${sourceKey}:`)) textLinesCache.delete(key);
  }
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  const cached = imgElementCache.get(dataUrl);
  if (cached) return cached;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  });
  imgElementCache.set(dataUrl, p);
  return p;
}

export async function renderPageToCanvas(
  item: PdfPageItem,
  sources: Map<string, Uint8Array>,
  canvas: HTMLCanvasElement,
  scale: number,
  dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1
): Promise<void> {
  const token = (renderTokenMap.get(canvas) ?? 0) + 1;
  renderTokenMap.set(canvas, token);

  const prevTask = activeRenderTasks.get(canvas);
  if (prevTask) {
    try {
      prevTask.cancel();
    } catch {
      // ignore cancellation race
    }
    activeRenderTasks.delete(canvas);
  }

  const isStale = () => renderTokenMap.get(canvas) !== token;

  const { width: dispW, height: dispH } = getDisplayedPageSize(item);
  const cssW = Math.max(1, Math.round(dispW * scale));
  const cssH = Math.max(1, Math.round(dispH * scale));
  const pixelW = Math.max(1, Math.round(cssW * dpr));
  const pixelH = Math.max(1, Math.round(cssH * dpr));

  const applyCanvasSize = () => {
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
  };

  if (item.kind === 'blank') {
    applyCanvasSize();
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pixelW, pixelH);
    return;
  }

  if (item.kind === 'image' && item.imageDataUrl) {
    const img = await loadImage(item.imageDataUrl);
    if (isStale()) return;
    applyCanvasSize();
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pixelW, pixelH);
    ctx.restore();
    const rot = normalizeRotation(item.rotation);
    ctx.save();
    ctx.scale(dpr * scale, dpr * scale);
    ctx.translate(dispW / 2, dispH / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, -item.widthPt / 2, -item.heightPt / 2, item.widthPt, item.heightPt);
    ctx.restore();
    return;
  }

  if (item.kind === 'pdf' && item.sourceKey && typeof item.sourcePageIndex === 'number') {
    const bytes = sources.get(item.sourceKey);
    if (!bytes) return;
    const doc = await getPdfJsDocument(item.sourceKey, bytes);
    if (isStale()) return;
    const page = await doc.getPage(item.sourcePageIndex + 1);
    if (isStale()) return;

    applyCanvasSize();
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pixelW, pixelH);
    ctx.restore();

    const baseRot = normalizeRotation(page.rotate || 0);
    const finalRot = normalizeRotation(baseRot + item.rotation);
    const viewport = page.getViewport({ scale: scale * dpr, rotation: finalRot });

    const task = page.render({
      canvas,
      canvasContext: ctx,
      viewport,
      background: 'rgb(255,255,255)',
    });
    activeRenderTasks.set(canvas, task);
    try {
      await task.promise;
    } catch (err) {
      if ((err as { name?: string })?.name !== 'RenderingCancelledException') {
        throw err;
      }
    } finally {
      if (activeRenderTasks.get(canvas) === task) {
        activeRenderTasks.delete(canvas);
      }
    }
  }
}

export async function renderPageThumbnail(
  item: PdfPageItem,
  sources: Map<string, Uint8Array>,
  targetWidth = 180
): Promise<string> {
  const key = `${item.sourceKey ?? item.kind}:${item.sourcePageIndex ?? item.id}:${normalizeRotation(item.rotation)}:${targetWidth}`;
  const cached = thumbCache.get(key);
  if (cached) return cached;

  const { width: dispW } = getDisplayedPageSize(item);
  const scale = targetWidth / Math.max(1, dispW);
  const canvas = document.createElement('canvas');
  await renderPageToCanvas(item, sources, canvas, scale, 1);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
  thumbCache.set(key, dataUrl);
  return dataUrl;
}

/**
 * Extract clickable normalized text boxes from a PDF page for in-place editing and search.
 */
export async function extractPageTextLines(
  item: PdfPageItem,
  sources: Map<string, Uint8Array>
): Promise<TextLineBox[]> {
  if (item.kind !== 'pdf' || !item.sourceKey || typeof item.sourcePageIndex !== 'number') {
    return [];
  }
  const cacheKey = `${item.sourceKey}:${item.sourcePageIndex}:${normalizeRotation(item.rotation)}`;
  const cached = textLinesCache.get(cacheKey);
  if (cached) return cached;

  const bytes = sources.get(item.sourceKey);
  if (!bytes) return [];

  const doc = await getPdfJsDocument(item.sourceKey, bytes);
  const page = await doc.getPage(item.sourcePageIndex + 1);
  const baseRot = normalizeRotation(page.rotate || 0);
  const finalRot = normalizeRotation(baseRot + item.rotation);
  const viewport = page.getViewport({ scale: 1, rotation: finalRot });
  const textContent = await page.getTextContent();

  const items: Array<{
    str: string;
    x: number;
    y: number;
    baselineY: number;
    w: number;
    h: number;
    fontSize: number;
  }> = [];

  for (const raw of textContent.items) {
    if (!('str' in raw) || !raw.str || !raw.str.trim()) continue;
    const tx = pdfjsLib.Util.transform(viewport.transform, raw.transform);
    const fontHeight = Math.max(6, Math.hypot(tx[2], tx[3]) || Math.abs(raw.height) || 12);
    const x = tx[4];
    const baselineY = tx[5];
    const y = baselineY - fontHeight;
    const w = Math.max(6, raw.width || raw.str.length * fontHeight * 0.5);
    items.push({
      str: raw.str,
      x: x / viewport.width,
      y: y / viewport.height,
      baselineY: baselineY / viewport.height,
      w: w / viewport.width,
      h: (fontHeight * 1.25) / viewport.height,
      fontSize: Math.round(fontHeight),
    });
  }

  // Group items that sit on the same horizontal baseline into clean editable lines
  items.sort((a, b) => a.baselineY - b.baselineY || a.x - b.x);
  const lines: TextLineBox[] = [];
  let prevBaseline = -1;
  let prevFontPx = 0;
  for (const part of items) {
    const prev = lines[lines.length - 1];
    const gap = prev ? part.x - (prev.x + prev.w) : Infinity;
    const baselineDiff = prev ? Math.abs(prevBaseline - part.baselineY) : Infinity;
    const tolerance = prev ? Math.min(prevFontPx, part.h) * 0.35 : 0;
    const sameLine = prev && baselineDiff <= tolerance && gap >= -0.015 && gap < 0.08;
    if (sameLine) {
      prev.text = gap > 0.002 ? `${prev.text} ${part.str}` : `${prev.text}${part.str}`;
      const right = Math.max(prev.x + prev.w, part.x + part.w);
      prev.w = right - prev.x;
      prev.h = Math.max(prev.h, part.h);
      prev.fontSizePt = Math.max(prev.fontSizePt, part.fontSize);
      prevBaseline = Math.max(prevBaseline, part.baselineY);
      prevFontPx = Math.max(prevFontPx, part.h);
    } else {
      lines.push({
        id: `ln_${lines.length}`,
        text: part.str,
        x: Math.max(0, part.x),
        y: Math.max(0, part.y),
        w: Math.min(1, part.w),
        h: Math.min(0.2, part.h),
        fontSizePt: part.fontSize,
      });
      prevBaseline = part.baselineY;
      prevFontPx = part.h;
    }
  }

  textLinesCache.set(cacheKey, lines);
  return lines;
}

/**
 * Search across all pages in the document and return normalized highlight boxes.
 */
export async function searchDocumentText(
  pages: PdfPageItem[],
  sources: Map<string, Uint8Array>,
  query: string
): Promise<SearchMatch[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches: SearchMatch[] = [];
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const lines = await extractPageTextLines(page, sources);
    for (const ln of lines) {
      if (ln.text.toLowerCase().includes(q)) {
        matches.push({
          pageId: page.id,
          pageIndex: i,
          snippet: ln.text,
          x: ln.x,
          y: ln.y,
          w: ln.w,
          h: ln.h,
        });
      }
    }
  }
  return matches;
}

/**
 * Extract readable plain text per page (for Table View previews & PDF to Text/Markdown/HTML).
 */
export async function extractDocumentTextByPage(
  pages: PdfPageItem[],
  sources: Map<string, Uint8Array>
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (const page of pages) {
    const lines = await extractPageTextLines(page, sources);
    map.set(page.id, lines.map((l) => l.text).join('\n'));
  }
  return map;
}
