import React from 'react';
import {
  CheckSquare,
  Crop,
  Droplets,
  FileArchive,
  FileCode2,
  FileDiff,
  FileOutput,
  FilePlus2,
  Files,
  FileText,
  Hash,
  ImagePlus,
  Info,
  Layers,
  LayoutGrid,
  Minimize2,
  RotateCw,
  Scissors,
  ShieldAlert,
  Signature,
  X,
} from 'lucide-react';

export type ToolActionId =
  | 'merge'
  | 'split'
  | 'compress'
  | 'crop'
  | 'rotateAll'
  | 'watermark'
  | 'pageNumbers'
  | 'imagesToPdf'
  | 'pdfToImages'
  | 'pdfToText'
  | 'pdfToHtml'
  | 'textToPdf'
  | 'compare'
  | 'sign'
  | 'redact'
  | 'repair'
  | 'nup'
  | 'metadata'
  | 'extract'
  | 'addBlank'
  | 'forms'
  | 'export';

interface ToolsHubModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (action: ToolActionId) => void;
}

const TOOL_ITEMS: Array<{ id: ToolActionId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'merge', label: 'Merge PDF', icon: Files },
  { id: 'split', label: 'Split PDF', icon: Scissors },
  { id: 'compress', label: 'Compress PDF', icon: Minimize2 },
  { id: 'crop', label: 'Crop PDF', icon: Crop },
  { id: 'rotateAll', label: 'Rotate All', icon: RotateCw },
  { id: 'watermark', label: 'Watermark', icon: Droplets },
  { id: 'pageNumbers', label: 'Page Numbers', icon: Hash },
  { id: 'sign', label: 'Sign PDF', icon: Signature },
  { id: 'redact', label: 'Redact PDF', icon: ShieldAlert },
  { id: 'pdfToImages', label: 'PDF to Images', icon: FileArchive },
  { id: 'imagesToPdf', label: 'Images to PDF', icon: ImagePlus },
  { id: 'pdfToText', label: 'PDF to Text', icon: FileText },
  { id: 'pdfToHtml', label: 'PDF to HTML', icon: FileCode2 },
  { id: 'textToPdf', label: 'Text to PDF', icon: Layers },
  { id: 'compare', label: 'Compare PDFs', icon: FileDiff },
  { id: 'nup', label: 'Pages per Sheet', icon: LayoutGrid },
  { id: 'extract', label: 'Extract Page', icon: FileOutput },
  { id: 'addBlank', label: 'Add Blank Page', icon: FilePlus2 },
  { id: 'forms', label: 'Fill Forms', icon: CheckSquare },
  { id: 'metadata', label: 'Metadata', icon: Info },
];

export const ToolsHubModal: React.FC<ToolsHubModalProps> = ({ open, onClose, onSelect }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PDF Tools"
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl overflow-hidden">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">Tools</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[75vh] overflow-y-auto">
          {TOOL_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                onClose();
                onSelect(id);
              }}
              className="p-3.5 rounded-xl border border-[#E2E4E9] dark:border-[#1E2536] bg-[#FAFAFB] dark:bg-[#161B29] hover:border-[#2563EB] hover:bg-[#EFF6FF] dark:hover:border-[#3B82F6] dark:hover:bg-[#1D2B4B] flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer"
            >
              <Icon className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" />
              <span className="text-xs font-medium text-[#111318] dark:text-[#F1F5F9] whitespace-nowrap">
                {label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
