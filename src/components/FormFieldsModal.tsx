import React, { useEffect, useState } from 'react';
import { CheckSquare, X } from 'lucide-react';
import type { PdfFormField } from '../types/pdf';
import type { TranslationDict } from '../i18n/translations';

interface FormFieldsModalProps {
  open: boolean;
  fields: PdfFormField[];
  onClose: () => void;
  onApply: (updated: PdfFormField[]) => void;
  t?: TranslationDict;
}

export const FormFieldsModal: React.FC<FormFieldsModalProps> = ({
  open,
  fields,
  onClose,
  onApply,
  t,
}) => {
  const [draft, setDraft] = useState<PdfFormField[]>([]);

  useEffect(() => {
    if (open) {
      setDraft(fields.map((f) => ({ ...f })));
    }
  }, [open, fields]);

  if (!open) return null;

  const updateValue = (idx: number, value: string | boolean) => {
    setDraft((prev) => prev.map((item, i) => (i === idx ? { ...item, value } : item)));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t?.formFieldsTitle ?? 'Form Fields'}
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9] flex items-center gap-2">
            <CheckSquare className="w-4.5 h-4.5 text-[#2563EB] dark:text-[#60A5FA]" />
            {t?.formFieldsTitle ?? 'Form Fields'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t?.close ?? 'Close'}
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {draft.length === 0 ? (
            <p className="text-sm text-[#4B5563] dark:text-[#94A3B8] leading-relaxed py-4 text-center">
              {t?.noFormFields ??
                'No fillable PDF fields found on this document. Use the Checkbox or Add text tool on the rail to fill flat forms.'}
            </p>
          ) : (
            <div className="flex flex-col gap-3.5">
              {draft.map((f, idx) => (
                <div key={`${f.sourceKey}_${f.name}`} className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#374151] dark:text-[#CBD5E1] truncate">
                    {f.name}
                  </label>
                  {f.kind === 'checkbox' ? (
                    <button
                      type="button"
                      disabled={f.readOnly}
                      onClick={() => updateValue(idx, !f.value)}
                      className={`h-9 px-3 rounded-lg border text-xs font-medium flex items-center gap-2 w-fit cursor-pointer disabled:opacity-50 ${
                        f.value
                          ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#1D4ED8] dark:text-[#93C5FD]'
                          : 'border-[#E2E4E9] dark:border-[#242C40] text-[#4B5563] dark:text-[#94A3B8]'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${
                          f.value
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'border-[#9CA3AF] dark:border-[#475569]'
                        }`}
                      >
                        {f.value ? '✓' : ''}
                      </span>
                      {f.value ? (t?.checked ?? 'Checked') : (t?.unchecked ?? 'Unchecked')}
                    </button>
                  ) : f.kind === 'dropdown' ? (
                    <select
                      disabled={f.readOnly}
                      value={String(f.value)}
                      onChange={(e) => updateValue(idx, e.target.value)}
                      className="h-9 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm text-[#111318] dark:text-[#F1F5F9]"
                    >
                      <option value="">—</option>
                      {(f.options ?? []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      disabled={f.readOnly}
                      value={String(f.value)}
                      onChange={(e) => updateValue(idx, e.target.value)}
                      className="h-9 px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-sm text-[#111318] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] text-sm font-medium text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            {t?.cancel ?? 'Cancel'}
          </button>
          {draft.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onApply(draft);
                onClose();
              }}
              className="h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium cursor-pointer"
            >
              {t?.applyFields ?? 'Apply to PDF'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
