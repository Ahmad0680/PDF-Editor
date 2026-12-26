import React, { useMemo, useState } from 'react';
import { Download, FilePlus2, LayoutGrid, X } from 'lucide-react';
import type { NupCount, NupOptions, NupOrientation, PaperSizeId } from '../types/pdf';
import {
  PAPER_SIZES,
  computeNupCellRects,
  computeNupGrid,
  computeNupSheetSizePt,
} from '../utils/pdfOps';
import type { TranslationDict } from '../i18n/translations';

const PAPER_ORDER: PaperSizeId[] = ['a4', 'a3', 'a5', 'letter', 'legal', 'tabloid'];
const NUP_COUNTS: NupCount[] = [2, 3, 4, 6, 9];

interface NupModalProps {
  open: boolean;
  totalPages: number;
  busy: boolean;
  onClose: () => void;
  onOpenAsNew: (opts: NupOptions) => void;
  onDownload: (opts: NupOptions) => void;
  t?: TranslationDict;
}

export const NupModal: React.FC<NupModalProps> = ({
  open,
  totalPages,
  busy,
  onClose,
  onOpenAsNew,
  onDownload,
  t,
}) => {
  const [paperSize, setPaperSize] = useState<PaperSizeId>('a4');
  const [pagesPerSheet, setPagesPerSheet] = useState<NupCount>(3);
  const [orientation, setOrientation] = useState<NupOrientation>('auto');
  const [marginPt, setMarginPt] = useState(18);
  const [gapPt, setGapPt] = useState(10);
  const [border, setBorder] = useState(true);

  const preview = useMemo(() => {
    const { widthPt, heightPt, effectiveOrientation } = computeNupSheetSizePt(
      paperSize,
      orientation,
      pagesPerSheet
    );
    const { cols, rows } = computeNupGrid(pagesPerSheet, effectiveOrientation);
    const cells = computeNupCellRects(widthPt, heightPt, cols, rows, marginPt, gapPt);
    const maxW = 240;
    const maxH = 148;
    const scale = Math.min(maxW / widthPt, maxH / heightPt);
    const sheets = Math.max(1, Math.ceil(totalPages / pagesPerSheet));
    return {
      widthPt,
      heightPt,
      effectiveOrientation,
      cols,
      rows,
      cells,
      scale,
      previewW: Math.round(widthPt * scale),
      previewH: Math.round(heightPt * scale),
      sheets,
    };
  }, [paperSize, orientation, pagesPerSheet, marginPt, gapPt, totalPages]);

  if (!open) return null;

  const opts: NupOptions = {
    paperSize,
    pagesPerSheet,
    orientation,
    marginPt,
    gapPt,
    border,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t?.nupTitle ?? 'Pages per Sheet'}
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9] flex items-center gap-2">
            <LayoutGrid className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
            {t?.nupTitle ?? 'Pages per Sheet'}
          </h2>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={t?.close ?? 'Close'}
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
          {/* Live proportional sheet preview */}
          <div className="rounded-xl bg-[#F3F4F6] dark:bg-[#0B0E14] border border-[#ECEEF2] dark:border-[#1E2536] py-4 px-3 flex flex-col items-center justify-center gap-2.5">
            <div
              data-testid="nup-preview-sheet"
              style={{ width: preview.previewW, height: preview.previewH }}
              className="relative bg-white shadow-sm border border-[#CBD5E1] shrink-0"
            >
              {preview.cells.map((cell, idx) => {
                const pageNum = idx + 1;
                const filled = pageNum <= totalPages;
                return (
                  <div
                    key={idx}
                    style={{
                      left: cell.x * preview.scale,
                      top: (preview.heightPt - cell.y - cell.height) * preview.scale,
                      width: cell.width * preview.scale,
                      height: cell.height * preview.scale,
                    }}
                    className={`absolute flex items-center justify-center text-[11px] font-mono tabular-nums transition-all ${
                      filled
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'bg-[#F8FAFC] text-[#94A3B8]'
                    } ${border ? 'border border-[#94A3B8]' : ''}`}
                  >
                    {filled ? pageNum : ''}
                  </div>
                );
              })}
            </div>
            <div className="text-xs font-mono tabular-nums text-[#4B5563] dark:text-[#94A3B8]">
              {PAPER_SIZES[paperSize].label} · {preview.effectiveOrientation} · {preview.cols}×{preview.rows} ·{' '}
              {t?.sheetsSummary
                ? t.sheetsSummary(totalPages, preview.sheets)
                : `${totalPages}p → ${preview.sheets} ${preview.sheets === 1 ? 'sheet' : 'sheets'}`}
            </div>
          </div>

          {/* Paper size presets */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
              {t?.paperSize ?? 'Paper size'}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PAPER_ORDER.map((id) => {
                const preset = PAPER_SIZES[id];
                const active = paperSize === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaperSize(id)}
                    className={`h-12 px-2 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#1D4ED8] dark:text-[#93C5FD]'
                        : 'border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-[#111318] dark:text-[#F1F5F9] hover:bg-[#F9FAFB] dark:hover:bg-[#242C40]'
                    }`}
                  >
                    <span className="text-xs font-semibold">{preset.label}</span>
                    <span className="text-[10px] font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8]">
                      {preset.dimLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pages per sheet + Orientation */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
                {t?.perSheet ?? 'Per sheet'}
              </span>
              <div className="grid grid-cols-5 gap-1.5">
                {NUP_COUNTS.map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setPagesPerSheet(cnt)}
                    className={`h-9 rounded-lg border text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer ${
                      pagesPerSheet === cnt
                        ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#1D4ED8] dark:text-[#93C5FD]'
                        : 'border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-[#111318] dark:text-[#F1F5F9] hover:bg-[#F9FAFB] dark:hover:bg-[#242C40]'
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
                {t?.orientation ?? 'Orientation'}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['auto', 'portrait', 'landscape'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setOrientation(mode)}
                    className={`h-9 px-1 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      orientation === mode
                        ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#1D4ED8] dark:text-[#93C5FD]'
                        : 'border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-[#111318] dark:text-[#F1F5F9] hover:bg-[#F9FAFB] dark:hover:bg-[#242C40]'
                    }`}
                  >
                    {mode === 'auto'
                      ? (t?.auto ?? 'Auto')
                      : mode === 'portrait'
                        ? (t?.portrait ?? 'Portrait')
                        : (t?.landscape ?? 'Landscape')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Margin, Gap, Border */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 pt-1">
            <label className="flex items-center gap-2 text-xs text-[#4B5563] dark:text-[#94A3B8]">
              <span>{t?.margin ?? 'Margin'}</span>
              <input
                type="range"
                min={0}
                max={48}
                step={2}
                value={marginPt}
                onChange={(e) => setMarginPt(Number(e.target.value))}
                className="w-20 accent-[#2563EB]"
              />
              <span className="font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9] w-8">
                {marginPt}pt
              </span>
            </label>

            <label className="flex items-center gap-2 text-xs text-[#4B5563] dark:text-[#94A3B8]">
              <span>{t?.gap ?? 'Gap'}</span>
              <input
                type="range"
                min={0}
                max={32}
                step={2}
                value={gapPt}
                onChange={(e) => setGapPt(Number(e.target.value))}
                className="w-20 accent-[#2563EB]"
              />
              <span className="font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9] w-8">
                {gapPt}pt
              </span>
            </label>

            <label className="flex items-center gap-1.5 text-xs font-medium text-[#374151] dark:text-[#CBD5E1] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={border}
                onChange={(e) => setBorder(e.target.checked)}
                className="accent-[#2563EB] w-3.5 h-3.5"
              />
              <span>{t?.cellBorder ?? 'Border'}</span>
            </label>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#ECEEF2] dark:border-[#1E2536] flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-9 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] text-sm font-medium text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer disabled:opacity-50"
          >
            {t?.cancel ?? 'Cancel'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onOpenAsNew(opts)}
            className="h-9 px-3.5 rounded-lg border border-[#2563EB] text-[#1D4ED8] dark:text-[#93C5FD] hover:bg-[#EFF6FF] dark:hover:bg-[#172554]/50 text-sm font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <FilePlus2 className="w-4 h-4" />
            {busy ? '...' : (t?.openAsNewPdf ?? 'Open as new PDF')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDownload(opts)}
            className="h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {busy ? '...' : (t?.downloadPdf ?? 'Download PDF')}
          </button>
        </div>
      </div>
    </div>
  );
};
