import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  RotateCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { Annotation, PdfPageItem } from '../types/pdf';
import { getDisplayedPageSize } from '../utils/pdfOps';
import { extractDocumentTextByPage } from '../utils/pdfRenderer';
import { PageThumbnail } from './PageThumbnail';

interface TableViewProps {
  pages: PdfPageItem[];
  sources: Map<string, Uint8Array>;
  annotations: Annotation[];
  onOpenPage: (pageId: string) => void;
  onRotate: (pageId: string) => void;
  onDuplicate: (pageId: string) => void;
  onDelete: (pageId: string) => void;
  onExtract: (pageIndex: number) => void;
}

export const TableView: React.FC<TableViewProps> = ({
  pages,
  sources,
  annotations,
  onOpenPage,
  onRotate,
  onDuplicate,
  onDelete,
  onExtract,
}) => {
  const [query, setQuery] = useState('');
  const [textMap, setTextMap] = useState<Map<string, string>>(() => new Map());

  useEffect(() => {
    let cancelled = false;
    extractDocumentTextByPage(pages, sources)
      .then((map) => {
        if (!cancelled) setTextMap(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pages, sources]);

  const rows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of annotations) {
      counts.set(a.pageId, (counts.get(a.pageId) ?? 0) + 1);
    }
    const q = query.trim().toLowerCase();
    return pages
      .map((page, index) => {
        const size = getDisplayedPageSize(page);
        const text = textMap.get(page.id) ?? '';
        const snippet = text.replace(/\s+/g, ' ').trim().slice(0, 96);
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        return {
          page,
          index,
          width: Math.round(size.width),
          height: Math.round(size.height),
          orientation: size.width > size.height ? 'Landscape' : 'Portrait',
          annCount: counts.get(page.id) ?? 0,
          snippet,
          words,
        };
      })
      .filter((row) => {
        if (!q) return true;
        return (
          String(row.index + 1).includes(q) ||
          row.snippet.toLowerCase().includes(q) ||
          row.orientation.toLowerCase().includes(q)
        );
      });
  }, [pages, annotations, textMap, query]);

  return (
    <main className="flex-1 overflow-y-auto bg-[#F3F4F6] dark:bg-[#0B0E14] flex flex-col">
      <div className="sticky top-0 z-10 px-4 md:px-6 h-12 bg-white dark:bg-[#111520] border-b border-[#E2E4E9] dark:border-[#1E2536] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-56 sm:w-72">
            <Search className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter pages..."
              aria-label="Filter pages"
              className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#F3F4F6] dark:bg-[#181E2E] text-xs text-[#111318] dark:text-[#F1F5F9] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
            />
          </div>
          <span className="text-xs font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8] whitespace-nowrap">
            {rows.length} / {pages.length}
          </span>
        </div>
      </div>

      <div className="p-4 md:p-6 max-w-6xl w-full mx-auto">
        <div className="bg-white dark:bg-[#111520] border border-[#E2E4E9] dark:border-[#1E2536] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#E2E4E9] dark:border-[#1E2536] text-[11px] font-medium text-[#6B7280] dark:text-[#94A3B8]">
                <th className="py-2.5 pl-4 pr-2 w-14">#</th>
                <th className="py-2.5 px-2 w-16">Preview</th>
                <th className="py-2.5 px-3">Content</th>
                <th className="py-2.5 px-3 w-32">Size</th>
                <th className="py-2.5 px-3 w-20 text-right">Words</th>
                <th className="py-2.5 px-3 w-20 text-right">Edits</th>
                <th className="py-2.5 px-3 w-20 text-right">Angle</th>
                <th className="py-2.5 pl-2 pr-4 w-40 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEEF2] dark:divide-[#1E2536] text-xs">
              {rows.map((r) => (
                <tr
                  key={r.page.id}
                  className="hover:bg-[#F9FAFB] dark:hover:bg-[#181E2E]/70 transition-colors"
                >
                  <td className="py-2 pl-4 pr-2 font-mono tabular-nums font-medium text-[#111318] dark:text-[#F1F5F9]">
                    {r.index + 1}
                  </td>
                  <td className="py-2 px-2">
                    <button
                      type="button"
                      onClick={() => onOpenPage(r.page.id)}
                      aria-label={`Open page ${r.index + 1}`}
                      className="w-10 block rounded overflow-hidden cursor-pointer hover:ring-2 hover:ring-[#2563EB]"
                    >
                      <PageThumbnail page={r.page} sources={sources} targetWidth={96} alt={`Page ${r.index + 1}`} />
                    </button>
                  </td>
                  <td className="py-2 px-3 max-w-xs">
                    <button
                      type="button"
                      onClick={() => onOpenPage(r.page.id)}
                      className="text-left text-[#111318] dark:text-[#E2E8F0] hover:text-[#2563EB] dark:hover:text-[#60A5FA] truncate block max-w-full cursor-pointer"
                    >
                      {r.snippet || (r.page.kind === 'blank' ? 'Blank page' : r.page.kind === 'image' ? 'Image page' : 'Scanned / visual page')}
                    </button>
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums text-[#4B5563] dark:text-[#94A3B8] whitespace-nowrap">
                    {r.width} × {r.height}
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums text-right text-[#4B5563] dark:text-[#94A3B8]">
                    {r.words}
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums text-right text-[#4B5563] dark:text-[#94A3B8]">
                    {r.annCount}
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums text-right text-[#4B5563] dark:text-[#94A3B8]">
                    {r.page.rotation}°
                  </td>
                  <td className="py-2 pl-2 pr-4">
                    <div className="flex items-center justify-end gap-0.5">
                      <button
                        type="button"
                        onClick={() => onOpenPage(r.page.id)}
                        aria-label={`Edit page ${r.index + 1}`}
                        title="Open"
                        className="h-7 w-7 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRotate(r.page.id)}
                        aria-label={`Rotate page ${r.index + 1}`}
                        title="Rotate 90°"
                        className="h-7 w-7 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicate(r.page.id)}
                        aria-label={`Duplicate page ${r.index + 1}`}
                        title="Duplicate"
                        className="h-7 w-7 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onExtract(r.index)}
                        aria-label={`Extract page ${r.index + 1}`}
                        title="Extract"
                        className="h-7 w-7 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={pages.length <= 1}
                        onClick={() => onDelete(r.page.id)}
                        aria-label={`Delete page ${r.index + 1}`}
                        title="Delete"
                        className="h-7 w-7 rounded flex items-center justify-center text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEE2E2] dark:hover:bg-[#451A1A] disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-[#6B7280] dark:text-[#94A3B8]">
                    No matching pages
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
};
