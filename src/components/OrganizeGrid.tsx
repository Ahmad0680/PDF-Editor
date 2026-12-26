import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  FilePlus2,
  Files,
  ImagePlus,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import type { PdfPageItem } from '../types/pdf';
import { PageThumbnail } from './PageThumbnail';

interface OrganizeGridProps {
  pages: PdfPageItem[];
  sources: Map<string, Uint8Array>;
  activePageId: string;
  onEditPage: (pageId: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRotate: (pageId: string, delta: number) => void;
  onRotateAll: (delta: number) => void;
  onDuplicate: (pageId: string) => void;
  onDelete: (pageId: string) => void;
  onBulkRotate: (ids: string[], delta: number) => void;
  onBulkDelete: (ids: string[]) => void;
  onExtractSelected: (indices: number[]) => void;
  onAddBlank: () => void;
  onMergePdf: () => void;
  onAddImagePage: () => void;
}

export const OrganizeGrid: React.FC<OrganizeGridProps> = ({
  pages,
  sources,
  activePageId,
  onEditPage,
  onReorder,
  onRotate,
  onRotateAll,
  onDuplicate,
  onDelete,
  onBulkRotate,
  onBulkDelete,
  onExtractSelected,
  onAddBlank,
  onMergePdf,
  onAddImagePage,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedIndices = pages
    .map((p, idx) => (selectedIds.includes(p.id) ? idx : -1))
    .filter((idx) => idx >= 0);

  return (
    <main className="flex-1 overflow-y-auto bg-[#F3F4F6] dark:bg-[#0B0E14] flex flex-col">
      <div className="sticky top-0 z-10 px-4 md:px-6 h-12 bg-white dark:bg-[#111520] border-b border-[#E2E4E9] dark:border-[#1E2536] flex items-center justify-between gap-3 overflow-x-auto shrink-0">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAddBlank}
            className="h-8 px-3 rounded-lg bg-[#F3F4F6] dark:bg-[#181E2E] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            Blank
          </button>
          <button
            type="button"
            onClick={onMergePdf}
            className="h-8 px-3 rounded-lg bg-[#F3F4F6] dark:bg-[#181E2E] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Files className="w-3.5 h-3.5" />
            Merge
          </button>
          <button
            type="button"
            onClick={onAddImagePage}
            className="h-8 px-3 rounded-lg bg-[#F3F4F6] dark:bg-[#181E2E] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            Image
          </button>
          <button
            type="button"
            onClick={() => onRotateAll(90)}
            className="h-8 px-3 rounded-lg bg-[#F3F4F6] dark:bg-[#181E2E] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Rotate all
          </button>
          <span className="h-4 w-px bg-[#E2E4E9] dark:bg-[#1E2536] mx-1" aria-hidden="true" />
          <span className="text-xs font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8]" data-testid="organize-page-count">
            {pages.length} pages
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {selectedIds.length > 0 ? (
            <>
              <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] mr-1 tabular-nums">
                {selectedIds.length} selected
              </span>
              <button
                type="button"
                onClick={() => onBulkRotate(selectedIds, 90)}
                className="h-8 px-2.5 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-1 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Rotate
              </button>
              <button
                type="button"
                onClick={() => onExtractSelected(selectedIndices)}
                className="h-8 px-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-medium text-white flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Extract
              </button>
              {selectedIds.length < pages.length && (
                <button
                  type="button"
                  onClick={() => {
                    onBulkDelete(selectedIds);
                    setSelectedIds([]);
                  }}
                  className="h-8 px-2.5 rounded-lg border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#451A1A] text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5] flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="h-8 px-2 rounded-lg text-xs font-medium text-[#6B7280] dark:text-[#94A3B8] cursor-pointer"
              >
                Clear
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setSelectedIds(pages.map((p) => p.id))}
              className="h-8 px-2.5 rounded-lg text-xs font-medium text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
            >
              Select all
            </button>
          )}
        </div>
      </div>

      <div className="p-6 max-w-6xl w-full mx-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5 items-stretch">
        {pages.map((page, idx) => {
          const isSelected = selectedIds.includes(page.id);
          const isActive = page.id === activePageId;
          const isOver = overIdx === idx && dragIdx !== null && dragIdx !== idx;
          return (
            <div
              key={page.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIdx(idx);
              }}
              onDragLeave={() => setOverIdx((cur) => (cur === idx ? null : cur))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== idx) {
                  onReorder(dragIdx, idx);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              className={`group flex flex-col gap-2 p-2.5 rounded-xl bg-white dark:bg-[#111520] border transition-all ${
                isOver
                  ? 'border-[#2563EB] ring-2 ring-[#2563EB]/30'
                  : isSelected
                    ? 'border-[#2563EB] ring-1 ring-[#2563EB]/40'
                    : isActive
                      ? 'border-[#94A3B8] dark:border-[#475569]'
                      : 'border-[#E2E4E9] dark:border-[#1E2536] hover:border-[#CBD0DA] dark:hover:border-[#334155]'
              } ${dragIdx === idx ? 'opacity-50' : ''}`}
            >
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleSelect(page.id)}
                  aria-label={`Select page ${idx + 1}`}
                  aria-pressed={isSelected}
                  className={`absolute top-1.5 left-1.5 z-10 w-6 h-6 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white/90 dark:bg-[#181E2E]/90 border-[#CBD0DA] dark:border-[#475569] text-transparent hover:border-[#2563EB]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={3} />
                </button>

                <button
                  type="button"
                  onClick={() => onEditPage(page.id)}
                  aria-label={`Open page ${idx + 1} in editor`}
                  className="w-full aspect-[3/4] bg-[#F8F9FB] dark:bg-[#0B0E14] rounded border border-[#ECEEF2] dark:border-[#1E2536] p-1.5 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB]"
                >
                  <PageThumbnail page={page} sources={sources} targetWidth={240} alt={`Page ${idx + 1}`} />
                </button>
              </div>

              <div className="flex items-center justify-between px-0.5">
                <span className="text-xs font-mono tabular-nums text-[#374151] dark:text-[#CBD5E1] font-medium">
                  {idx + 1}
                  {page.rotation !== 0 ? ` · ${page.rotation}°` : ''}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onReorder(idx, idx - 1)}
                    disabled={idx === 0}
                    aria-label={`Move page ${idx + 1} left`}
                    className="h-6 w-6 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReorder(idx, idx + 1)}
                    disabled={idx === pages.length - 1}
                    aria-label={`Move page ${idx + 1} right`}
                    className="h-6 w-6 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-[#F1F3F6] dark:border-[#1E2536]">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onRotate(page.id, -90)}
                    aria-label={`Rotate page ${idx + 1} left`}
                    className="h-7 w-7 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRotate(page.id, 90)}
                    aria-label={`Rotate page ${idx + 1} right`}
                    className="h-7 w-7 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicate(page.id)}
                    aria-label={`Duplicate page ${idx + 1}`}
                    className="h-7 w-7 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(page.id)}
                  disabled={pages.length <= 1}
                  aria-label={`Delete page ${idx + 1}`}
                  className="h-7 w-7 rounded flex items-center justify-center text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#451A1A] disabled:opacity-25 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
};
