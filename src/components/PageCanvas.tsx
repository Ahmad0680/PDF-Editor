import React, { useEffect, useRef, useState } from 'react';
import type {
  Annotation,
  DrawAnnotation,
  NormalizedPoint,
  PageNumberConfig,
  PdfPageItem,
  SearchMatch,
  ShapeAnnotation,
  TextAnnotation,
  TextLineBox,
  ToolStyle,
  ToolType,
  WatermarkConfig,
} from '../types/pdf';
import {
  clamp,
  computeArrowHead,
  computeSnapGuides,
  computeStrokeBounds,
  containsBengali,
  createId,
  formatPageNumberLabel,
  getDisplayedPageSize,
} from '../utils/pdfOps';
import { extractPageTextLines, renderPageToCanvas } from '../utils/pdfRenderer';

interface PageCanvasProps {
  page: PdfPageItem;
  pageIndex: number;
  totalPages: number;
  sources: Map<string, Uint8Array>;
  zoom: number;
  activeTool: ToolType;
  style: ToolStyle;
  annotations: Annotation[];
  selectedId: string | null;
  selectedIds?: string[];
  watermark: WatermarkConfig;
  pageNumbers: PageNumberConfig;
  searchMatches?: SearchMatch[];
  onSelectAnnotation: (id: string | null, additive?: boolean) => void;
  onAddAnnotation: (ann: Annotation, selectAfter?: boolean) => void;
  onUpdateAnnotation: (id: string, patch: Partial<Annotation>, recordHistory?: boolean) => void;
  onMoveAnnotations?: (updates: Array<{ id: string; patch: Partial<Annotation> }>, recordHistory?: boolean) => void;
  onToolDone?: () => void;
  onActivatePage?: () => void;
}

type DragState =
  | {
      kind: 'draw';
      points: NormalizedPoint[];
      tool: 'draw' | 'highlight';
    }
  | {
      kind: 'shape';
      tool: 'whiteout' | 'redact' | 'rect' | 'ellipse' | 'line' | 'arrow';
      start: NormalizedPoint;
      current: NormalizedPoint;
    }
  | {
      kind: 'move';
      id: string;
      startMouse: NormalizedPoint;
      origX: number;
      origY: number;
      origStart?: NormalizedPoint;
      origEnd?: NormalizedPoint;
      origPoints?: NormalizedPoint[];
      groupOrig: Array<{
        id: string;
        x: number;
        y: number;
        start?: NormalizedPoint;
        end?: NormalizedPoint;
        points?: NormalizedPoint[];
      }>;
      hasMoved: boolean;
    }
  | {
      kind: 'resize';
      id: string;
      handle: 'nw' | 'ne' | 'sw' | 'se';
      origX: number;
      origY: number;
      origW: number;
      origH: number;
      hasMoved: boolean;
    };

export const PageCanvas: React.FC<PageCanvasProps> = ({
  page,
  pageIndex,
  totalPages,
  sources,
  zoom,
  activeTool,
  style,
  annotations,
  selectedId,
  selectedIds = [],
  watermark,
  pageNumbers,
  searchMatches = [],
  onSelectAnnotation,
  onAddAnnotation,
  onUpdateAnnotation,
  onMoveAnnotations,
  onToolDone,
  onActivatePage,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [livePreviewAnn, setLivePreviewAnn] = useState<Annotation | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [textLines, setTextLines] = useState<TextLineBox[]>([]);
  const [snapGuides, setSnapGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });

  const { width: dispW, height: dispH } = getDisplayedPageSize(page);
  const cssW = Math.round(dispW * zoom);
  const cssH = Math.round(dispH * zoom);

  // Render PDF page via pdf.js
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    setRendering(true);
    renderPageToCanvas(page, sources, canvas, zoom)
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page.id, page.kind, page.sourceKey, page.sourcePageIndex, page.imageDataUrl, page.rotation, sources, zoom]);

  // Extract clickable existing text lines lazily when Edit Text tool is active
  useEffect(() => {
    if (activeTool !== 'editText') {
      setTextLines([]);
      return;
    }
    let cancelled = false;
    extractPageTextLines(page, sources)
      .then((lines) => {
        if (!cancelled) setTextLines(lines);
      })
      .catch(() => {
        if (!cancelled) setTextLines([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTool, page.id, page.kind, page.sourceKey, page.sourcePageIndex, page.rotation, sources]);

  // Clear inline editing if selection changed
  useEffect(() => {
    if (editingTextId && editingTextId !== selectedId) {
      setEditingTextId(null);
    }
  }, [selectedId, editingTextId]);

  const toNormalized = (clientX: number, clientY: number): NormalizedPoint => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: clamp((clientX - rect.left) / rect.width, 0, 1),
      y: clamp((clientY - rect.top) / rect.height, 0, 1),
    };
  };

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onActivatePage?.();
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-ann-control="true"]')) return;

    const pt = toNormalized(e.clientX, e.clientY);

    if (activeTool === 'select' || activeTool === 'editText') {
      onSelectAnnotation(null);
      setEditingTextId(null);
      return;
    }

    if (activeTool === 'text') {
      const id = createId('txt');
      const w = clamp(190 / dispW, 0.14, 0.6);
      const h = clamp((style.fontSize * 2.2) / dispH, 0.04, 0.35);
      const ann: TextAnnotation = {
        id,
        pageId: page.id,
        type: 'text',
        x: clamp(pt.x, 0, 1 - w),
        y: clamp(pt.y, 0, 1 - h),
        w,
        h,
        opacity: 1,
        text: '',
        fontSize: style.fontSize,
        fontFamily: style.fontFamily,
        color: style.color === '#FFFFFF' ? '#111318' : style.color,
        backgroundColor: style.textBgColor,
        bold: style.bold,
        italic: style.italic,
        align: style.align,
      };
      onAddAnnotation(ann, true);
      setEditingTextId(id);
      onToolDone?.();
      return;
    }

    if (activeTool === 'stamp') {
      const w = clamp(152 / dispW, 0.16, 0.38);
      const h = clamp(46 / dispH, 0.045, 0.12);
      onAddAnnotation(
        {
          id: createId('stamp'),
          pageId: page.id,
          type: 'stamp',
          x: clamp(pt.x - w / 2, 0, 1 - w),
          y: clamp(pt.y - h / 2, 0, 1 - h),
          w,
          h,
          opacity: 0.9,
          label: style.stampLabel,
          color: style.color === '#111318' || style.color === '#FFFFFF' ? '#16A34A' : style.color,
        },
        true
      );
      onToolDone?.();
      return;
    }

    if (activeTool === 'checkbox') {
      const szW = clamp(22 / dispW, 0.025, 0.08);
      const szH = clamp(22 / dispH, 0.02, 0.07);
      onAddAnnotation(
        {
          id: createId('chk'),
          pageId: page.id,
          type: 'checkbox',
          x: clamp(pt.x - szW / 2, 0, 1 - szW),
          y: clamp(pt.y - szH / 2, 0, 1 - szH),
          w: szW,
          h: szH,
          opacity: 1,
          checked: true,
          variant: 'check',
          color: style.color === '#FFFFFF' ? '#111318' : style.color,
          borderColor: style.color === '#FFFFFF' ? '#111318' : style.color,
        },
        true
      );
      return;
    }

    if (activeTool === 'draw' || activeTool === 'highlight') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({ kind: 'draw', tool: activeTool, points: [pt] });
      return;
    }

    if (
      activeTool === 'whiteout' ||
      activeTool === 'redact' ||
      activeTool === 'rect' ||
      activeTool === 'ellipse' ||
      activeTool === 'line' ||
      activeTool === 'arrow'
    ) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({ kind: 'shape', tool: activeTool, start: pt, current: pt });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const pt = toNormalized(e.clientX, e.clientY);

    if (drag.kind === 'draw') {
      const last = drag.points[drag.points.length - 1];
      const dist = Math.hypot(pt.x - last.x, pt.y - last.y);
      if (dist < 0.0025) return;
      const nextPoints = [...drag.points, pt];
      setDrag({ ...drag, points: nextPoints });
      const bounds = computeStrokeBounds(nextPoints);
      const strokeColor =
        drag.tool === 'highlight'
          ? style.color === '#111318' || style.color === '#FFFFFF'
            ? '#FACC15'
            : style.color
          : style.color;
      setLivePreviewAnn({
        id: 'preview',
        pageId: page.id,
        type: drag.tool,
        ...bounds,
        points: nextPoints,
        strokeColor,
        strokeWidth: drag.tool === 'highlight' ? Math.max(12, style.strokeWidth) : style.strokeWidth,
        opacity: drag.tool === 'highlight' ? 0.35 : style.opacity,
      });
      return;
    }

    if (drag.kind === 'shape') {
      setDrag({ ...drag, current: pt });
      const x = Math.min(drag.start.x, pt.x);
      const y = Math.min(drag.start.y, pt.y);
      const w = Math.max(0.004, Math.abs(pt.x - drag.start.x));
      const h = Math.max(0.004, Math.abs(pt.y - drag.start.y));
      if (drag.tool === 'whiteout' || drag.tool === 'redact') {
        setLivePreviewAnn({
          id: 'preview',
          pageId: page.id,
          type: drag.tool,
          x,
          y,
          w,
          h,
          opacity: 1,
          fillColor: drag.tool === 'redact' ? '#000000' : '#FFFFFF',
        });
      } else {
        setLivePreviewAnn({
          id: 'preview',
          pageId: page.id,
          type: drag.tool,
          x,
          y,
          w,
          h,
          opacity: style.opacity,
          strokeColor: style.color,
          fillColor: style.fillColor,
          strokeWidth: style.strokeWidth,
          start: drag.start,
          end: pt,
        });
      }
      return;
    }

    if (drag.kind === 'move') {
      const dx = pt.x - drag.startMouse.x;
      const dy = pt.y - drag.startMouse.y;
      if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001 && !drag.hasMoved) return;
      const target = annotations.find((a) => a.id === drag.id);
      if (!target) return;

      const rawX = clamp(drag.origX + dx, 0, Math.max(0, 1 - target.w));
      const rawY = clamp(drag.origY + dy, 0, Math.max(0, 1 - target.h));

      const movingIds = new Set(drag.groupOrig.map((g) => g.id));
      const others = annotations.filter((a) => !movingIds.has(a.id));
      const snap = computeSnapGuides({ id: target.id, x: rawX, y: rawY, w: target.w, h: target.h }, others);
      setSnapGuides({ x: snap.guidesX, y: snap.guidesY });

      const nx = clamp(rawX + snap.dx, 0, Math.max(0, 1 - target.w));
      const ny = clamp(rawY + snap.dy, 0, Math.max(0, 1 - target.h));
      const actualDx = nx - drag.origX;
      const actualDy = ny - drag.origY;

      if (drag.groupOrig.length > 1 && onMoveAnnotations) {
        const updates = drag.groupOrig.map((g) => {
          const item = annotations.find((a) => a.id === g.id);
          const iw = item?.w ?? 0;
          const ih = item?.h ?? 0;
          const gx = clamp(g.x + actualDx, 0, Math.max(0, 1 - iw));
          const gy = clamp(g.y + actualDy, 0, Math.max(0, 1 - ih));
          const patch: Partial<Annotation> = { x: gx, y: gy };
          if (g.start && g.end) {
            (patch as Partial<ShapeAnnotation>).start = { x: g.start.x + (gx - g.x), y: g.start.y + (gy - g.y) };
            (patch as Partial<ShapeAnnotation>).end = { x: g.end.x + (gx - g.x), y: g.end.y + (gy - g.y) };
          }
          if (g.points) {
            (patch as Partial<DrawAnnotation>).points = g.points.map((p) => ({
              x: p.x + (gx - g.x),
              y: p.y + (gy - g.y),
            }));
          }
          return { id: g.id, patch };
        });
        setDrag({ ...drag, hasMoved: true });
        onMoveAnnotations(updates, false);
        return;
      }

      const patch: Partial<Annotation> = { x: nx, y: ny };
      if ((target.type === 'line' || target.type === 'arrow') && drag.origStart && drag.origEnd) {
        (patch as Partial<ShapeAnnotation>).start = {
          x: drag.origStart.x + actualDx,
          y: drag.origStart.y + actualDy,
        };
        (patch as Partial<ShapeAnnotation>).end = {
          x: drag.origEnd.x + actualDx,
          y: drag.origEnd.y + actualDy,
        };
      }
      if ((target.type === 'draw' || target.type === 'highlight') && drag.origPoints) {
        (patch as Partial<DrawAnnotation>).points = drag.origPoints.map((p) => ({
          x: p.x + actualDx,
          y: p.y + actualDy,
        }));
      }

      setDrag({ ...drag, hasMoved: true });
      onUpdateAnnotation(drag.id, patch, false);
      return;
    }

    if (drag.kind === 'resize') {
      const target = annotations.find((a) => a.id === drag.id);
      if (!target) return;
      const minW = 0.025;
      const minH = 0.02;
      let nx = drag.origX;
      let ny = drag.origY;
      let nw = drag.origW;
      let nh = drag.origH;

      if (drag.handle.includes('e')) {
        nw = clamp(pt.x - drag.origX, minW, 1 - drag.origX);
      }
      if (drag.handle.includes('s')) {
        nh = clamp(pt.y - drag.origY, minH, 1 - drag.origY);
      }
      if (drag.handle.includes('w')) {
        const right = drag.origX + drag.origW;
        nx = clamp(pt.x, 0, right - minW);
        nw = right - nx;
      }
      if (drag.handle.includes('n')) {
        const bottom = drag.origY + drag.origH;
        ny = clamp(pt.y, 0, bottom - minH);
        nh = bottom - ny;
      }
      setDrag({ ...drag, hasMoved: true });
      onUpdateAnnotation(drag.id, { x: nx, y: ny, w: nw, h: nh }, false);
    }
  };

  const handlePointerUp = () => {
    if (!drag) return;

    if (drag.kind === 'draw' && livePreviewAnn && drag.points.length >= 2) {
      onAddAnnotation({ ...livePreviewAnn, id: createId(drag.tool) }, false);
    } else if (drag.kind === 'shape' && livePreviewAnn) {
      if (livePreviewAnn.w >= 0.012 || livePreviewAnn.h >= 0.012) {
        onAddAnnotation(
          { ...livePreviewAnn, id: createId(drag.tool) },
          drag.tool === 'whiteout' || drag.tool === 'redact'
        );
      }
    } else if (drag.kind === 'move' && drag.hasMoved) {
      if (drag.groupOrig.length > 1 && onMoveAnnotations) {
        const updates = drag.groupOrig
          .map((g) => {
            const cur = annotations.find((a) => a.id === g.id);
            return cur ? { id: cur.id, patch: { x: cur.x, y: cur.y } } : null;
          })
          .filter((x): x is { id: string; patch: { x: number; y: number } } => x !== null);
        onMoveAnnotations(updates, true);
      } else {
        const target = annotations.find((a) => a.id === drag.id);
        if (target) {
          onUpdateAnnotation(drag.id, { x: target.x, y: target.y, w: target.w, h: target.h }, true);
        }
      }
    } else if (drag.kind === 'resize' && drag.hasMoved) {
      const target = annotations.find((a) => a.id === drag.id);
      if (target) {
        onUpdateAnnotation(drag.id, { x: target.x, y: target.y, w: target.w, h: target.h }, true);
      }
    }

    setDrag(null);
    setLivePreviewAnn(null);
    setSnapGuides({ x: [], y: [] });
  };

  const startMove = (e: React.PointerEvent, ann: Annotation) => {
    if (activeTool !== 'select' || editingTextId === ann.id) return;
    e.stopPropagation();
    const isAdditive = e.shiftKey;
    onSelectAnnotation(ann.id, isAdditive);
    if (isAdditive) return;

    overlayRef.current?.setPointerCapture(e.pointerId);
    const activeGroupIds = selectedIds.includes(ann.id) ? selectedIds : [ann.id];
    const groupOrig = annotations
      .filter((a) => activeGroupIds.includes(a.id))
      .map((a) => ({
        id: a.id,
        x: a.x,
        y: a.y,
        start: 'start' in a ? a.start : undefined,
        end: 'end' in a ? a.end : undefined,
        points: 'points' in a ? a.points : undefined,
      }));
    const pt = toNormalized(e.clientX, e.clientY);
    setDrag({
      kind: 'move',
      id: ann.id,
      startMouse: pt,
      origX: ann.x,
      origY: ann.y,
      origStart: 'start' in ann ? ann.start : undefined,
      origEnd: 'end' in ann ? ann.end : undefined,
      origPoints: 'points' in ann ? ann.points : undefined,
      groupOrig,
      hasMoved: false,
    });
  };

  const startResize = (
    e: React.PointerEvent,
    ann: Annotation,
    handle: 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    e.stopPropagation();
    overlayRef.current?.setPointerCapture(e.pointerId);
    setDrag({
      kind: 'resize',
      id: ann.id,
      handle,
      origX: ann.x,
      origY: ann.y,
      origW: ann.w,
      origH: ann.h,
      hasMoved: false,
    });
  };

  const cursorClass =
    activeTool === 'select'
      ? 'cursor-default'
      : activeTool === 'text'
        ? 'cursor-text'
        : 'cursor-crosshair';

  const allRenderAnns = livePreviewAnn ? [...annotations, livePreviewAnn] : annotations;

  return (
    <div
      data-testid="pdf-page-container"
      className="relative bg-white pdf-sheet-shadow select-none shrink-0"
      style={{ width: cssW, height: cssH }}
    >
      {/* Underlying PDF rendered canvas */}
      <canvas
        ref={canvasRef}
        data-testid="pdf-canvas"
        aria-label={`PDF page ${pageIndex + 1}`}
        className="block w-full h-full"
      />

      {rendering && (
        <div className="pointer-events-none absolute inset-0 bg-white/30 transition-opacity" />
      )}

      {/* Crop margin visual dim mask */}
      {page.crop && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute inset-x-0 top-0 bg-black/25" style={{ height: `${page.crop.top * 100}%` }} />
          <div className="absolute inset-x-0 bottom-0 bg-black/25" style={{ height: `${page.crop.bottom * 100}%` }} />
          <div
            className="absolute left-0 bg-black/25"
            style={{
              top: `${page.crop.top * 100}%`,
              bottom: `${page.crop.bottom * 100}%`,
              width: `${page.crop.left * 100}%`,
            }}
          />
          <div
            className="absolute right-0 bg-black/25"
            style={{
              top: `${page.crop.top * 100}%`,
              bottom: `${page.crop.bottom * 100}%`,
              width: `${page.crop.right * 100}%`,
            }}
          />
          <div
            className="absolute border border-dashed border-[#2563EB]"
            style={{
              top: `${page.crop.top * 100}%`,
              right: `${page.crop.right * 100}%`,
              bottom: `${page.crop.bottom * 100}%`,
              left: `${page.crop.left * 100}%`,
            }}
          />
        </div>
      )}

      {/* Search match highlights */}
      {searchMatches.length > 0 && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {searchMatches.map((m, i) => (
            <div
              key={i}
              className="absolute bg-[#FACC15]/40 ring-1 ring-[#D97706] rounded-[2px]"
              style={{
                left: `${m.x * 100}%`,
                top: `${m.y * 100}%`,
                width: `${m.w * 100}%`,
                height: `${m.h * 100}%`,
              }}
            />
          ))}
        </div>
      )}

      {/* Watermark live preview */}
      {watermark.enabled && (watermark.mode === 'image' ? watermark.imageDataUrl : watermark.text.trim()) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {watermark.mode === 'image' && watermark.imageDataUrl ? (
            <div className="w-full h-full flex items-center justify-center">
              <img
                src={watermark.imageDataUrl}
                alt=""
                className="max-w-[48%] max-h-[48%] object-contain"
                style={{ opacity: watermark.opacity }}
              />
            </div>
          ) : watermark.layout === 'tile' ? (
            <div className="w-full h-full grid grid-cols-2 grid-rows-3 place-items-center">
              {Array.from({ length: 6 }).map((_, i) => (
                <span
                  key={i}
                  className="font-bold whitespace-nowrap select-none"
                  style={{
                    color: watermark.color,
                    opacity: watermark.opacity,
                    fontSize: `${watermark.fontSize * zoom * 0.7}px`,
                    transform: `rotate(${watermark.rotation}deg)`,
                    fontFamily: containsBengali(watermark.text) ? '"Noto Sans Bengali", sans-serif' : undefined,
                  }}
                >
                  {watermark.text}
                </span>
              ))}
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span
                className="font-bold whitespace-nowrap select-none"
                style={{
                  color: watermark.color,
                  opacity: watermark.opacity,
                  fontSize: `${watermark.fontSize * zoom}px`,
                  transform: `rotate(${watermark.rotation}deg)`,
                  fontFamily: containsBengali(watermark.text) ? '"Noto Sans Bengali", sans-serif' : undefined,
                }}
              >
                {watermark.text}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Page Number live preview */}
      {pageNumbers.enabled && !(pageNumbers.skipFirst && pageIndex === 0) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 flex font-normal select-none"
          style={{
            top: pageNumbers.position.startsWith('top') ? `${22 * zoom}px` : undefined,
            bottom: pageNumbers.position.startsWith('bottom') ? `${22 * zoom}px` : undefined,
            paddingLeft: `${34 * zoom}px`,
            paddingRight: `${34 * zoom}px`,
            justifyContent: pageNumbers.position.endsWith('left')
              ? 'flex-start'
              : pageNumbers.position.endsWith('right')
                ? 'flex-end'
                : 'center',
            fontSize: `${pageNumbers.fontSize * zoom}px`,
            color: pageNumbers.color,
            fontFamily: containsBengali(pageNumbers.prefix) ? '"Noto Sans Bengali", sans-serif' : undefined,
          }}
        >
          {formatPageNumberLabel(pageIndex, totalPages, pageNumbers)}
        </div>
      )}

      {/* SVG layer for freehand strokes, highlights, and vector shapes */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full"
        viewBox={`0 0 ${dispW} ${dispH}`}
        preserveAspectRatio="none"
      >
        {allRenderAnns.map((ann) => {
          if (ann.type === 'draw' || ann.type === 'highlight') {
            if (ann.points.length < 2) return null;
            const d = ann.points
              .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * dispW).toFixed(2)} ${(p.y * dispH).toFixed(2)}`)
              .join(' ');
            return (
              <path
                key={ann.id}
                d={d}
                fill="none"
                stroke={ann.strokeColor}
                strokeWidth={ann.strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={ann.type === 'highlight' ? Math.min(ann.opacity, 0.35) : ann.opacity}
              />
            );
          }

          if (ann.type === 'rect') {
            return (
              <rect
                key={ann.id}
                x={ann.x * dispW}
                y={ann.y * dispH}
                width={ann.w * dispW}
                height={ann.h * dispH}
                fill={ann.fillColor || 'none'}
                fillOpacity={ann.fillColor ? ann.opacity : 0}
                stroke={ann.strokeColor}
                strokeWidth={ann.strokeWidth}
                strokeOpacity={ann.opacity}
              />
            );
          }

          if (ann.type === 'ellipse') {
            return (
              <ellipse
                key={ann.id}
                cx={(ann.x + ann.w / 2) * dispW}
                cy={(ann.y + ann.h / 2) * dispH}
                rx={(ann.w / 2) * dispW}
                ry={(ann.h / 2) * dispH}
                fill={ann.fillColor || 'none'}
                fillOpacity={ann.fillColor ? ann.opacity : 0}
                stroke={ann.strokeColor}
                strokeWidth={ann.strokeWidth}
                strokeOpacity={ann.opacity}
              />
            );
          }

          if (ann.type === 'line' || ann.type === 'arrow') {
            const x1 = (ann.start ? ann.start.x : ann.x) * dispW;
            const y1 = (ann.start ? ann.start.y : ann.y) * dispH;
            const x2 = (ann.end ? ann.end.x : ann.x + ann.w) * dispW;
            const y2 = (ann.end ? ann.end.y : ann.y + ann.h) * dispH;
            const wing =
              ann.type === 'arrow'
                ? computeArrowHead(x1, y1, x2, y2, Math.max(8, ann.strokeWidth * 4.5))
                : null;
            return (
              <g key={ann.id} stroke={ann.strokeColor} strokeWidth={ann.strokeWidth} strokeOpacity={ann.opacity} strokeLinecap="round">
                <line x1={x1} y1={y1} x2={x2} y2={y2} />
                {wing && (
                  <>
                    <line x1={x2} y1={y2} x2={wing.leftX} y2={wing.leftY} />
                    <line x1={x2} y1={y2} x2={wing.rightX} y2={wing.rightY} />
                  </>
                )}
              </g>
            );
          }

          return null;
        })}
      </svg>

      {/* Interactive overlay for placing, moving, resizing, and editing annotations */}
      <div
        ref={overlayRef}
        data-testid="annotation-overlay"
        data-ann-count={annotations.length}
        onPointerDown={handleOverlayPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`absolute inset-0 touch-none ${cursorClass}`}
      >
        {/* Clickable existing PDF text lines (Edit Text tool) */}
        {activeTool === 'editText' &&
          textLines.map((ln) => (
            <button
              key={ln.id}
              type="button"
              data-ann-control="true"
              aria-label={`Edit text: ${ln.text.slice(0, 40)}`}
              onClick={(e) => {
                e.stopPropagation();
                onActivatePage?.();
                const id = createId('edtxt');
                const padW = clamp(ln.w + 0.04, 0.08, 1 - ln.x);
                const padH = clamp(ln.h + 0.012, 0.025, 1 - ln.y);
                onAddAnnotation(
                  {
                    id,
                    pageId: page.id,
                    type: 'text',
                    x: ln.x,
                    y: ln.y,
                    w: padW,
                    h: padH,
                    opacity: 1,
                    text: ln.text,
                    fontSize: clamp(ln.fontSizePt, 8, 40),
                    fontFamily: containsBengali(ln.text) ? 'bengali' : 'sans',
                    color: '#111318',
                    backgroundColor: '#FFFFFF',
                    bold: false,
                    italic: false,
                    align: 'left',
                  },
                  true
                );
                setEditingTextId(id);
                onToolDone?.();
              }}
              style={{
                left: `${ln.x * 100}%`,
                top: `${ln.y * 100}%`,
                width: `${ln.w * 100}%`,
                height: `${ln.h * 100}%`,
              }}
              className="absolute border border-dashed border-[#2563EB]/60 bg-[#2563EB]/5 hover:bg-[#2563EB]/15 hover:border-[#2563EB] rounded-[2px] cursor-text transition-colors"
            />
          ))}

        {/* Live snap alignment guides during drag */}
        {snapGuides.x.map((gx, i) => (
          <div
            key={`gx_${i}`}
            data-testid="snap-guide-x"
            className="absolute top-0 bottom-0 w-px border-l border-dashed border-[#2563EB] pointer-events-none z-20"
            style={{ left: `${gx * 100}%` }}
          />
        ))}
        {snapGuides.y.map((gy, i) => (
          <div
            key={`gy_${i}`}
            data-testid="snap-guide-y"
            className="absolute left-0 right-0 h-px border-t border-dashed border-[#2563EB] pointer-events-none z-20"
            style={{ top: `${gy * 100}%` }}
          />
        ))}

        {allRenderAnns.map((ann) => {
          const isSelected = (selectedId === ann.id || selectedIds.includes(ann.id)) && ann.id !== 'preview';
          const isEditingText = editingTextId === ann.id;
          const useBn = ann.type === 'text' && (ann.fontFamily === 'bengali' || containsBengali(ann.text));
          const fontFam =
            ann.type === 'text'
              ? useBn
                ? '"Noto Sans Bengali", "DM Sans", system-ui, sans-serif'
                : ann.fontFamily === 'serif'
                  ? 'Georgia, serif'
                  : ann.fontFamily === 'mono'
                    ? '"JetBrains Mono", ui-monospace, monospace'
                    : '"DM Sans", "Noto Sans Bengali", system-ui, sans-serif'
              : undefined;

          return (
            <div
              key={ann.id}
              onPointerDown={(e) => startMove(e, ann)}
              onDoubleClick={() => {
                if (ann.type === 'text') {
                  onSelectAnnotation(ann.id);
                  setEditingTextId(ann.id);
                } else if (ann.type === 'checkbox') {
                  onUpdateAnnotation(ann.id, { checked: !ann.checked }, true);
                }
              }}
              style={{
                left: `${ann.x * 100}%`,
                top: `${ann.y * 100}%`,
                width: `${ann.w * 100}%`,
                height: `${ann.h * 100}%`,
              }}
              className={`absolute ${
                activeTool === 'select' && ann.id !== 'preview' ? 'pointer-events-auto cursor-move' : 'pointer-events-none'
              } ${isSelected ? 'ring-1.5 ring-[#2563EB]' : ''}`}
            >
              {(ann.type === 'whiteout' || ann.type === 'redact') && (
                <div
                  className="w-full h-full"
                  style={{ backgroundColor: ann.fillColor || (ann.type === 'redact' ? '#000000' : '#FFFFFF') }}
                />
              )}

              {ann.type === 'text' && (
                isEditingText ? (
                  <textarea
                    data-ann-control="true"
                    autoFocus
                    aria-label="Edit text annotation"
                    value={ann.text}
                    placeholder="Type text..."
                    onChange={(e) =>
                      onUpdateAnnotation(ann.id, { text: e.target.value }, false)
                    }
                    onBlur={() => {
                      setEditingTextId(null);
                      if (!ann.text.trim() && !ann.backgroundColor) {
                        onUpdateAnnotation(ann.id, { text: 'Text' }, true);
                      } else {
                        onUpdateAnnotation(ann.id, { text: ann.text }, true);
                      }
                    }}
                    className="w-full h-full resize-none outline-none border-none overflow-hidden"
                    style={{
                      fontFamily: fontFam,
                      fontSize: `${ann.fontSize * zoom}px`,
                      fontWeight: ann.bold ? 700 : 400,
                      fontStyle: ann.italic ? 'italic' : 'normal',
                      color: ann.color,
                      backgroundColor: ann.backgroundColor || 'rgba(255,255,255,0.85)',
                      textAlign: ann.align,
                      lineHeight: 1.28,
                      padding: `${3 * zoom}px ${4 * zoom}px`,
                      opacity: ann.opacity,
                    }}
                  />
                ) : (
                  <div
                    className="w-full h-full overflow-hidden whitespace-pre-wrap break-words"
                    style={{
                      fontFamily: fontFam,
                      fontSize: `${ann.fontSize * zoom}px`,
                      fontWeight: ann.bold ? 700 : 400,
                      fontStyle: ann.italic ? 'italic' : 'normal',
                      color: ann.color,
                      backgroundColor: ann.backgroundColor || 'transparent',
                      textAlign: ann.align,
                      lineHeight: 1.28,
                      padding: `${3 * zoom}px ${4 * zoom}px`,
                      opacity: ann.opacity,
                    }}
                  >
                    {ann.text || 'Text'}
                  </div>
                )
              )}

              {(ann.type === 'image' || ann.type === 'signature') && (
                <img
                  src={ann.dataUrl}
                  alt={ann.type === 'signature' ? 'Signature' : 'Image'}
                  draggable={false}
                  className="w-full h-full object-contain block pointer-events-none"
                  style={{ opacity: ann.opacity }}
                />
              )}

              {ann.type === 'stamp' && (
                <div
                  className="w-full h-full flex items-center justify-center font-bold tracking-wider uppercase border-[2.5px] bg-white/20"
                  style={{
                    borderColor: ann.color,
                    color: ann.color,
                    opacity: ann.opacity,
                    fontSize: `${Math.min(ann.h * dispH * 0.48, 22) * zoom}px`,
                  }}
                >
                  {ann.label}
                </div>
              )}

              {ann.type === 'checkbox' && (
                <div
                  className="w-full h-full bg-white/95 flex items-center justify-center"
                  style={{
                    border: `1.5px solid ${ann.borderColor || ann.color}`,
                    opacity: ann.opacity,
                  }}
                >
                  {ann.checked && (
                    <svg viewBox="0 0 24 24" className="w-[75%] h-[75%]" fill="none">
                      {ann.variant === 'cross' ? (
                        <>
                          <path d="M5 5L19 19" stroke={ann.color} strokeWidth="3" strokeLinecap="round" />
                          <path d="M19 5L5 19" stroke={ann.color} strokeWidth="3" strokeLinecap="round" />
                        </>
                      ) : ann.variant === 'dot' ? (
                        <circle cx="12" cy="12" r="6" fill={ann.color} />
                      ) : (
                        <path
                          d="M4.5 12.5L9.5 17.5L19.5 6.5"
                          stroke={ann.color}
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                    </svg>
                  )}
                </div>
              )}

              {/* Resize handles on selected box */}
              {isSelected && !isEditingText && ann.type !== 'draw' && ann.type !== 'highlight' && (
                <>
                  {(['nw', 'ne', 'sw', 'se'] as const).map((handle) => {
                    const isSmall = ann.type === 'checkbox';
                    const sizeClass = isSmall ? 'w-2 h-2 border-[1.5px]' : 'w-3 h-3 border-2';
                    const posClass = isSmall
                      ? handle === 'nw'
                        ? '-top-2 -left-2 cursor-nwse-resize'
                        : handle === 'ne'
                          ? '-top-2 -right-2 cursor-nesw-resize'
                          : handle === 'sw'
                            ? '-bottom-2 -left-2 cursor-nesw-resize'
                            : '-bottom-2 -right-2 cursor-nwse-resize'
                      : handle === 'nw'
                        ? '-top-1.5 -left-1.5 cursor-nwse-resize'
                        : handle === 'ne'
                          ? '-top-1.5 -right-1.5 cursor-nesw-resize'
                          : handle === 'sw'
                            ? '-bottom-1.5 -left-1.5 cursor-nesw-resize'
                            : '-bottom-1.5 -right-1.5 cursor-nwse-resize';
                    return (
                      <div
                        key={handle}
                        data-ann-control="true"
                        onPointerDown={(e) => startResize(e, ann, handle)}
                        className={`absolute bg-white border-[#2563EB] rounded-xs ${sizeClass} ${posClass}`}
                      />
                    );
                  })}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
