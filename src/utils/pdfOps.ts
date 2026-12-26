import type {
  Annotation,
  DocumentSnapshot,
  PageNumberConfig,
  PdfPageItem,
} from '../types/pdf';

export interface HistoryState {
  past: DocumentSnapshot[];
  present: DocumentSnapshot;
  future: DocumentSnapshot[];
}

export const MAX_HISTORY = 50;

export function createId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function normalizeRotation(deg: number): number {
  const mod = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  return mod;
}

export function getDisplayedPageSize(page: Pick<PdfPageItem, 'widthPt' | 'heightPt' | 'rotation'>): {
  width: number;
  height: number;
} {
  const rot = normalizeRotation(page.rotation);
  if (rot === 90 || rot === 270) {
    return { width: page.heightPt, height: page.widthPt };
  }
  return { width: page.widthPt, height: page.heightPt };
}

export function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function hexToRgbNormalized(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return { r: clamp(r, 0, 1), g: clamp(g, 0, 1), b: clamp(b, 0, 1) };
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return { r: clamp(r, 0, 1), g: clamp(g, 0, 1), b: clamp(b, 0, 1) };
  }
  return { r: 0, g: 0, b: 0 };
}

export function isWinAnsiSafe(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 10 || code === 13 || code === 9) continue;
    // Basic printable ASCII + Latin-1 subset supported safely by standard PDF fonts
    if (code < 0x20 || (code > 0x7e && code < 0xa0) || code > 0xff) {
      return false;
    }
  }
  return true;
}

export function sanitizeFilename(name: string, ext = 'pdf'): string {
  const trimmed = name.trim().replace(/\.pdf$/i, '');
  const safe = trimmed.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '_').replace(/\s+/g, ' ').trim();
  const base = safe.length > 0 ? safe : 'document';
  return `${base}.${ext}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

/**
 * Parse page range strings like "1-3, 5, 7-8" into sorted unique 0-based page indices.
 */
export function parsePageRanges(input: string, totalPages: number): number[] {
  if (totalPages <= 0) return [];
  const trimmed = input.trim();
  if (!trimmed) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const result = new Set<number>();
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const a = parseInt(rangeMatch[1], 10);
      const b = parseInt(rangeMatch[2], 10);
      const start = Math.max(1, Math.min(a, b));
      const end = Math.min(totalPages, Math.max(a, b));
      for (let p = start; p <= end; p++) {
        result.add(p - 1);
      }
      continue;
    }
    const singleMatch = part.match(/^(\d+)$/);
    if (singleMatch) {
      const p = parseInt(singleMatch[1], 10);
      if (p >= 1 && p <= totalPages) {
        result.add(p - 1);
      }
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

export function formatPageNumberLabel(
  pageIndex: number,
  totalPages: number,
  config: Pick<PageNumberConfig, 'format' | 'startAt'> & { prefix?: string }
): string {
  const num = config.startAt + pageIndex;
  const total = config.startAt + totalPages - 1;
  const prefix = config.prefix ? `${config.prefix} ` : '';
  switch (config.format) {
    case 'of':
      return `${prefix}${num} / ${total}`;
    case 'dash':
      return `${prefix}- ${num} -`;
    case 'number':
    default:
      return `${prefix}${num}`;
  }
}

export function containsBengali(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

/**
 * Split totalPages into contiguous index chunks of size chunkSize (e.g. every 2 pages).
 */
export function computeSplitChunks(totalPages: number, chunkSize: number): number[][] {
  if (totalPages <= 0) return [];
  const size = Math.max(1, Math.floor(chunkSize));
  const chunks: number[][] = [];
  for (let start = 0; start < totalPages; start += size) {
    const group: number[] = [];
    for (let i = start; i < Math.min(totalPages, start + size); i++) {
      group.push(i);
    }
    chunks.push(group);
  }
  return chunks;
}

/**
 * Compute visible cropped box in points given displayed page dimensions and crop insets.
 */
export function computeCroppedBoxPt(
  dispW: number,
  dispH: number,
  crop?: { top: number; right: number; bottom: number; left: number }
): { x: number; y: number; width: number; height: number } {
  if (!crop) return { x: 0, y: 0, width: dispW, height: dispH };
  const l = clamp(crop.left, 0, 0.4);
  const r = clamp(crop.right, 0, 0.4);
  const t = clamp(crop.top, 0, 0.4);
  const b = clamp(crop.bottom, 0, 0.4);
  const x = l * dispW;
  const y = b * dispH; // PDF bottom-left origin
  const width = Math.max(40, dispW * (1 - l - r));
  const height = Math.max(40, dispH * (1 - t - b));
  return { x, y, width, height };
}

/**
 * Move an annotation one step forward or backward in z-order.
 */
export function reorderAnnotationLayer(
  annotations: Annotation[],
  id: string,
  direction: 'front' | 'back'
): Annotation[] {
  const idx = annotations.findIndex((a) => a.id === id);
  if (idx === -1) return annotations;
  const next = [...annotations];
  const [item] = next.splice(idx, 1);
  if (direction === 'front') next.push(item);
  else next.unshift(item);
  return next;
}

export function reorderPages(pages: PdfPageItem[], fromIndex: number, toIndex: number): PdfPageItem[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= pages.length ||
    toIndex >= pages.length ||
    fromIndex === toIndex
  ) {
    return pages;
  }
  const next = [...pages];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function rotatePageBy(pages: PdfPageItem[], pageId: string, deltaDeg: number): PdfPageItem[] {
  return pages.map((page) =>
    page.id === pageId ? { ...page, rotation: normalizeRotation(page.rotation + deltaDeg) } : page
  );
}

export function duplicatePageItem(
  pages: PdfPageItem[],
  annotations: Annotation[],
  pageId: string
): { pages: PdfPageItem[]; annotations: Annotation[]; newPageId: string | null } {
  const idx = pages.findIndex((p) => p.id === pageId);
  if (idx === -1) return { pages, annotations, newPageId: null };
  const orig = pages[idx];
  const newPageId = createId('page');
  const copy: PdfPageItem = { ...orig, id: newPageId };
  const nextPages = [...pages.slice(0, idx + 1), copy, ...pages.slice(idx + 1)];
  const copiedAnnotations: Annotation[] = annotations
    .filter((a) => a.pageId === pageId)
    .map((a) => ({ ...a, id: createId('ann'), pageId: newPageId }));
  return {
    pages: nextPages,
    annotations: [...annotations, ...copiedAnnotations],
    newPageId,
  };
}

export function deletePageItem(
  pages: PdfPageItem[],
  annotations: Annotation[],
  pageId: string
): { pages: PdfPageItem[]; annotations: Annotation[] } {
  if (pages.length <= 1) return { pages, annotations };
  return {
    pages: pages.filter((p) => p.id !== pageId),
    annotations: annotations.filter((a) => a.pageId !== pageId),
  };
}

export function pushHistory(history: HistoryState, next: DocumentSnapshot): HistoryState {
  const past = [...history.past, history.present].slice(-MAX_HISTORY);
  return {
    past,
    present: next,
    future: [],
  };
}

export function undoHistory(history: HistoryState): HistoryState {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  const past = history.past.slice(0, -1);
  return {
    past,
    present: previous,
    future: [history.present, ...history.future].slice(0, MAX_HISTORY),
  };
}

export function redoHistory(history: HistoryState): HistoryState {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  const future = history.future.slice(1);
  return {
    past: [...history.past, history.present].slice(-MAX_HISTORY),
    present: next,
    future,
  };
}

/**
 * Compute bounding box for a freehand stroke in normalized [0..1] space.
 */
export function computeStrokeBounds(points: Array<{ x: number; y: number }>, pad = 0.008): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  if (points.length === 0) return { x: 0, y: 0, w: 0.01, h: 0.01 };
  let minX = points[0].x;
  let maxX = points[0].x;
  let minY = points[0].y;
  let maxY = points[0].y;
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const x = clamp(minX - pad, 0, 1);
  const y = clamp(minY - pad, 0, 1);
  const w = clamp(maxX - minX + pad * 2, 0.01, 1 - x);
  const h = clamp(maxY - minY + pad * 2, 0.01, 1 - y);
  return { x, y, w, h };
}

/**
 * Compute arrow head wing endpoints given start and end in any coordinate space.
 */
export function computeArrowHead(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  headLength: number
): { leftX: number; leftY: number; rightX: number; rightY: number } {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const spread = Math.PI / 6;
  return {
    leftX: x2 - headLength * Math.cos(angle - spread),
    leftY: y2 - headLength * Math.sin(angle - spread),
    rightX: x2 - headLength * Math.cos(angle + spread),
    rightY: y2 - headLength * Math.sin(angle + spread),
  };
}
