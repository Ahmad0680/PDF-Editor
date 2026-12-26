import React, { useState } from 'react';
import { X } from 'lucide-react';

interface TextToPdfModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (opts: { title: string; text: string; fontSize: number; mode: 'replace' | 'append' }) => void;
  hasExistingDoc: boolean;
}

export const TextToPdfModal: React.FC<TextToPdfModalProps> = ({
  open,
  onClose,
  onCreate,
  hasExistingDoc,
}) => {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [fontSize, setFontSize] = useState(12);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Text to PDF"
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl overflow-hidden">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">Text to PDF</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-3.5">
          <div className="grid grid-cols-3 gap-3">
            <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
              <span>Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Document title"
                className="h-9 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm text-[#111318] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
              <span>Font size</span>
              <input
                type="number"
                min={9}
                max={24}
                value={fontSize}
                onChange={(e) => setFontSize(Math.max(9, Math.min(24, Number(e.target.value) || 12)))}
                className="h-9 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9]"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
            <span>Content (English / বাংলা)</span>
            <textarea
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write or paste text..."
              className="p-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm text-[#111318] dark:text-[#F1F5F9] resize-y focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              style={{ fontFamily: '"DM Sans", "Noto Sans Bengali", sans-serif' }}
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            {hasExistingDoc && (
              <button
                type="button"
                disabled={!text.trim()}
                onClick={() => {
                  onCreate({ title, text, fontSize, mode: 'append' });
                  setTitle('');
                  setText('');
                  onClose();
                }}
                className="px-3.5 h-9 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] text-sm font-medium text-[#111318] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] disabled:opacity-40 cursor-pointer"
              >
                Append
              </button>
            )}
            <button
              type="button"
              disabled={!text.trim()}
              onClick={() => {
                onCreate({ title, text, fontSize, mode: 'replace' });
                setTitle('');
                setText('');
                onClose();
              }}
              className="px-4 h-9 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-40 cursor-pointer"
            >
              Create PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
