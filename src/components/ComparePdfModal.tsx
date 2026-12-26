import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Upload, X } from 'lucide-react';
import type { PdfPageItem } from '../types/pdf';
import { inspectPdfSource } from '../utils/pdfEngine';
import { createId } from '../utils/pdfOps';
import { PageThumbnail } from './PageThumbnail';

interface ComparePdfModalProps {
  open: boolean;
  pages: PdfPageItem[];
  sources: Map<string, Uint8Array>;
  onClose: () => void;
}

export const ComparePdfModal: React.FC<ComparePdfModalProps> = ({
  open,
  pages,
  sources,
  onClose,
}) => {
  const [rightPages, setRightPages] = useState<PdfPageItem[]>([]);
  const [rightSources, setRightSources] = useState<Map<string, Uint8Array>>(() => new Map());
  const [rightName, setRightName] = useState('');
  const [pageIdx, setPageIdx] = useState(0);

  useEffect(() => {
    if (open) setPageIdx(0);
  }, [open]);

  if (!open) return null;

  const maxCount = Math.max(pages.length, rightPages.length);
  const leftPage = pages[pageIdx] ?? null;
  const rightPage = rightPages[pageIdx] ?? null;

  const pickRightFile = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf,.pdf';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      const bytes = new Uint8Array(await f.arrayBuffer());
      const key = createId('cmp');
      const extracted = await inspectPdfSource(bytes, key);
      setRightSources(new Map([[key, bytes]]));
      setRightPages(extracted);
      setRightName(f.name);
      setPageIdx(0);
    };
    input.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compare PDFs"
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl h-[86vh] bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl flex flex-col overflow-hidden">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between gap-4 shrink-0">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">Compare PDFs</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={pickRightFile}
              className="h-8 px-3 rounded-lg bg-[#F3F4F6] dark:bg-[#181E2E] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {rightName || 'Select PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#ECEEF2] dark:divide-[#1E2536] bg-[#ECEEF2] dark:bg-[#0B0E14]">
          <div className="p-4 flex items-center justify-center overflow-auto">
            {leftPage ? (
              <div className="w-full max-w-md">
                <PageThumbnail page={leftPage} sources={sources} targetWidth={640} alt={`Current page ${pageIdx + 1}`} />
              </div>
            ) : (
              <span className="text-xs text-[#6B7280] dark:text-[#94A3B8]">No page</span>
            )}
          </div>
          <div className="p-4 flex items-center justify-center overflow-auto">
            {rightPage ? (
              <div className="w-full max-w-md">
                <PageThumbnail page={rightPage} sources={rightSources} targetWidth={640} alt={`Compared page ${pageIdx + 1}`} />
              </div>
            ) : (
              <button
                type="button"
                onClick={pickRightFile}
                className="px-5 py-3 rounded-xl border border-dashed border-[#94A3B8] text-sm font-medium text-[#374151] dark:text-[#CBD5E1] hover:border-[#2563EB] cursor-pointer"
              >
                Open second PDF
              </button>
            )}
          </div>
        </div>

        <div className="h-12 px-4 border-t border-[#ECEEF2] dark:border-[#1E2536] bg-white dark:bg-[#111520] flex items-center justify-center gap-2 shrink-0">
          <button
            type="button"
            disabled={pageIdx <= 0}
            onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
            aria-label="Previous page"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 text-xs font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9]">
            {pageIdx + 1} / {Math.max(1, maxCount)}
          </span>
          <button
            type="button"
            disabled={pageIdx >= maxCount - 1}
            onClick={() => setPageIdx((i) => Math.min(maxCount - 1, i + 1))}
            aria-label="Next page"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
