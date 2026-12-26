import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  alignAnnotations,
  computeArrowHead,
  computeCroppedBoxPt,
  computeNupCellRects,
  computeNupGrid,
  computeNupSheetSizePt,
  computeSnapGuides,
  computeSplitChunks,
  computeStrokeBounds,
  containsBengali,
  deletePageItem,
  distributeAnnotations,
  duplicatePageItem,
  fitRectContain,
  formatBytes,
  formatPageNumberLabel,
  getDisplayedPageSize,
  hexToRgbNormalized,
  isWinAnsiSafe,
  normalizeRotation,
  parsePageRanges,
  pushHistory,
  redoHistory,
  reorderAnnotationLayer,
  reorderPages,
  rotatePageBy,
  sanitizeFilename,
  undoHistory,
} from './pdfOps';
import {
  buildEditedPdf,
  buildNupPdfBytes,
  buildTextToPdfBytes,
  createBlankPdfBytes,
  createSamplePdfBytes,
  DEFAULT_METADATA,
  DEFAULT_PAGE_NUMBERS,
  DEFAULT_WATERMARK,
  inspectPdfSource,
} from './pdfEngine';
import {
  formatSavedAt,
  removeProjectSummary,
  renameProjectSummary,
  upsertProjectSummary,
  type ProjectSummary,
} from './draftStorage';
import type { Annotation, DocumentSnapshot, PdfPageItem } from '../types/pdf';

test('normalizeRotation wraps negative and large angles to 0/90/180/270', () => {
  assert.equal(normalizeRotation(0), 0);
  assert.equal(normalizeRotation(90), 90);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(normalizeRotation(450), 90);
  assert.equal(normalizeRotation(-360), 0);
});

test('getDisplayedPageSize swaps width and height on 90/270 degree rotation', () => {
  assert.deepEqual(getDisplayedPageSize({ widthPt: 600, heightPt: 800, rotation: 0 }), {
    width: 600,
    height: 800,
  });
  assert.deepEqual(getDisplayedPageSize({ widthPt: 600, heightPt: 800, rotation: 90 }), {
    width: 800,
    height: 600,
  });
  assert.deepEqual(getDisplayedPageSize({ widthPt: 600, heightPt: 800, rotation: 180 }), {
    width: 600,
    height: 800,
  });
  assert.deepEqual(getDisplayedPageSize({ widthPt: 600, heightPt: 800, rotation: 270 }), {
    width: 800,
    height: 600,
  });
});

test('parsePageRanges parses single pages, ranges, reverse ranges, and clamps bounds', () => {
  assert.deepEqual(parsePageRanges('1-3, 5', 6), [0, 1, 2, 4]);
  assert.deepEqual(parsePageRanges('4-2, 99, 2', 5), [1, 2, 3]);
  assert.deepEqual(parsePageRanges('', 3), [0, 1, 2]);
  assert.deepEqual(parsePageRanges('0, -1', 3), []);
});

test('sanitizeFilename strips invalid chars and enforces extension', () => {
  assert.equal(sanitizeFilename('My Report: Q4/2026?.pdf'), 'My Report_ Q4_2026_.pdf');
  assert.equal(sanitizeFilename('   '), 'document.pdf');
  assert.equal(sanitizeFilename('pages', 'zip'), 'pages.zip');
});

test('formatBytes and formatPageNumberLabel produce expected labels', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(3 * 1024 * 1024), '3.0 MB');
  assert.equal(formatPageNumberLabel(0, 4, { format: 'of', startAt: 1 }), '1 / 4');
  assert.equal(formatPageNumberLabel(2, 4, { format: 'dash', startAt: 1 }), '- 3 -');
  assert.equal(formatPageNumberLabel(1, 4, { format: 'number', startAt: 5 }), '6');
});

test('hexToRgbNormalized and isWinAnsiSafe handle colors and Unicode scripts', () => {
  const rgb = hexToRgbNormalized('#ff0080');
  assert.equal(rgb.r, 1);
  assert.equal(rgb.g, 0);
  assert.ok(Math.abs(rgb.b - 128 / 255) < 0.001);
  assert.equal(isWinAnsiSafe('Hello World 123!'), true);
  assert.equal(isWinAnsiSafe('বাংলা টেক্সট'), false);
});

test('page operations reorder, rotate, duplicate, and prevent deleting last page', () => {
  const pages: PdfPageItem[] = [
    { id: 'p1', kind: 'blank', widthPt: 595, heightPt: 842, rotation: 0 },
    { id: 'p2', kind: 'blank', widthPt: 595, heightPt: 842, rotation: 0 },
  ];
  const anns: Annotation[] = [
    {
      id: 'a1',
      pageId: 'p1',
      type: 'whiteout',
      x: 0.1,
      y: 0.1,
      w: 0.2,
      h: 0.1,
      opacity: 1,
      fillColor: '#FFFFFF',
    },
  ];

  const reordered = reorderPages(pages, 0, 1);
  assert.deepEqual(
    reordered.map((p) => p.id),
    ['p2', 'p1']
  );

  const rotated = rotatePageBy(pages, 'p1', 90);
  assert.equal(rotated[0].rotation, 90);

  const dup = duplicatePageItem(pages, anns, 'p1');
  assert.equal(dup.pages.length, 3);
  assert.equal(dup.annotations.length, 2);
  assert.equal(dup.annotations[1].pageId, dup.newPageId);

  const del = deletePageItem(pages, anns, 'p1');
  assert.equal(del.pages.length, 1);
  assert.equal(del.annotations.length, 0);

  const cannotDeleteLast = deletePageItem(del.pages, del.annotations, 'p2');
  assert.equal(cannotDeleteLast.pages.length, 1);
});

test('undo/redo history tracks snapshots cleanly', () => {
  const snap = (title: string): DocumentSnapshot => ({
    pages: [],
    annotations: [],
    watermark: DEFAULT_WATERMARK,
    pageNumbers: DEFAULT_PAGE_NUMBERS,
    metadata: { ...DEFAULT_METADATA, title },
  });
  let h: import('./pdfOps').HistoryState = { past: [], present: snap('v1'), future: [] };
  h = pushHistory(h, snap('v2'));
  h = pushHistory(h, snap('v3'));
  assert.equal(h.present.metadata.title, 'v3');
  h = undoHistory(h);
  assert.equal(h.present.metadata.title, 'v2');
  h = redoHistory(h);
  assert.equal(h.present.metadata.title, 'v3');
});

test('computeStrokeBounds and computeArrowHead return valid geometry', () => {
  const b = computeStrokeBounds([
    { x: 0.2, y: 0.3 },
    { x: 0.6, y: 0.5 },
  ]);
  assert.ok(b.x < 0.2 && b.y < 0.3 && b.w > 0.4 && b.h > 0.2);

  const head = computeArrowHead(0, 0, 100, 0, 10);
  assert.ok(head.leftX < 100 && head.rightX < 100);
  assert.ok(head.leftY !== head.rightY);
});

test('buildEditedPdf exports a valid real PDF with annotations, rotation, watermark, and metadata', async () => {
  const sampleBytes = await createSamplePdfBytes();
  const inspected = await inspectPdfSource(sampleBytes, 'sample');
  assert.equal(inspected.length, 3);

  const sources = new Map<string, Uint8Array>([['sample', sampleBytes]]);
  const rotatedPages = rotatePageBy(inspected, inspected[0].id, 90);
  const blankBytes = await createBlankPdfBytes();
  assert.equal(String.fromCharCode(...blankBytes.slice(0, 5)), '%PDF-');

  const snapshot: DocumentSnapshot = {
    pages: rotatedPages,
    annotations: [
      {
        id: 't1',
        pageId: rotatedPages[0].id,
        type: 'text',
        x: 0.1,
        y: 0.1,
        w: 0.3,
        h: 0.08,
        opacity: 1,
        text: 'Reviewed & Approved',
        fontSize: 16,
        fontFamily: 'sans',
        color: '#1D4ED8',
        backgroundColor: '#FFFFFF',
        bold: true,
        italic: false,
        align: 'left',
      },
      {
        id: 'w1',
        pageId: rotatedPages[1].id,
        type: 'whiteout',
        x: 0.1,
        y: 0.2,
        w: 0.2,
        h: 0.05,
        opacity: 1,
        fillColor: '#FFFFFF',
      },
      {
        id: 's1',
        pageId: rotatedPages[0].id,
        type: 'stamp',
        x: 0.55,
        y: 0.72,
        w: 0.24,
        h: 0.08,
        opacity: 0.9,
        label: 'APPROVED',
        color: '#16A34A',
      },
    ],
    watermark: { ...DEFAULT_WATERMARK, enabled: true, text: 'DRAFT' },
    pageNumbers: { ...DEFAULT_PAGE_NUMBERS, enabled: true },
    metadata: { ...DEFAULT_METADATA, title: 'Edited Output', author: 'Test User' },
  };

  const outBytes = await buildEditedPdf(snapshot, sources);
  assert.equal(String.fromCharCode(...outBytes.slice(0, 5)), '%PDF-');

  const reloaded = await PDFDocument.load(outBytes);
  assert.equal(reloaded.getPageCount(), 3);
  assert.equal(reloaded.getTitle(), 'Edited Output');
  assert.equal(reloaded.getAuthor(), 'Test User');
  // Page 1 was rotated 90 degrees so width > height
  const p0Size = reloaded.getPage(0).getSize();
  assert.ok(p0Size.width > p0Size.height);

  // Extract subset (page 2 only)
  const splitBytes = await buildEditedPdf(snapshot, sources, [1]);
  const splitDoc = await PDFDocument.load(splitBytes);
  assert.equal(splitDoc.getPageCount(), 1);
});

test('containsBengali, computeSplitChunks, computeCroppedBoxPt, reorderAnnotationLayer, and Text-to-PDF work', async () => {
  assert.equal(containsBengali('Hello'), false);
  assert.equal(containsBengali('নমস্কার বাংলা'), true);

  assert.deepEqual(computeSplitChunks(5, 2), [[0, 1], [2, 3], [4]]);
  assert.deepEqual(computeSplitChunks(3, 1), [[0], [1], [2]]);

  const crop = computeCroppedBoxPt(600, 800, { top: 0.1, right: 0.1, bottom: 0.1, left: 0.1 });
  assert.equal(crop.x, 60);
  assert.equal(crop.y, 80);
  assert.equal(crop.width, 480);
  assert.equal(crop.height, 640);

  const layerAnns: Annotation[] = [
    { id: 'a', pageId: 'p', type: 'whiteout', x: 0, y: 0, w: 0.1, h: 0.1, opacity: 1, fillColor: '#FFF' },
    { id: 'b', pageId: 'p', type: 'redact', x: 0, y: 0, w: 0.1, h: 0.1, opacity: 1, fillColor: '#000' },
  ];
  assert.deepEqual(
    reorderAnnotationLayer(layerAnns, 'a', 'front').map((x) => x.id),
    ['b', 'a']
  );

  const txtPdf = await buildTextToPdfBytes('Line one\nLine two\n\nParagraph two.', 'Notes');
  assert.equal(String.fromCharCode(...txtPdf.slice(0, 5)), '%PDF-');
  const txtDoc = await PDFDocument.load(txtPdf);
  assert.equal(txtDoc.getPageCount(), 1);
  assert.equal(txtDoc.getTitle(), 'Notes');
});

test('multi-project summary helpers upsert, sort newest-first, remove, and format time', () => {
  const base: ProjectSummary[] = [
    { id: 'p1', filename: 'alpha', pageCount: 2, editCount: 0, savedAt: 1000 },
    { id: 'p2', filename: 'beta', pageCount: 5, editCount: 3, savedAt: 2000 },
  ];
  const updated = upsertProjectSummary(base, {
    id: 'p1',
    filename: 'alpha-v2',
    pageCount: 3,
    editCount: 1,
    savedAt: 3000,
  });
  assert.deepEqual(updated.map((p) => p.id), ['p1', 'p2']);
  assert.equal(updated[0].filename, 'alpha-v2');

  const removed = removeProjectSummary(updated, 'p2');
  assert.deepEqual(removed.map((p) => p.id), ['p1']);

  assert.equal(formatSavedAt(10_000, 15_000), 'Just now');
  assert.equal(formatSavedAt(0, 120_000), '2m ago');
  assert.equal(formatSavedAt(0, 7_200_000), '2h ago');

  const renamed = renameProjectSummary(updated, 'p1', '  quarterly-final  ');
  assert.equal(renamed[0].filename, 'quarterly-final');
  const fallbackName = renameProjectSummary(updated, 'p1', '   ');
  assert.equal(fallbackName[0].filename, 'untitled');
});

test('computeSnapGuides snaps to page center and sibling edges', () => {
  const moving = { id: 'm', x: 0.405, y: 0.195, w: 0.2, h: 0.1 }; // center X = 0.505 -> snaps to 0.5
  const sibling = { id: 's', x: 0.1, y: 0.2, w: 0.15, h: 0.1 }; // top Y = 0.2
  const res = computeSnapGuides(moving, [sibling], 0.012);
  assert.ok(Math.abs(res.dx - -0.005) < 1e-6);
  assert.ok(Math.abs(res.dy - 0.005) < 1e-6);
  assert.deepEqual(res.guidesX, [0.5]);
  assert.deepEqual(res.guidesY, [0.2]);
});

test('alignAnnotations and distributeAnnotations handle single and multi-selection', () => {
  const items: Annotation[] = [
    { id: 'a', pageId: 'p', type: 'checkbox', x: 0.1, y: 0.2, w: 0.1, h: 0.1, opacity: 1, checked: true, color: '#000', borderColor: '#000', variant: 'check' },
    { id: 'b', pageId: 'p', type: 'checkbox', x: 0.25, y: 0.4, w: 0.1, h: 0.1, opacity: 1, checked: false, color: '#000', borderColor: '#000', variant: 'check' },
    { id: 'c', pageId: 'p', type: 'checkbox', x: 0.6, y: 0.3, w: 0.1, h: 0.1, opacity: 1, checked: true, color: '#000', borderColor: '#000', variant: 'check' },
  ];

  // Single item aligns against full page
  const singleCenter = alignAnnotations(items, ['a'], 'centerH');
  assert.ok(Math.abs(singleCenter[0].x - 0.45) < 1e-6);
  assert.equal(singleCenter[1].x, 0.25);

  // Multi-select aligns to shared bounding box
  const leftAligned = alignAnnotations(items, ['a', 'b'], 'left');
  assert.equal(leftAligned[0].x, 0.1);
  assert.equal(leftAligned[1].x, 0.1);

  const bottomAligned = alignAnnotations(items, ['a', 'b'], 'bottom');
  assert.ok(Math.abs(bottomAligned[0].y - 0.4) < 1e-6);
  assert.ok(Math.abs(bottomAligned[1].y - 0.4) < 1e-6);

  // Distribute 3 items evenly horizontally between x=0.1 and x+w=0.7 -> gap = 0.15
  const dist = distributeAnnotations(items, ['a', 'b', 'c'], 'h');
  assert.ok(Math.abs(dist[0].x - 0.1) < 1e-6);
  assert.ok(Math.abs(dist[1].x - 0.35) < 1e-6);
  assert.ok(Math.abs(dist[2].x - 0.6) < 1e-6);
});

test('N-up layout helpers compute A4/Letter/A3 3-per-sheet geometry and build real vector PDF', async () => {
  const a4Auto3 = computeNupSheetSizePt('a4', 'auto', 3);
  assert.equal(a4Auto3.effectiveOrientation, 'landscape');
  assert.ok(a4Auto3.widthPt > a4Auto3.heightPt);
  assert.deepEqual(computeNupGrid(3, 'landscape'), { cols: 3, rows: 1 });
  assert.deepEqual(computeNupGrid(3, 'portrait'), { cols: 1, rows: 3 });

  const cells3 = computeNupCellRects(a4Auto3.widthPt, a4Auto3.heightPt, 3, 1, 18, 12);
  assert.equal(cells3.length, 3);
  assert.ok(cells3[0].x < cells3[1].x && cells3[1].x < cells3[2].x);

  const fit = fitRectContain(600, 800, 0, 0, 200, 400);
  assert.equal(fit.width, 200);
  assert.ok(Math.abs(fit.height - (200 * 800) / 600) < 0.01);

  const sampleBytes = await createSamplePdfBytes(); // 3 pages
  const inspected = await inspectPdfSource(sampleBytes, 'src');
  const snap: DocumentSnapshot = {
    pages: inspected,
    annotations: [],
    watermark: DEFAULT_WATERMARK,
    pageNumbers: DEFAULT_PAGE_NUMBERS,
    metadata: { ...DEFAULT_METADATA, title: '3-Up Test' },
  };
  const nupBytes = await buildNupPdfBytes(snap, new Map([['src', sampleBytes]]), {
    paperSize: 'a4',
    pagesPerSheet: 3,
    orientation: 'landscape',
    marginPt: 18,
    gapPt: 10,
    border: true,
  });
  assert.equal(String.fromCharCode(...nupBytes.slice(0, 5)), '%PDF-');
  const outDoc = await PDFDocument.load(nupBytes);
  assert.equal(outDoc.getPageCount(), 1);
  const sz = outDoc.getPage(0).getSize();
  assert.ok(Math.abs(sz.width - 841.89) < 0.5);
  assert.ok(Math.abs(sz.height - 595.28) < 0.5);

  const legalPortrait = await buildNupPdfBytes(snap, new Map([['src', sampleBytes]]), {
    paperSize: 'legal',
    pagesPerSheet: 2,
    orientation: 'portrait',
    marginPt: 12,
    gapPt: 8,
    border: false,
  });
  const legalDoc = await PDFDocument.load(legalPortrait);
  assert.equal(legalDoc.getPageCount(), 2); // 3 pages @ 2-up = 2 sheets
  const lsz = legalDoc.getPage(0).getSize();
  assert.ok(Math.abs(lsz.width - 612) < 0.5);
  assert.ok(Math.abs(lsz.height - 1008) < 0.5);
});



