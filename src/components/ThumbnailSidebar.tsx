import React, { useState } from 'react';
import { Copy, Plus, RotateCw, Trash2 } from 'lucide-react';
import type { PdfPageItem } from '../types/pdf';
import { PageThumbnail } from './PageThumbnail';

interface ThumbnailSidebarProps {
  pages: PdfPageItem[];
  sources: Map<string, Uint8Array>;
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRotate: (pageId: string) => void;
  onDuplicate: (pageId: string) => void;
  onDelete: (pageId: string) => void;
  onAddBlank: () => void;
}

export const ThumbnailSidebar: React.FC<ThumbnailSidebarProps> = ({
  pages,
  sources,
  activePageId,
  onSelectPage,
  onReorder,
  onRotate,
  onDuplicate,
  onDelete,
  onAddBlank,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  return (
    <aside
      aria-label="Pages"
      className="w-44 md:w-40 lg:w-44 h-full bg-[#F8F9FB] dark:bg-[#0E121B] border-r border-[#E2E4E9] dark:border-[#1E2536] flex flex-col shrink-0 z-30 shadow-xl md:shadow-none"
    >
      <div className="h-9 px-3 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between shrink-0">
        <span className="text-xs font-medium text-[#4B5563] dark:text-[#94A3B8] tabular-nums">
          {pages.length} {pages.length === 1 ? 'page' : 'pages'}
        </span>
        <button
          type="button"
          onClick={onAddBlank}
          aria-label="Add blank page"
          title="Add blank page"
          className="h-6 w-6 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#E5E7EB] dark:hover:bg-[#1E2536] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
        {pages.map((page, index) => {
          const isActive = page.id === activePageId;
          const isOver = overIdx === index && dragIdx !== null && dragIdx !== index;
          return (
            <div
              key={page.id}
              draggable
              onDragStart={() => setDragIdx(index)}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIdx(index);
              }}
              onDragLeave={() => setOverIdx((cur) => (cur === index ? null : cur))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== index) {
                  onReorder(dragIdx, index);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              className={`group relative rounded-lg p-1.5 transition-all ${
                isOver ? 'ring-2 ring-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/40' : ''
              } ${dragIdx === index ? 'opacity-50' : ''}`}
            >
              <button
                type="button"
                onClick={() => onSelectPage(page.id)}
                aria-label={`Go to page ${index + 1}`}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full block rounded-md transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                  isActive
                    ? 'ring-2 ring-[#2563EB] ring-offset-1 ring-offset-[#F8F9FB] dark:ring-offset-[#0E121B]'
                    : 'hover:ring-1 hover:ring-[#CBD0DA] dark:hover:ring-[#334155]'
                }`}
              >
                <PageThumbnail page={page} sources={sources} targetWidth={160} alt={`Page ${index + 1}`} />
              </button>

              <div className="mt-1.5 flex items-center justify-between px-0.5">
                <span className="text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8]">
                  {index + 1}
                  {page.rotation !== 0 ? ` · ${page.rotation}°` : ''}
                </span>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => onRotate(page.id)}
                    aria-label={`Rotate page ${index + 1}`}
                    title="Rotate 90°"
                    className="h-5 w-5 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#E5E7EB] dark:hover:bg-[#1E2536] cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicate(page.id)}
                    aria-label={`Duplicate page ${index + 1}`}
                    title="Duplicate"
                    className="h-5 w-5 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#E5E7EB] dark:hover:bg-[#1E2536] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDelete(page.id)}
                      aria-label={`Delete page ${index + 1}`}
                      title="Delete"
                      className="h-5 w-5 rounded flex items-center justify-center text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEE2E2] dark:hover:bg-[#451A1A] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
