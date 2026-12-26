import React, { useState } from 'react';
import {
  Download,
  FileArchive,
  FileCode2,
  FileText,
  ImagePlus,
  LayoutGrid,
  Scissors,
  Wrench,
  X,
} from 'lucide-react';
import type {
  DocumentMetadata,
  PageNumberConfig,
  WatermarkConfig,
} from '../types/pdf';
import { parsePageRanges } from '../utils/pdfOps';

interface WatermarkModalProps {
  open: boolean;
  value: WatermarkConfig;
  onClose: () => void;
  onApply: (cfg: WatermarkConfig) => void;
}

export const WatermarkModal: React.FC<WatermarkModalProps> = ({ open, value, onClose, onApply }) => {
  const [draft, setDraft] = useState<WatermarkConfig>(value);

  React.useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  if (!open) return null;

  const pickImage = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        setDraft((prev) => ({
          ...prev,
          enabled: true,
          mode: 'image',
          imageDataUrl: String(reader.result),
        }));
      };
      reader.readAsDataURL(f);
    };
    input.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Watermark"
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl overflow-hidden">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">Watermark</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center p-0.5 bg-[#F3F4F6] dark:bg-[#181E2E] rounded-lg">
              <button
                type="button"
                onClick={() => setDraft({ ...draft, mode: 'text', enabled: true })}
                className={`px-3 h-7 text-xs font-medium rounded-md cursor-pointer ${
                  draft.mode === 'text'
                    ? 'bg-white dark:bg-[#242C40] text-[#111318] dark:text-[#F1F5F9] shadow-xs'
                    : 'text-[#4B5563] dark:text-[#94A3B8]'
                }`}
              >
                Text
              </button>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, mode: 'image', enabled: true })}
                className={`px-3 h-7 text-xs font-medium rounded-md cursor-pointer ${
                  draft.mode === 'image'
                    ? 'bg-white dark:bg-[#242C40] text-[#111318] dark:text-[#F1F5F9] shadow-xs'
                    : 'text-[#4B5563] dark:text-[#94A3B8]'
                }`}
              >
                Image
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#111318] dark:text-[#F1F5F9]">
              <span>On</span>
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                className="w-4 h-4 accent-[#2563EB]"
              />
            </label>
          </div>

          {draft.mode === 'text' ? (
            <>
              <label className="flex flex-col gap-1.5 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
                <span>Text (English / বাংলা)</span>
                <input
                  type="text"
                  value={draft.text}
                  onChange={(e) => setDraft({ ...draft, text: e.target.value, enabled: true })}
                  placeholder="CONFIDENTIAL"
                  className="h-9 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm text-[#111318] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
                  <span>Layout</span>
                  <select
                    value={draft.layout}
                    onChange={(e) => setDraft({ ...draft, layout: e.target.value as 'center' | 'tile' })}
                    className="h-9 px-2.5 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] text-sm text-[#111318] dark:text-[#F1F5F9] bg-white dark:bg-[#181E2E]"
                  >
                    <option value="center">Center</option>
                    <option value="tile">Tile</option>
                  </select>
                </label>
                <div className="flex flex-col gap-1.5 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
                  <span>Color</span>
                  <div className="flex items-center gap-1.5 h-9">
                    {['#DC2626', '#111318', '#2563EB', '#4B5563'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setDraft({ ...draft, color: hex })}
                        aria-label={`Color ${hex}`}
                        className={`w-6 h-6 rounded-full border cursor-pointer ${
                          draft.color === hex ? 'ring-2 ring-[#2563EB] ring-offset-1 dark:ring-offset-[#111520]' : 'border-[#CBD0DA]'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <label className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
                <div className="flex justify-between">
                  <span>Size</span>
                  <span className="font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9]">{draft.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={96}
                  step={2}
                  value={draft.fontSize}
                  onChange={(e) => setDraft({ ...draft, fontSize: Number(e.target.value) })}
                  className="accent-[#2563EB]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
                <div className="flex justify-between">
                  <span>Angle</span>
                  <span className="font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9]">{draft.rotation}°</span>
                </div>
                <input
                  type="range"
                  min={-90}
                  max={90}
                  step={5}
                  value={draft.rotation}
                  onChange={(e) => setDraft({ ...draft, rotation: Number(e.target.value) })}
                  className="accent-[#2563EB]"
                />
              </label>
            </>
          ) : (
            <button
              type="button"
              onClick={pickImage}
              className="h-28 rounded-xl border border-dashed border-[#CBD0DA] dark:border-[#334155] bg-[#FAFAFB] dark:bg-[#181E2E] hover:border-[#2563EB] flex flex-col items-center justify-center gap-2 cursor-pointer"
            >
              {draft.imageDataUrl ? (
                <img src={draft.imageDataUrl} alt="Watermark preview" className="max-h-20 max-w-full object-contain" />
              ) : (
                <>
                  <ImagePlus className="w-5 h-5 text-[#6B7280] dark:text-[#94A3B8]" />
                  <span className="text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">Choose image</span>
                </>
              )}
            </button>
          )}

          <label className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
            <div className="flex justify-between">
              <span>Opacity</span>
              <span className="font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9]">{Math.round(draft.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.7}
              step={0.05}
              value={draft.opacity}
              onChange={(e) => setDraft({ ...draft, opacity: Number(e.target.value) })}
              className="accent-[#2563EB]"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 h-9 rounded-lg text-sm font-medium text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onApply(draft);
                onClose();
              }}
              className="px-4 h-9 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PageNumbersModalProps {
  open: boolean;
  value: PageNumberConfig;
  onClose: () => void;
  onApply: (cfg: PageNumberConfig) => void;
}

export const PageNumbersModal: React.FC<PageNumbersModalProps> = ({ open, value, onClose, onApply }) => {
  const [draft, setDraft] = useState<PageNumberConfig>(value);

  React.useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Page Numbers"
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl overflow-hidden">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">Page Numbers</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-3.5">
          <label className="flex items-center justify-between text-sm font-medium text-[#111318] dark:text-[#F1F5F9]">
            <span>Enabled</span>
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              className="w-4 h-4 accent-[#2563EB]"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
            <span>Prefix (optional)</span>
            <input
              type="text"
              value={draft.prefix}
              onChange={(e) => setDraft({ ...draft, prefix: e.target.value, enabled: true })}
              placeholder="Page / পৃষ্ঠা"
              className="h-9 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm text-[#111318] dark:text-[#F1F5F9]"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
            <span>Position</span>
            <select
              value={draft.position}
              onChange={(e) =>
                setDraft({ ...draft, position: e.target.value as PageNumberConfig['position'], enabled: true })
              }
              className="h-9 px-2.5 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] text-sm text-[#111318] dark:text-[#F1F5F9] bg-white dark:bg-[#181E2E]"
            >
              <option value="bottom-center">Bottom Center</option>
              <option value="bottom-right">Bottom Right</option>
              <option value="bottom-left">Bottom Left</option>
              <option value="top-center">Top Center</option>
              <option value="top-right">Top Right</option>
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
              <span>Format</span>
              <select
                value={draft.format}
                onChange={(e) =>
                  setDraft({ ...draft, format: e.target.value as PageNumberConfig['format'], enabled: true })
                }
                className="h-9 px-2.5 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] text-sm text-[#111318] dark:text-[#F1F5F9] bg-white dark:bg-[#181E2E]"
              >
                <option value="of">1 / N</option>
                <option value="number">1</option>
                <option value="dash">- 1 -</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
              <span>Start at</span>
              <input
                type="number"
                min={1}
                value={draft.startAt}
                onChange={(e) => setDraft({ ...draft, startAt: Math.max(1, Number(e.target.value) || 1) })}
                className="h-9 px-2.5 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9]"
              />
            </label>
          </div>

          <label className="flex items-center justify-between text-xs font-medium text-[#111318] dark:text-[#F1F5F9]">
            <span>Skip first page</span>
            <input
              type="checkbox"
              checked={draft.skipFirst}
              onChange={(e) => setDraft({ ...draft, skipFirst: e.target.checked })}
              className="w-4 h-4 accent-[#2563EB]"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 h-9 rounded-lg text-sm font-medium text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onApply(draft);
                onClose();
              }}
              className="px-4 h-9 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface MetadataModalProps {
  open: boolean;
  value: DocumentMetadata;
  onClose: () => void;
  onApply: (meta: DocumentMetadata) => void;
}

export const MetadataModal: React.FC<MetadataModalProps> = ({ open, value, onClose, onApply }) => {
  const [draft, setDraft] = useState<DocumentMetadata>(value);

  React.useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Metadata"
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl overflow-hidden">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">Metadata</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-3.5">
          {([
            ['title', 'Title'],
            ['author', 'Author'],
            ['subject', 'Subject'],
            ['keywords', 'Keywords'],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
              <span>{label}</span>
              <input
                type="text"
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm text-[#111318] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              />
            </label>
          ))}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 h-9 rounded-lg text-sm font-medium text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onApply(draft);
                onClose();
              }}
              className="px-4 h-9 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ExportModalProps {
  open: boolean;
  filename: string;
  totalPages: number;
  busy: boolean;
  onClose: () => void;
  onDownloadPdf: (opts: { filename: string; optimized: boolean; quality: number; pageIndices?: number[] }) => void;
  onSplitChunkZip: (opts: { filename: string; chunkSize: number }) => void;
  onExportImagesZip: (opts: { filename: string; format: 'png' | 'jpeg'; pageIndices?: number[] }) => void;
  onExportText: (opts: { filename: string; format: 'txt' | 'html' }) => void;
  onOpenNup?: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  filename,
  totalPages,
  busy,
  onClose,
  onDownloadPdf,
  onSplitChunkZip,
  onExportImagesZip,
  onExportText,
  onOpenNup,
}) => {
  const [name, setName] = useState(filename);
  const [rangeStr, setRangeStr] = useState('');
  const [quality, setQuality] = useState(0.7);
  const [chunkSize, setChunkSize] = useState(1);
  const [imgFormat, setImgFormat] = useState<'png' | 'jpeg'>('png');

  React.useEffect(() => {
    if (open) {
      setName(filename);
      setRangeStr('');
    }
  }, [open, filename]);

  if (!open) return null;

  const parsedIndices = rangeStr.trim() ? parsePageRanges(rangeStr, totalPages) : undefined;
  const rangeInvalid = Boolean(rangeStr.trim()) && (!parsedIndices || parsedIndices.length === 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export"
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl overflow-hidden">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">Export</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
              <span>Filename</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm text-[#111318] dark:text-[#F1F5F9]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
              <span>Pages (1-{totalPages})</span>
              <input
                type="text"
                value={rangeStr}
                onChange={(e) => setRangeStr(e.target.value)}
                placeholder="All"
                className="h-9 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9]"
              />
            </label>
          </div>

          {rangeInvalid && (
            <p className="text-xs text-[#DC2626] dark:text-[#F87171]" role="alert">
              Enter valid pages (e.g. 1-2, {totalPages}).
            </p>
          )}

          <button
            type="button"
            disabled={busy || rangeInvalid}
            onClick={() => onDownloadPdf({ filename: name, optimized: false, quality, pageIndices: parsedIndices })}
            className="w-full h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{busy ? 'Working...' : parsedIndices ? `Download PDF (${parsedIndices.length})` : 'Download PDF'}</span>
          </button>

          <div className="pt-3 border-t border-[#ECEEF2] dark:border-[#1E2536] flex flex-col gap-2.5">
            {/* Compress & Flatten */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#4B5563] dark:text-[#94A3B8]">
                <span>Compress</span>
                <input
                  type="range"
                  min={0.4}
                  max={0.92}
                  step={0.05}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  aria-label="Compression quality"
                  className="w-20 accent-[#2563EB]"
                />
                <span className="font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9] w-8">{Math.round(quality * 100)}%</span>
              </div>
              <button
                type="button"
                disabled={busy || rangeInvalid}
                onClick={() => onDownloadPdf({ filename: name, optimized: true, quality, pageIndices: parsedIndices })}
                className="h-8 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] hover:bg-[#F3F4F6] dark:hover:bg-[#242C40] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Wrench className="w-3.5 h-3.5" />
                Compress / Flatten
              </button>
            </div>

            {/* Split every N pages into ZIP */}
            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-[#4B5563] dark:text-[#94A3B8]">
                <span>Split every</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, totalPages)}
                  value={chunkSize}
                  onChange={(e) => setChunkSize(Math.max(1, Math.min(totalPages, Number(e.target.value) || 1)))}
                  className="w-12 h-7 px-2 rounded border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-xs font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9]"
                />
                <span>page{chunkSize === 1 ? '' : 's'}</span>
              </label>
              <button
                type="button"
                disabled={busy || totalPages < 2}
                onClick={() => onSplitChunkZip({ filename: name, chunkSize })}
                className="h-8 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] hover:bg-[#F3F4F6] dark:hover:bg-[#242C40] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Scissors className="w-3.5 h-3.5" />
                Split ZIP
              </button>
            </div>

            {/* Export Pages as Images (ZIP) */}
            <div className="flex items-center justify-between gap-3">
              <select
                aria-label="Image format"
                value={imgFormat}
                onChange={(e) => setImgFormat(e.target.value as 'png' | 'jpeg')}
                className="h-8 px-2.5 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-xs font-medium text-[#111318] dark:text-[#F1F5F9]"
              >
                <option value="png">PNG images</option>
                <option value="jpeg">JPEG images</option>
              </select>
              <button
                type="button"
                disabled={busy || rangeInvalid}
                onClick={() => onExportImagesZip({ filename: name, format: imgFormat, pageIndices: parsedIndices })}
                className="h-8 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] hover:bg-[#F3F4F6] dark:hover:bg-[#242C40] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <FileArchive className="w-3.5 h-3.5" />
                Images ZIP
              </button>
            </div>

            {/* PDF to Text / HTML */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => onExportText({ filename: name, format: 'txt' })}
                className="h-8 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] hover:bg-[#F3F4F6] dark:hover:bg-[#242C40] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" />
                PDF to Text
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onExportText({ filename: name, format: 'html' })}
                className="h-8 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] hover:bg-[#F3F4F6] dark:hover:bg-[#242C40] text-xs font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                PDF to HTML
              </button>
            </div>

            {onOpenNup && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onClose();
                  onOpenNup();
                }}
                className="w-full h-9 px-3 rounded-lg border border-[#2563EB]/40 bg-[#EFF6FF]/60 dark:bg-[#172554]/40 hover:bg-[#EFF6FF] dark:hover:bg-[#172554]/70 text-xs font-medium text-[#1D4ED8] dark:text-[#93C5FD] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Pages per Sheet (2 / 3 / 4 / 6 / 9)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
