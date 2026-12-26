import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFFont,
  PDFPage,
  PDFTextField,
  StandardFonts,
  degrees,
  rgb,
} from 'pdf-lib';
import type {
  Annotation,
  CheckboxAnnotation,
  DocumentMetadata,
  DocumentSnapshot,
  DrawAnnotation,
  FontFamilyKey,
  ImageAnnotation,
  NupOptions,
  PageNumberConfig,
  PdfFormField,
  PdfPageItem,
  ShapeAnnotation,
  StampAnnotation,
  TextAnnotation,
  WatermarkConfig,
  WhiteoutAnnotation,
} from '../types/pdf';
import {
  clamp,
  computeArrowHead,
  computeCroppedBoxPt,
  computeNupCellRects,
  computeNupGrid,
  computeNupSheetSizePt,
  containsBengali,
  fitRectContain,
  formatPageNumberLabel,
  getDisplayedPageSize,
  hexToRgbNormalized,
  isWinAnsiSafe,
  normalizeRotation,
} from './pdfOps';

export const A4_PT = { width: 595.28, height: 841.89 };
export const LETTER_PT = { width: 612, height: 792 };

export const DEFAULT_WATERMARK: WatermarkConfig = {
  enabled: false,
  mode: 'text',
  text: 'CONFIDENTIAL',
  color: '#DC2626',
  opacity: 0.18,
  fontSize: 52,
  rotation: -35,
  layout: 'center',
};

export const DEFAULT_PAGE_NUMBERS: PageNumberConfig = {
  enabled: false,
  position: 'bottom-center',
  format: 'of',
  prefix: '',
  skipFirst: false,
  startAt: 1,
  fontSize: 10,
  color: '#475569',
};

export const DEFAULT_METADATA: DocumentMetadata = {
  title: '',
  author: '',
  subject: '',
  keywords: '',
};

/**
 * Create a clean blank PDF with the requested page count and size.
 */
export async function createBlankPdfBytes(
  widthPt = A4_PT.width,
  heightPt = A4_PT.height,
  pageCount = 1
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    doc.addPage([widthPt, heightPt]);
  }
  return doc.save();
}

/**
 * Create a clean, realistic 3-page sample PDF so users can explore editing immediately.
 */
export async function createSamplePdfBytes(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Quarterly Project Brief');
  doc.setAuthor('Folio Studio');
  doc.setSubject('Sample Editable PDF');

  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const helvBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  const ink = rgb(0.07, 0.08, 0.11);
  const muted = rgb(0.39, 0.43, 0.5);
  const line = rgb(0.87, 0.89, 0.92);
  const accent = rgb(0.145, 0.388, 0.922);
  const softBg = rgb(0.965, 0.972, 0.985);

  // Page 1: Executive Summary
  const p1 = doc.addPage([A4_PT.width, A4_PT.height]);
  p1.drawRectangle({ x: 0, y: A4_PT.height - 8, width: A4_PT.width, height: 8, color: accent });
  p1.drawText('PROJECT BRIEF', { x: 52, y: 760, size: 10, font: helvBold, color: accent });
  p1.drawText('Q4 Product Launch Plan', { x: 52, y: 726, size: 28, font: helvBold, color: ink });
  p1.drawText('Prepared for Design & Engineering Teams  |  October 2026', {
    x: 52,
    y: 702,
    size: 11,
    font: helv,
    color: muted,
  });
  p1.drawLine({ start: { x: 52, y: 682 }, end: { x: 543, y: 682 }, thickness: 1, color: line });

  p1.drawText('1. Overview', { x: 52, y: 644, size: 14, font: helvBold, color: ink });
  const body1 = [
    'This document outlines key milestones, deliverables, and budget allocations',
    'for the upcoming Q4 launch. All teams should review assigned sections and',
    'confirm readiness prior to the final sign-off review.',
  ];
  body1.forEach((txt, i) => {
    p1.drawText(txt, { x: 52, y: 620 - i * 17, size: 11, font: helv, color: ink });
  });

  // Summary metric boxes
  const cards = [
    { label: 'TOTAL BUDGET', value: '$148,500' },
    { label: 'MILESTONES', value: '12 Items' },
    { label: 'TARGET DATE', value: 'Dec 15, 2026' },
  ];
  cards.forEach((c, idx) => {
    const cx = 52 + idx * 170;
    p1.drawRectangle({ x: cx, y: 500, width: 154, height: 64, color: softBg, borderColor: line, borderWidth: 1 });
    p1.drawText(c.label, { x: cx + 14, y: 542, size: 8, font: helvBold, color: muted });
    p1.drawText(c.value, { x: cx + 14, y: 518, size: 16, font: helvBold, color: ink });
  });

  p1.drawText('2. Key Objectives', { x: 52, y: 454, size: 14, font: helvBold, color: ink });
  const bullets = [
    '- Reduce onboarding completion time by 35% across desktop and mobile.',
    '- Ship collaborative PDF export with embedded vector annotations.',
    '- Complete accessibility verification and zero-defect QA sweep.',
    '- Publish customer documentation and release checklist by week 10.',
  ];
  bullets.forEach((txt, i) => {
    p1.drawText(txt, { x: 58, y: 428 - i * 22, size: 11, font: helv, color: ink });
  });

  p1.drawLine({ start: { x: 52, y: 260 }, end: { x: 543, y: 260 }, thickness: 1, color: line });
  p1.drawText('3. Approval Sign-Off', { x: 52, y: 228, size: 14, font: helvBold, color: ink });
  p1.drawText('Use the Signature tool to sign below and apply the APPROVED stamp.', {
    x: 52,
    y: 204,
    size: 10.5,
    font: helv,
    color: muted,
  });

  p1.drawLine({ start: { x: 52, y: 120 }, end: { x: 260, y: 120 }, thickness: 1, color: ink });
  p1.drawText('Authorized Signature', { x: 52, y: 104, size: 9, font: helv, color: muted });

  p1.drawLine({ start: { x: 335, y: 120 }, end: { x: 543, y: 120 }, thickness: 1, color: ink });
  p1.drawText('Date', { x: 335, y: 104, size: 9, font: helv, color: muted });

  // Page 2: Budget Table
  const p2 = doc.addPage([A4_PT.width, A4_PT.height]);
  p2.drawText('BUDGET BREAKDOWN', { x: 52, y: 760, size: 10, font: helvBold, color: accent });
  p2.drawText('Line Item Allocation', { x: 52, y: 728, size: 24, font: helvBold, color: ink });
  p2.drawLine({ start: { x: 52, y: 706 }, end: { x: 543, y: 706 }, thickness: 1, color: line });

  p2.drawRectangle({ x: 52, y: 656, width: 491, height: 30, color: softBg });
  p2.drawText('Category', { x: 66, y: 667, size: 9.5, font: helvBold, color: muted });
  p2.drawText('Owner', { x: 256, y: 667, size: 9.5, font: helvBold, color: muted });
  p2.drawText('Status', { x: 374, y: 667, size: 9.5, font: helvBold, color: muted });
  p2.drawText('Amount', { x: 472, y: 667, size: 9.5, font: helvBold, color: muted });

  const rows = [
    ['Core Engineering', 'Platform Team', 'Approved', '$62,000'],
    ['Design System & UI', 'Product Design', 'Approved', '$28,500'],
    ['Infrastructure & CDN', 'DevOps', 'Review', '$19,000'],
    ['QA & Security Audit', 'Quality Lab', 'Pending', '$16,000'],
    ['Launch Communications', 'Marketing', 'Draft', '$14,500'],
    ['Contingency Reserve', 'Finance', 'Locked', '$8,500'],
  ];

  rows.forEach((row, i) => {
    const ry = 626 - i * 40;
    p2.drawText(row[0], { x: 66, y: ry, size: 10.5, font: helvBold, color: ink });
    p2.drawText(row[1], { x: 256, y: ry, size: 10.5, font: helv, color: muted });
    p2.drawText(row[2], { x: 374, y: ry, size: 10.5, font: helv, color: ink });
    p2.drawText(row[3], { x: 472, y: ry, size: 10.5, font: mono, color: ink });
    p2.drawLine({ start: { x: 52, y: ry - 14 }, end: { x: 543, y: ry - 14 }, thickness: 0.75, color: line });
  });

  p2.drawText('Total Allocation', { x: 356, y: 364, size: 11, font: helvBold, color: ink });
  p2.drawText('$148,500', { x: 468, y: 364, size: 12, font: mono, color: accent });

  // Simple clean bar chart
  p2.drawText('Allocation Share', { x: 52, y: 310, size: 13, font: helvBold, color: ink });
  const bars = [
    { label: 'Eng', pct: 0.42 },
    { label: 'Design', pct: 0.19 },
    { label: 'Infra', pct: 0.13 },
    { label: 'QA', pct: 0.11 },
    { label: 'Mktg', pct: 0.1 },
    { label: 'Resv', pct: 0.05 },
  ];
  bars.forEach((b, i) => {
    const bx = 56 + i * 80;
    const bh = b.pct * 260;
    p2.drawRectangle({ x: bx, y: 150, width: 48, height: 120, color: softBg });
    p2.drawRectangle({ x: bx, y: 150, width: 48, height: bh, color: i === 0 ? accent : rgb(0.32, 0.51, 0.94) });
    p2.drawText(`${Math.round(b.pct * 100)}%`, { x: bx + 11, y: 156 + bh, size: 9, font: mono, color: ink });
    p2.drawText(b.label, { x: bx + 8, y: 130, size: 9.5, font: helv, color: muted });
  });

  // Page 3: Schedule & Notes
  const p3 = doc.addPage([A4_PT.width, A4_PT.height]);
  p3.drawText('DELIVERY SCHEDULE', { x: 52, y: 760, size: 10, font: helvBold, color: accent });
  p3.drawText('Release Timeline', { x: 52, y: 728, size: 24, font: helvBold, color: ink });
  p3.drawLine({ start: { x: 52, y: 706 }, end: { x: 543, y: 706 }, thickness: 1, color: line });

  const phases = [
    { week: 'Week 1 - 3', title: 'Architecture & Core Editing', note: 'Finalize canvas pipeline, undo stack, and page controls.' },
    { week: 'Week 4 - 6', title: 'Annotations & Signing', note: 'Complete freehand ink, highlights, stamps, and vector shapes.' },
    { week: 'Week 7 - 9', title: 'Organize, Merge & Export', note: 'Add drag reorder, split ranges, watermarks, and compression.' },
    { week: 'Week 10 - 12', title: 'QA, Docs & Launch', note: 'Performance benchmark, accessibility review, and rollout.' },
  ];
  phases.forEach((ph, i) => {
    const py = 650 - i * 86;
    p3.drawRectangle({ x: 52, y: py - 38, width: 491, height: 64, color: softBg, borderColor: line, borderWidth: 1 });
    p3.drawText(ph.week, { x: 70, y: py + 4, size: 9, font: mono, color: accent });
    p3.drawText(ph.title, { x: 70, y: py - 14, size: 12, font: helvBold, color: ink });
    p3.drawText(ph.note, { x: 70, y: py - 30, size: 9.5, font: helv, color: muted });
  });

  p3.drawText('Reviewer Notes', { x: 52, y: 274, size: 13, font: helvBold, color: ink });
  p3.drawRectangle({ x: 52, y: 92, width: 491, height: 168, borderColor: line, borderWidth: 1, color: rgb(1, 1, 1) });
  for (let i = 1; i <= 5; i++) {
    const ly = 260 - i * 28;
    p3.drawLine({ start: { x: 66, y: ly }, end: { x: 529, y: ly }, thickness: 0.5, color: rgb(0.92, 0.93, 0.95) });
  }

  return doc.save();
}

function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mime: string } {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { bytes, mime };
}

/**
 * Convert an arbitrary browser image dataUrl (e.g. webp, svg, png, jpeg) into a clean PNG dataUrl
 * when pdf-lib doesn't natively embed the format.
 */
async function ensureEmbeddableImage(
  pdfDoc: PDFDocument,
  dataUrl: string
) {
  const { bytes, mime } = dataUrlToBytes(dataUrl);
  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    return pdfDoc.embedJpg(bytes);
  }
  if (mime === 'image/png') {
    return pdfDoc.embedPng(bytes);
  }
  // Fallback for browser canvas conversion
  if (typeof document !== 'undefined') {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = dataUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 100;
    canvas.height = img.naturalHeight || 100;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0);
      const pngUrl = canvas.toDataURL('image/png');
      return pdfDoc.embedPng(dataUrlToBytes(pngUrl).bytes);
    }
  }
  return pdfDoc.embedPng(bytes);
}

/**
 * Rasterize a Unicode text box (e.g. Bangla, Arabic, emoji) to a crisp PNG dataUrl
 * so pdf-lib can embed it without WinAnsi encoding errors.
 */
function renderTextToPngDataUrl(
  ann: TextAnnotation,
  widthPt: number,
  heightPt: number
): string | null {
  if (typeof document === 'undefined') return null;
  const scale = 3;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(16, Math.ceil(widthPt * scale));
  canvas.height = Math.max(16, Math.ceil(heightPt * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);

  if (ann.backgroundColor) {
    ctx.fillStyle = ann.backgroundColor;
    ctx.fillRect(0, 0, widthPt, heightPt);
  }

  const useBengali = ann.fontFamily === 'bengali' || containsBengali(ann.text);
  const fontFam = useBengali
    ? '"Noto Sans Bengali", "DM Sans", system-ui, sans-serif'
    : ann.fontFamily === 'serif'
      ? 'Georgia, serif'
      : ann.fontFamily === 'mono'
        ? '"JetBrains Mono", ui-monospace, monospace'
        : '"DM Sans", "Noto Sans Bengali", system-ui, sans-serif';
  const weight = ann.bold ? '700' : '400';
  const style = ann.italic ? 'italic' : 'normal';
  ctx.font = `${style} ${weight} ${ann.fontSize}px ${fontFam}`;
  ctx.fillStyle = ann.color;
  ctx.globalAlpha = clamp(ann.opacity, 0, 1);
  ctx.textBaseline = 'top';

  const padX = 4;
  const padY = 3;
  const maxWidth = Math.max(10, widthPt - padX * 2);
  const lineHeight = ann.fontSize * (useBengali ? 1.4 : 1.28);

  const paragraphs = ann.text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }

  ctx.textAlign = ann.align;
  const tx = ann.align === 'center' ? widthPt / 2 : ann.align === 'right' ? widthPt - padX : padX;
  lines.forEach((line, idx) => {
    ctx.fillText(line, tx, padY + idx * lineHeight);
  });

  return canvas.toDataURL('image/png');
}

function renderUnicodeLabelToPng(
  text: string,
  fontSize: number,
  color: string,
  opacity: number
): { dataUrl: string; widthPt: number; heightPt: number } | null {
  if (typeof document === 'undefined') return null;
  const scale = 3;
  const probe = document.createElement('canvas');
  const pCtx = probe.getContext('2d');
  if (!pCtx) return null;
  const fontStr = `700 ${fontSize}px "Noto Sans Bengali", "DM Sans", system-ui, sans-serif`;
  pCtx.font = fontStr;
  const metrics = pCtx.measureText(text);
  const widthPt = Math.max(20, Math.ceil(metrics.width + 16));
  const heightPt = Math.max(16, Math.ceil(fontSize * 1.55));

  const canvas = document.createElement('canvas');
  canvas.width = widthPt * scale;
  canvas.height = heightPt * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  ctx.font = fontStr;
  ctx.fillStyle = color;
  ctx.globalAlpha = clamp(opacity, 0, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, widthPt / 2, heightPt / 2);
  return { dataUrl: canvas.toDataURL('image/png'), widthPt, heightPt };
}

function getFont(
  fonts: Record<string, PDFFont>,
  family: FontFamilyKey,
  bold: boolean,
  italic: boolean
): PDFFont {
  if (family === 'serif') {
    if (bold && italic) return fonts.timesBoldItalic;
    if (bold) return fonts.timesBold;
    if (italic) return fonts.timesItalic;
    return fonts.times;
  }
  if (family === 'mono') {
    if (bold && italic) return fonts.courierBoldItalic;
    if (bold) return fonts.courierBold;
    if (italic) return fonts.courierItalic;
    return fonts.courier;
  }
  if (bold && italic) return fonts.helvBoldItalic;
  if (bold) return fonts.helvBold;
  if (italic) return fonts.helvItalic;
  return fonts.helv;
}

/**
 * Draw annotations onto a newly created PDFPage matching displayed dimensions.
 */
async function drawAnnotationOnPdfPage(
  pdfDoc: PDFDocument,
  page: PDFPage,
  ann: Annotation,
  dispW: number,
  dispH: number,
  fonts: Record<string, PDFFont>
): Promise<void> {
  const x = ann.x * dispW;
  const yTop = ann.y * dispH;
  const w = ann.w * dispW;
  const h = ann.h * dispH;
  // Convert top-left origin to PDF bottom-left origin
  const yBottom = dispH - yTop - h;
  const opacity = clamp(ann.opacity ?? 1, 0, 1);

  if (ann.type === 'whiteout' || ann.type === 'redact') {
    const a = ann as WhiteoutAnnotation;
    const defaultFill = ann.type === 'redact' ? '#000000' : '#FFFFFF';
    const c = hexToRgbNormalized(a.fillColor || defaultFill);
    page.drawRectangle({
      x,
      y: yBottom,
      width: w,
      height: h,
      color: rgb(c.r, c.g, c.b),
      opacity: 1,
    });
    return;
  }

  if (ann.type === 'text') {
    const a = ann as TextAnnotation;
    if (!a.text && !a.backgroundColor) return;

    // Use high-DPI canvas image fallback for Bengali font or non-WinAnsi Unicode text
    if (a.text && (a.fontFamily === 'bengali' || !isWinAnsiSafe(a.text))) {
      const pngUrl = renderTextToPngDataUrl(a, w, h);
      if (pngUrl) {
        const img = await ensureEmbeddableImage(pdfDoc, pngUrl);
        page.drawImage(img, { x, y: yBottom, width: w, height: h, opacity: 1 });
        return;
      }
    }

    if (a.backgroundColor) {
      const bg = hexToRgbNormalized(a.backgroundColor);
      page.drawRectangle({
        x,
        y: yBottom,
        width: w,
        height: h,
        color: rgb(bg.r, bg.g, bg.b),
        opacity: 1,
      });
    }
    if (!a.text) return;

    const font = getFont(fonts, a.fontFamily, a.bold, a.italic);
    const c = hexToRgbNormalized(a.color);
    const padX = 4;
    const padY = 3;
    const maxWidth = Math.max(8, w - padX * 2);
    const lineHeight = a.fontSize * 1.28;

    const paragraphs = a.text.split(/\r?\n/);
    const lines: string[] = [];
    for (const para of paragraphs) {
      if (!para) {
        lines.push('');
        continue;
      }
      const words = para.split(' ');
      let cur = words[0];
      for (let i = 1; i < words.length; i++) {
        const candidate = `${cur} ${words[i]}`;
        if (isWinAnsiSafe(candidate) && font.widthOfTextAtSize(candidate, a.fontSize) <= maxWidth) {
          cur = candidate;
        } else {
          lines.push(cur);
          cur = words[i];
        }
      }
      lines.push(cur);
    }

    lines.forEach((line, idx) => {
      if (!line || !isWinAnsiSafe(line)) return;
      const textWidth = font.widthOfTextAtSize(line, a.fontSize);
      const tx =
        a.align === 'center'
          ? x + (w - textWidth) / 2
          : a.align === 'right'
            ? x + w - padX - textWidth
            : x + padX;
      const ty = dispH - yTop - padY - a.fontSize * 0.88 - idx * lineHeight;
      if (ty < -lineHeight) return;
      page.drawText(line, {
        x: tx,
        y: ty,
        size: a.fontSize,
        font,
        color: rgb(c.r, c.g, c.b),
        opacity,
      });
    });
    return;
  }

  if (ann.type === 'draw' || ann.type === 'highlight') {
    const a = ann as DrawAnnotation;
    if (a.points.length < 2) return;
    const c = hexToRgbNormalized(a.strokeColor);
    const alpha = a.type === 'highlight' ? Math.min(opacity, 0.35) : opacity;
    for (let i = 1; i < a.points.length; i++) {
      const p1 = a.points[i - 1];
      const p2 = a.points[i];
      page.drawLine({
        start: { x: p1.x * dispW, y: dispH - p1.y * dispH },
        end: { x: p2.x * dispW, y: dispH - p2.y * dispH },
        thickness: a.strokeWidth,
        color: rgb(c.r, c.g, c.b),
        opacity: alpha,
        lineCap: 1, // Round
      });
    }
    return;
  }

  if (ann.type === 'rect' || ann.type === 'ellipse' || ann.type === 'line' || ann.type === 'arrow') {
    const a = ann as ShapeAnnotation;
    const stroke = hexToRgbNormalized(a.strokeColor);
    const hasFill = Boolean(a.fillColor);
    const fill = hasFill ? hexToRgbNormalized(a.fillColor) : null;

    if (a.type === 'rect') {
      page.drawRectangle({
        x,
        y: yBottom,
        width: w,
        height: h,
        borderColor: rgb(stroke.r, stroke.g, stroke.b),
        borderWidth: a.strokeWidth,
        borderOpacity: opacity,
        color: fill ? rgb(fill.r, fill.g, fill.b) : undefined,
        opacity: fill ? opacity : undefined,
      });
      return;
    }

    if (a.type === 'ellipse') {
      page.drawEllipse({
        x: x + w / 2,
        y: yBottom + h / 2,
        xScale: Math.max(1, w / 2),
        yScale: Math.max(1, h / 2),
        borderColor: rgb(stroke.r, stroke.g, stroke.b),
        borderWidth: a.strokeWidth,
        borderOpacity: opacity,
        color: fill ? rgb(fill.r, fill.g, fill.b) : undefined,
        opacity: fill ? opacity : undefined,
      });
      return;
    }

    const p1 = a.start ? { x: a.start.x * dispW, y: dispH - a.start.y * dispH } : { x, y: dispH - yTop };
    const p2 = a.end ? { x: a.end.x * dispW, y: dispH - a.end.y * dispH } : { x: x + w, y: yBottom };
    page.drawLine({
      start: p1,
      end: p2,
      thickness: a.strokeWidth,
      color: rgb(stroke.r, stroke.g, stroke.b),
      opacity,
      lineCap: 1,
    });
    if (a.type === 'arrow') {
      const headLen = Math.max(8, a.strokeWidth * 4.5);
      const wing = computeArrowHead(p1.x, p1.y, p2.x, p2.y, headLen);
      page.drawLine({
        start: p2,
        end: { x: wing.leftX, y: wing.leftY },
        thickness: a.strokeWidth,
        color: rgb(stroke.r, stroke.g, stroke.b),
        opacity,
        lineCap: 1,
      });
      page.drawLine({
        start: p2,
        end: { x: wing.rightX, y: wing.rightY },
        thickness: a.strokeWidth,
        color: rgb(stroke.r, stroke.g, stroke.b),
        opacity,
        lineCap: 1,
      });
    }
    return;
  }

  if (ann.type === 'image' || ann.type === 'signature') {
    const a = ann as ImageAnnotation;
    try {
      const embedded = await ensureEmbeddableImage(pdfDoc, a.dataUrl);
      page.drawImage(embedded, {
        x,
        y: yBottom,
        width: w,
        height: h,
        opacity,
      });
    } catch {
      // Skip invalid embedded image cleanly without failing full export
    }
    return;
  }

  if (ann.type === 'stamp') {
    const a = ann as StampAnnotation;
    const c = hexToRgbNormalized(a.color);
    const label = a.label.toUpperCase();
    page.drawRectangle({
      x,
      y: yBottom,
      width: w,
      height: h,
      borderColor: rgb(c.r, c.g, c.b),
      borderWidth: 2.5,
      borderOpacity: Math.min(opacity, 0.9),
      color: rgb(1, 1, 1),
      opacity: 0.2,
    });
    const font = fonts.helvBold;
    if (isWinAnsiSafe(label)) {
      let fontSize = Math.min(h * 0.5, 22);
      const textW = font.widthOfTextAtSize(label, fontSize);
      if (textW > w * 0.86) {
        fontSize = fontSize * ((w * 0.86) / textW);
      }
      const finalW = font.widthOfTextAtSize(label, fontSize);
      page.drawText(label, {
        x: x + (w - finalW) / 2,
        y: yBottom + (h - fontSize * 0.72) / 2,
        size: fontSize,
        font,
        color: rgb(c.r, c.g, c.b),
        opacity: Math.min(opacity, 0.92),
      });
    }
    return;
  }

  if (ann.type === 'checkbox') {
    const a = ann as CheckboxAnnotation;
    const bc = hexToRgbNormalized(a.borderColor || a.color);
    const fc = hexToRgbNormalized(a.color);
    page.drawRectangle({
      x,
      y: yBottom,
      width: w,
      height: h,
      borderColor: rgb(bc.r, bc.g, bc.b),
      borderWidth: 1.5,
      borderOpacity: opacity,
      color: rgb(1, 1, 1),
      opacity: 0.9 * opacity,
    });
    if (a.checked) {
      const pad = Math.min(w, h) * 0.2;
      const strokeW = Math.max(1.5, Math.min(w, h) * 0.14);
      if (a.variant === 'cross') {
        page.drawLine({
          start: { x: x + pad, y: yBottom + pad },
          end: { x: x + w - pad, y: yBottom + h - pad },
          thickness: strokeW,
          color: rgb(fc.r, fc.g, fc.b),
          opacity,
        });
        page.drawLine({
          start: { x: x + pad, y: yBottom + h - pad },
          end: { x: x + w - pad, y: yBottom + pad },
          thickness: strokeW,
          color: rgb(fc.r, fc.g, fc.b),
          opacity,
        });
      } else if (a.variant === 'dot') {
        page.drawEllipse({
          x: x + w / 2,
          y: yBottom + h / 2,
          xScale: Math.max(2, (w - pad * 2) / 2),
          yScale: Math.max(2, (h - pad * 2) / 2),
          color: rgb(fc.r, fc.g, fc.b),
          opacity,
        });
      } else {
        // Vector checkmark
        page.drawLine({
          start: { x: x + w * 0.2, y: yBottom + h * 0.48 },
          end: { x: x + w * 0.42, y: yBottom + h * 0.22 },
          thickness: strokeW,
          color: rgb(fc.r, fc.g, fc.b),
          opacity,
        });
        page.drawLine({
          start: { x: x + w * 0.42, y: yBottom + h * 0.22 },
          end: { x: x + w * 0.82, y: yBottom + h * 0.78 },
          thickness: strokeW,
          color: rgb(fc.r, fc.g, fc.b),
          opacity,
        });
      }
    }
  }
}

async function drawWatermarkOnPage(
  pdfDoc: PDFDocument,
  page: PDFPage,
  dispW: number,
  dispH: number,
  watermark: WatermarkConfig,
  font: PDFFont
): Promise<void> {
  if (!watermark.enabled) return;

  if (watermark.mode === 'image' && watermark.imageDataUrl) {
    try {
      const img = await ensureEmbeddableImage(pdfDoc, watermark.imageDataUrl);
      const scale = Math.min((dispW * 0.48) / img.width, (dispH * 0.48) / img.height, 1.5);
      const iw = img.width * scale;
      const ih = img.height * scale;
      page.drawImage(img, {
        x: (dispW - iw) / 2,
        y: (dispH - ih) / 2,
        width: iw,
        height: ih,
        opacity: clamp(watermark.opacity, 0.05, 0.9),
      });
    } catch {
      // ignore invalid watermark image
    }
    return;
  }

  if (!watermark.text.trim()) return;
  const text = watermark.text.trim();
  const c = hexToRgbNormalized(watermark.color);
  const size = clamp(watermark.fontSize, 12, 160);
  const op = clamp(watermark.opacity, 0.04, 0.9);
  const rad = (-watermark.rotation * Math.PI) / 180;

  if (!isWinAnsiSafe(text)) {
    const rendered = renderUnicodeLabelToPng(text, size, watermark.color, op);
    if (!rendered) return;
    const img = await ensureEmbeddableImage(pdfDoc, rendered.dataUrl);
    const drawSingleImg = (cx: number, cy: number) => {
      const dx = (rendered.widthPt / 2) * Math.cos(rad) - (rendered.heightPt / 2) * Math.sin(rad);
      const dy = (rendered.widthPt / 2) * Math.sin(rad) + (rendered.heightPt / 2) * Math.cos(rad);
      page.drawImage(img, {
        x: cx - dx,
        y: cy - dy,
        width: rendered.widthPt,
        height: rendered.heightPt,
        rotate: degrees(-watermark.rotation),
      });
    };
    if (watermark.layout === 'tile') {
      const stepX = Math.max(190, rendered.widthPt + 80);
      const stepY = Math.max(150, size * 3);
      for (let x = stepX * 0.35; x < dispW + 40; x += stepX) {
        for (let y = stepY * 0.4; y < dispH + 40; y += stepY) {
          drawSingleImg(x, y);
        }
      }
    } else {
      drawSingleImg(dispW / 2, dispH / 2);
    }
    return;
  }

  const textW = font.widthOfTextAtSize(text, size);
  const drawSingle = (cx: number, cy: number) => {
    const dx = (textW / 2) * Math.cos(rad) - (size * 0.35) * Math.sin(rad);
    const dy = (textW / 2) * Math.sin(rad) + (size * 0.35) * Math.cos(rad);
    page.drawText(text, {
      x: cx - dx,
      y: cy - dy,
      size,
      font,
      color: rgb(c.r, c.g, c.b),
      opacity: op,
      rotate: degrees(-watermark.rotation),
    });
  };

  if (watermark.layout === 'tile') {
    const stepX = Math.max(180, textW + 90);
    const stepY = Math.max(150, size * 3);
    for (let x = stepX * 0.35; x < dispW + 40; x += stepX) {
      for (let y = stepY * 0.4; y < dispH + 40; y += stepY) {
        drawSingle(x, y);
      }
    }
  } else {
    drawSingle(dispW / 2, dispH / 2);
  }
}

async function drawPageNumberOnPage(
  pdfDoc: PDFDocument,
  page: PDFPage,
  pageIndex: number,
  totalPages: number,
  dispW: number,
  dispH: number,
  cfg: PageNumberConfig,
  font: PDFFont
): Promise<void> {
  if (!cfg.enabled) return;
  if (cfg.skipFirst && pageIndex === 0) return;
  const label = formatPageNumberLabel(pageIndex, totalPages, cfg);
  const c = hexToRgbNormalized(cfg.color);
  const size = clamp(cfg.fontSize, 7, 36);
  const marginX = 34;
  const marginY = 22;

  if (!isWinAnsiSafe(label)) {
    const rendered = renderUnicodeLabelToPng(label, size, cfg.color, 0.92);
    if (!rendered) return;
    const img = await ensureEmbeddableImage(pdfDoc, rendered.dataUrl);
    let x = (dispW - rendered.widthPt) / 2;
    let y = marginY;
    if (cfg.position === 'bottom-left') x = marginX;
    else if (cfg.position === 'bottom-right') x = dispW - marginX - rendered.widthPt;
    else if (cfg.position === 'top-center') y = dispH - marginY - rendered.heightPt;
    else if (cfg.position === 'top-right') {
      x = dispW - marginX - rendered.widthPt;
      y = dispH - marginY - rendered.heightPt;
    }
    page.drawImage(img, { x, y, width: rendered.widthPt, height: rendered.heightPt });
    return;
  }

  const textW = font.widthOfTextAtSize(label, size);
  let x = (dispW - textW) / 2;
  let y = marginY;

  if (cfg.position === 'bottom-left') {
    x = marginX;
    y = marginY;
  } else if (cfg.position === 'bottom-right') {
    x = dispW - marginX - textW;
    y = marginY;
  } else if (cfg.position === 'top-center') {
    x = (dispW - textW) / 2;
    y = dispH - marginY - size;
  } else if (cfg.position === 'top-right') {
    x = dispW - marginX - textW;
    y = dispH - marginY - size;
  }

  page.drawText(label, {
    x,
    y,
    size,
    font,
    color: rgb(c.r, c.g, c.b),
    opacity: 0.9,
  });
}

/**
 * Inspect a raw PDF binary and extract page metadata for our editor state.
 */
export async function inspectPdfSource(
  bytes: Uint8Array,
  sourceKey: string
): Promise<PdfPageItem[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = doc.getPages();
  return pages.map((p, idx) => {
    const size = p.getSize();
    const intrinsicRot = normalizeRotation(p.getRotation().angle);
    const isRotated = intrinsicRot === 90 || intrinsicRot === 270;
    return {
      id: `${sourceKey}_p${idx}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'pdf',
      sourceKey,
      sourcePageIndex: idx,
      widthPt: isRotated ? size.height : size.width,
      heightPt: isRotated ? size.width : size.height,
      rotation: 0,
    };
  });
}

/**
 * Build a complete, real PDF binary from the editor snapshot and loaded source PDFs.
 * Uses embedPage for clean vector-preserving compositing so rotated pages and
 * annotations always line up 1:1 with the editor preview.
 */
export async function buildEditedPdf(
  snapshot: DocumentSnapshot,
  sources: Map<string, Uint8Array>,
  pageIndices?: number[]
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();

  // Apply document metadata
  if (snapshot.metadata.title.trim()) outDoc.setTitle(snapshot.metadata.title.trim());
  if (snapshot.metadata.author.trim()) outDoc.setAuthor(snapshot.metadata.author.trim());
  if (snapshot.metadata.subject.trim()) outDoc.setSubject(snapshot.metadata.subject.trim());
  if (snapshot.metadata.keywords.trim()) {
    outDoc.setKeywords(
      snapshot.metadata.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
    );
  }
  outDoc.setProducer('Folio PDF Editor');
  outDoc.setCreator('Folio PDF Editor');

  const fonts: Record<string, PDFFont> = {
    helv: await outDoc.embedFont(StandardFonts.Helvetica),
    helvBold: await outDoc.embedFont(StandardFonts.HelveticaBold),
    helvItalic: await outDoc.embedFont(StandardFonts.HelveticaOblique),
    helvBoldItalic: await outDoc.embedFont(StandardFonts.HelveticaBoldOblique),
    times: await outDoc.embedFont(StandardFonts.TimesRoman),
    timesBold: await outDoc.embedFont(StandardFonts.TimesRomanBold),
    timesItalic: await outDoc.embedFont(StandardFonts.TimesRomanItalic),
    timesBoldItalic: await outDoc.embedFont(StandardFonts.TimesRomanBoldItalic),
    courier: await outDoc.embedFont(StandardFonts.Courier),
    courierBold: await outDoc.embedFont(StandardFonts.CourierBold),
    courierItalic: await outDoc.embedFont(StandardFonts.CourierOblique),
    courierBoldItalic: await outDoc.embedFont(StandardFonts.CourierBoldOblique),
  };

  // Cache loaded PDFDocuments by sourceKey
  const loadedSources = new Map<string, PDFDocument>();
  const getLoadedSource = async (key: string): Promise<PDFDocument | null> => {
    if (loadedSources.has(key)) return loadedSources.get(key)!;
    const raw = sources.get(key);
    if (!raw) return null;
    const doc = await PDFDocument.load(raw, { ignoreEncryption: true });
    loadedSources.set(key, doc);
    return doc;
  };

  const targetIndices =
    pageIndices && pageIndices.length > 0
      ? pageIndices.filter((i) => i >= 0 && i < snapshot.pages.length)
      : snapshot.pages.map((_, i) => i);

  const annotationsByPage = new Map<string, Annotation[]>();
  for (const ann of snapshot.annotations) {
    const list = annotationsByPage.get(ann.pageId) ?? [];
    list.push(ann);
    annotationsByPage.set(ann.pageId, list);
  }

  for (let outIdx = 0; outIdx < targetIndices.length; outIdx++) {
    const item = snapshot.pages[targetIndices[outIdx]];
    const { width: dispW, height: dispH } = getDisplayedPageSize(item);
    const outPage = outDoc.addPage([dispW, dispH]);

    const rot = normalizeRotation(item.rotation);

    if (item.kind === 'pdf' && item.sourceKey && typeof item.sourcePageIndex === 'number') {
      const srcDoc = await getLoadedSource(item.sourceKey);
      if (srcDoc) {
        const srcPage = srcDoc.getPage(item.sourcePageIndex);
        const embedded = await outDoc.embedPage(srcPage);
        // Position rotated embedded page precisely inside the upright output page box
        // pdf-lib rotates counter-clockwise; user rotation is clockwise
        const ccw = normalizeRotation(-rot);
        if (rot === 0) {
          outPage.drawPage(embedded, { x: 0, y: 0, width: dispW, height: dispH });
        } else if (rot === 90) {
          outPage.drawPage(embedded, {
            x: 0,
            y: dispH,
            width: item.widthPt,
            height: item.heightPt,
            rotate: degrees(ccw),
          });
        } else if (rot === 180) {
          outPage.drawPage(embedded, {
            x: dispW,
            y: dispH,
            width: item.widthPt,
            height: item.heightPt,
            rotate: degrees(ccw),
          });
        } else if (rot === 270) {
          outPage.drawPage(embedded, {
            x: dispW,
            y: 0,
            width: item.widthPt,
            height: item.heightPt,
            rotate: degrees(ccw),
          });
        }
      }
    } else if (item.kind === 'image' && item.imageDataUrl) {
      try {
        const img = await ensureEmbeddableImage(outDoc, item.imageDataUrl);
        const ccw = normalizeRotation(-rot);
        if (rot === 0) {
          outPage.drawImage(img, { x: 0, y: 0, width: dispW, height: dispH });
        } else if (rot === 90) {
          outPage.drawImage(img, {
            x: 0,
            y: dispH,
            width: item.widthPt,
            height: item.heightPt,
            rotate: degrees(ccw),
          });
        } else if (rot === 180) {
          outPage.drawImage(img, {
            x: dispW,
            y: dispH,
            width: item.widthPt,
            height: item.heightPt,
            rotate: degrees(ccw),
          });
        } else if (rot === 270) {
          outPage.drawImage(img, {
            x: dispW,
            y: 0,
            width: item.widthPt,
            height: item.heightPt,
            rotate: degrees(ccw),
          });
        }
      } catch {
        // Keep blank white page if image decode failed
      }
    }

    // Watermark sits behind annotations or over content subtly
    await drawWatermarkOnPage(outDoc, outPage, dispW, dispH, snapshot.watermark, fonts.helvBold);

    // Draw page annotations in exact z-order
    const pageAnns = annotationsByPage.get(item.id) ?? [];
    for (const ann of pageAnns) {
      await drawAnnotationOnPdfPage(outDoc, outPage, ann, dispW, dispH, fonts);
    }

    // Page numbers on top
    await drawPageNumberOnPage(outDoc, outPage, outIdx, targetIndices.length, dispW, dispH, snapshot.pageNumbers, fonts.helv);

    // Apply page crop box if user cropped margins
    if (item.crop) {
      const box = computeCroppedBoxPt(dispW, dispH, item.crop);
      outPage.setCropBox(box.x, box.y, box.width, box.height);
    }
  }

  return outDoc.save({ useObjectStreams: true });
}

/**
 * Create a clean paginated PDF from plain text / Markdown (supports English & Bangla/Unicode!).
 */
export async function buildTextToPdfBytes(
  rawText: string,
  title = '',
  fontSize = 12
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  if (title.trim()) doc.setTitle(title.trim());
  doc.setProducer('Folio PDF Editor');

  const safeText = rawText.trim() || ' ';
  const needsUnicode = !isWinAnsiSafe(safeText) || !isWinAnsiSafe(title);

  if (!needsUnicode) {
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const margin = 52;
    const maxW = A4_PT.width - margin * 2;
    const lineH = fontSize * 1.45;
    let page = doc.addPage([A4_PT.width, A4_PT.height]);
    let y = A4_PT.height - margin;

    if (title.trim()) {
      page.drawText(title.trim(), { x: margin, y: y - 20, size: 20, font: bold, color: rgb(0.07, 0.08, 0.11) });
      y -= 44;
    }

    for (const para of safeText.split(/\r?\n/)) {
      if (!para.trim()) {
        y -= lineH * 0.7;
        if (y < margin) {
          page = doc.addPage([A4_PT.width, A4_PT.height]);
          y = A4_PT.height - margin;
        }
        continue;
      }
      const words = para.split(/\s+/);
      let cur = words[0];
      const lines: string[] = [];
      for (let i = 1; i < words.length; i++) {
        const cand = `${cur} ${words[i]}`;
        if (font.widthOfTextAtSize(cand, fontSize) <= maxW) cur = cand;
        else {
          lines.push(cur);
          cur = words[i];
        }
      }
      lines.push(cur);
      for (const ln of lines) {
        if (y < margin + lineH) {
          page = doc.addPage([A4_PT.width, A4_PT.height]);
          y = A4_PT.height - margin;
        }
        page.drawText(ln, { x: margin, y: y - fontSize, size: fontSize, font, color: rgb(0.1, 0.12, 0.16) });
        y -= lineH;
      }
    }
    return doc.save();
  }

  // Browser canvas pagination for crisp Bangla/Unicode text
  if (typeof document !== 'undefined') {
    const scale = 2;
    const margin = 52;
    const maxW = A4_PT.width - margin * 2;
    const lineH = fontSize * 1.55;
    const makeCanvas = () => {
      const c = document.createElement('canvas');
      c.width = Math.round(A4_PT.width * scale);
      c.height = Math.round(A4_PT.height * scale);
      const ctx = c.getContext('2d')!;
      ctx.scale(scale, scale);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, A4_PT.width, A4_PT.height);
      ctx.fillStyle = '#111318';
      ctx.textBaseline = 'top';
      return { c, ctx };
    };

    let { c, ctx } = makeCanvas();
    let y = margin;
    const pagesToEmbed: HTMLCanvasElement[] = [c];

    if (title.trim()) {
      ctx.font = '700 20px "Noto Sans Bengali", "DM Sans", sans-serif';
      ctx.fillText(title.trim(), margin, y);
      y += 38;
    }

    ctx.font = `400 ${fontSize}px "Noto Sans Bengali", "DM Sans", sans-serif`;
    for (const para of safeText.split(/\r?\n/)) {
      if (!para.trim()) {
        y += lineH * 0.65;
        continue;
      }
      const words = para.split(/\s+/);
      let cur = words[0];
      const lines: string[] = [];
      for (let i = 1; i < words.length; i++) {
        const cand = `${cur} ${words[i]}`;
        if (ctx.measureText(cand).width <= maxW) cur = cand;
        else {
          lines.push(cur);
          cur = words[i];
        }
      }
      lines.push(cur);
      for (const ln of lines) {
        if (y + lineH > A4_PT.height - margin) {
          const next = makeCanvas();
          c = next.c;
          ctx = next.ctx;
          ctx.font = `400 ${fontSize}px "Noto Sans Bengali", "DM Sans", sans-serif`;
          y = margin;
          pagesToEmbed.push(c);
        }
        ctx.fillText(ln, margin, y);
        y += lineH;
      }
    }

    for (const canvas of pagesToEmbed) {
      const jpgUrl = canvas.toDataURL('image/jpeg', 0.92);
      const img = await doc.embedJpg(dataUrlToBytes(jpgUrl).bytes);
      const p = doc.addPage([A4_PT.width, A4_PT.height]);
      p.drawImage(img, { x: 0, y: 0, width: A4_PT.width, height: A4_PT.height });
    }
    return doc.save();
  }

  doc.addPage([A4_PT.width, A4_PT.height]);
  return doc.save();
}

/**
 * Create a PDF from a list of rasterized JPEG page images (used for "Optimize & Flatten" mode).
 */
export async function buildRasterizedPdfFromJpegs(
  pages: Array<{ dataUrl: string; widthPt: number; heightPt: number }>,
  metadata: DocumentMetadata
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  if (metadata.title.trim()) doc.setTitle(metadata.title.trim());
  if (metadata.author.trim()) doc.setAuthor(metadata.author.trim());
  if (metadata.subject.trim()) doc.setSubject(metadata.subject.trim());
  doc.setProducer('Folio PDF Editor');

  for (const p of pages) {
    const page = doc.addPage([p.widthPt, p.heightPt]);
    const img = await doc.embedJpg(dataUrlToBytes(p.dataUrl).bytes);
    page.drawImage(img, { x: 0, y: 0, width: p.widthPt, height: p.heightPt });
  }
  return doc.save({ useObjectStreams: true });
}

/**
 * Helper to trigger a fast browser file download.
 */
export function downloadBlob(bytes: Uint8Array, filename: string, mime = 'application/pdf'): void {
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: mime,
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Extract fillable AcroForm fields from all PDF sources in the active document.
 */
export async function extractPdfFormFields(
  sources: Map<string, Uint8Array>
): Promise<PdfFormField[]> {
  const fields: PdfFormField[] = [];
  for (const [sourceKey, bytes] of sources.entries()) {
    try {
      const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const form = pdfDoc.getForm();
      for (const field of form.getFields()) {
        const name = field.getName();
        const readOnly = field.isReadOnly();
        if (field instanceof PDFTextField) {
          fields.push({
            sourceKey,
            name,
            kind: 'text',
            value: field.getText() ?? '',
            readOnly,
          });
        } else if (field instanceof PDFCheckBox) {
          fields.push({
            sourceKey,
            name,
            kind: 'checkbox',
            value: field.isChecked(),
            readOnly,
          });
        } else if (field instanceof PDFDropdown) {
          fields.push({
            sourceKey,
            name,
            kind: 'dropdown',
            value: field.getSelected()[0] ?? '',
            options: field.getOptions(),
            readOnly,
          });
        }
      }
    } catch {
      // Skip PDFs without readable AcroForms
    }
  }
  return fields;
}

/**
 * Write updated AcroForm field values back into the matching PDF source bytes.
 */
export async function applyPdfFormFields(
  sources: Map<string, Uint8Array>,
  updates: PdfFormField[]
): Promise<Map<string, Uint8Array>> {
  const bySource = new Map<string, PdfFormField[]>();
  for (const f of updates) {
    const arr = bySource.get(f.sourceKey) ?? [];
    arr.push(f);
    bySource.set(f.sourceKey, arr);
  }
  const next = new Map(sources);
  for (const [sourceKey, list] of bySource.entries()) {
    const bytes = sources.get(sourceKey);
    if (!bytes) continue;
    try {
      const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const form = pdfDoc.getForm();
      for (const item of list) {
        if (item.readOnly) continue;
        try {
          if (item.kind === 'text') {
            form.getTextField(item.name).setText(String(item.value ?? ''));
          } else if (item.kind === 'checkbox') {
            const cb = form.getCheckBox(item.name);
            if (item.value) cb.check();
            else cb.uncheck();
          } else if (item.kind === 'dropdown' && typeof item.value === 'string' && item.value) {
            form.getDropdown(item.name).select(item.value);
          }
        } catch {
          // Skip incompatible field update
        }
      }
      const saved = await pdfDoc.save({ useObjectStreams: true });
      next.set(sourceKey, saved);
    } catch {
      // Keep original source bytes on failure
    }
  }
  return next;
}

/**
 * Impose multiple pages onto each sheet (e.g., 3 pages on 1 A4 sheet) in crisp vector quality.
 * Preserves all edits, annotations, watermarks, rotations, and crops from the active snapshot.
 */
export async function buildNupPdfBytes(
  snapshot: DocumentSnapshot,
  sources: Map<string, Uint8Array>,
  opts: NupOptions
): Promise<Uint8Array> {
  const flatSourceBytes = await buildEditedPdf(snapshot, sources);
  const srcDoc = await PDFDocument.load(flatSourceBytes, { ignoreEncryption: true });
  const srcPages = srcDoc.getPages();
  const outDoc = await PDFDocument.create();

  if (snapshot.metadata.title.trim()) outDoc.setTitle(snapshot.metadata.title.trim());
  if (snapshot.metadata.author.trim()) outDoc.setAuthor(snapshot.metadata.author.trim());
  outDoc.setProducer('Folio PDF Editor');
  outDoc.setCreator('Folio PDF Editor');

  const { widthPt: sheetW, heightPt: sheetH, effectiveOrientation } = computeNupSheetSizePt(
    opts.paperSize,
    opts.orientation,
    opts.pagesPerSheet
  );
  const { cols, rows } = computeNupGrid(opts.pagesPerSheet, effectiveOrientation);
  const cells = computeNupCellRects(sheetW, sheetH, cols, rows, opts.marginPt, opts.gapPt);
  const perSheet = cells.length;

  for (let start = 0; start < srcPages.length; start += perSheet) {
    const sheet = outDoc.addPage([sheetW, sheetH]);
    sheet.drawRectangle({
      x: 0,
      y: 0,
      width: sheetW,
      height: sheetH,
      color: rgb(1, 1, 1),
    });

    const slice = srcPages.slice(start, start + perSheet);
    for (let i = 0; i < slice.length; i++) {
      const srcPage = slice[i];
      const cell = cells[i];
      const embedded = await outDoc.embedPage(srcPage);
      const fit = fitRectContain(
        embedded.width,
        embedded.height,
        cell.x,
        cell.y,
        cell.width,
        cell.height
      );

      if (opts.border) {
        sheet.drawRectangle({
          x: fit.x,
          y: fit.y,
          width: fit.width,
          height: fit.height,
          borderColor: rgb(0.75, 0.78, 0.84),
          borderWidth: 0.6,
        });
      }

      sheet.drawPage(embedded, {
        x: fit.x,
        y: fit.y,
        width: fit.width,
        height: fit.height,
      });
    }
  }

  return outDoc.save({ useObjectStreams: true });
}

