import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { CropInsets } from '../types/pdf';

interface CropModalProps {
  open: boolean;
  initial: CropInsets | undefined;
  onClose: () => void;
  onApply: (crop: CropInsets | undefined, applyAll: boolean) => void;
}

const ZERO: CropInsets = { top: 0, right: 0, bottom: 0, left: 0 };

export const CropModal: React.FC<CropModalProps> = ({ open, initial, onClose, onApply }) => {
  const [draft, setDraft] = useState<CropInsets>(initial ?? ZERO);
  const [applyAll, setApplyAll] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(initial ?? ZERO);
      setApplyAll(false);
    }
  }, [open, initial]);

  if (!open) return null;

  const isZero = draft.top === 0 && draft.right === 0 && draft.bottom === 0 && draft.left === 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop PDF"
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl overflow-hidden">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">Crop Margins</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {/* Visual crop frame preview */}
          <div className="h-44 rounded-xl bg-[#ECEEF2] dark:bg-[#0B0E14] flex items-center justify-center p-4">
            <div className="relative h-full aspect-[3/4] bg-white rounded shadow-xs overflow-hidden">
              <div
                className="absolute border-2 border-dashed border-[#2563EB] bg-[#2563EB]/10"
                style={{
                  top: `${draft.top * 100}%`,
                  right: `${draft.right * 100}%`,
                  bottom: `${draft.bottom * 100}%`,
                  left: `${draft.left * 100}%`,
                }}
              />
            </div>
          </div>

          {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
            <label key={side} className="flex flex-col gap-1 text-xs font-medium text-[#4B5563] dark:text-[#94A3B8]">
              <div className="flex justify-between capitalize">
                <span>{side}</span>
                <span className="font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9]">
                  {Math.round(draft[side] * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.35}
                step={0.01}
                value={draft[side]}
                onChange={(e) => setDraft({ ...draft, [side]: Number(e.target.value) })}
                className="accent-[#2563EB]"
              />
            </label>
          ))}

          <label className="flex items-center justify-between text-xs font-medium text-[#111318] dark:text-[#F1F5F9]">
            <span>Apply to all pages</span>
            <input
              type="checkbox"
              checked={applyAll}
              onChange={(e) => setApplyAll(e.target.checked)}
              className="w-4 h-4 accent-[#2563EB]"
            />
          </label>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setDraft(ZERO)}
              className="px-3 h-9 rounded-lg text-xs font-medium text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
            >
              Reset
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 h-9 rounded-lg text-sm font-medium text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onApply(isZero ? undefined : draft, applyAll);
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
    </div>
  );
};
