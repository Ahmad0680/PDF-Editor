import React, { useEffect, useState } from 'react';
import type { PdfPageItem } from '../types/pdf';
import { getDisplayedPageSize } from '../utils/pdfOps';
import { renderPageThumbnail } from '../utils/pdfRenderer';

interface PageThumbnailProps {
  page: PdfPageItem;
  sources: Map<string, Uint8Array>;
  targetWidth?: number;
  alt: string;
}

export const PageThumbnail: React.FC<PageThumbnailProps> = ({
  page,
  sources,
  targetWidth = 180,
  alt,
}) => {
  const [src, setSrc] = useState<string | null>(null);
  const { width, height } = getDisplayedPageSize(page);
  const aspect = width / Math.max(1, height);

  useEffect(() => {
    let active = true;
    if (page.kind === 'blank') {
      setSrc(null);
      return;
    }
    renderPageThumbnail(page, sources, targetWidth)
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        if (active) setSrc(null);
      });
    return () => {
      active = false;
    };
  }, [page.id, page.kind, page.sourceKey, page.sourcePageIndex, page.imageDataUrl, page.rotation, sources, targetWidth]);

  return (
    <div
      className="max-w-full max-h-full w-full bg-white rounded border border-[#E2E4E9] dark:border-[#2A3347] overflow-hidden flex items-center justify-center"
      style={{ aspectRatio: `${aspect}` }}
    >
      {src ? (
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="w-full h-full object-contain block select-none"
        />
      ) : (
        <div className="w-full h-full bg-white" />
      )}
    </div>
  );
};
