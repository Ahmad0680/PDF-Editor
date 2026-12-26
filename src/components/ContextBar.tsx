import React from 'react';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDownToLine,
  ArrowUpToLine,
  Bold,
  Copy,
  Italic,
  Trash2,
} from 'lucide-react';
import type {
  Annotation,
  FontFamilyKey,
  StampPreset,
  ToolStyle,
  ToolType,
} from '../types/pdf';
import type { AlignDirection } from '../utils/pdfOps';
import type { TranslationDict } from '../i18n/translations';

const INK_COLORS = ['#111318', '#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED', '#FFFFFF'];
const HIGHLIGHT_COLORS = ['#FACC15', '#4ADE80', '#60A5FA', '#F472B6', '#FB923C'];
const STAMP_PRESETS: StampPreset[] = ['APPROVED', 'CONFIDENTIAL', 'PAID', 'DRAFT', 'COPY', 'FINAL'];
const FONT_SIZES = [9, 10, 11, 12, 14, 16, 18, 22, 28, 36];

interface ContextBarProps {
  activeTool: ToolType;
  selected: Annotation | null;
  selectedCount?: number;
  style: ToolStyle;
  onStyleChange: (patch: Partial<ToolStyle>) => void;
  onUpdateSelected: (patch: Partial<Annotation>) => void;
  onAlign?: (dir: AlignDirection) => void;
  onDistribute?: (axis: 'h' | 'v') => void;
  onReorderLayer: (dir: 'front' | 'back') => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  t?: TranslationDict;
}

export const ContextBar: React.FC<ContextBarProps> = ({
  activeTool,
  selected,
  selectedCount = selected ? 1 : 0,
  style,
  onStyleChange,
  onUpdateSelected,
  onAlign,
  onDistribute,
  onReorderLayer,
  onDuplicateSelected,
  onDeleteSelected,
  t,
}) => {
  const mode = selected ? selected.type : activeTool;

  if ((mode === 'select' && !selected) || mode === 'editText') {
    if (mode === 'editText') {
      return (
        <div className="h-10 px-4 bg-[#EFF6FF] dark:bg-[#172554]/50 border-b border-[#BFDBFE] dark:border-[#1E3A8A] flex items-center text-xs font-medium text-[#1D4ED8] dark:text-[#93C5FD] shrink-0 z-10">
          {t?.editTextHint ?? 'Click any highlighted line on the page to edit it'}
        </div>
      );
    }
    return null;
  }

  const showTextControls = mode === 'text';
  const showHighlightColors = mode === 'highlight';
  const showStrokeColors =
    mode === 'draw' || mode === 'rect' || mode === 'ellipse' || mode === 'line' || mode === 'arrow' || mode === 'text' || mode === 'stamp' || mode === 'checkbox';
  const showStrokeWidth =
    mode === 'draw' || mode === 'highlight' || mode === 'rect' || mode === 'ellipse' || mode === 'line' || mode === 'arrow';
  const showFill = mode === 'rect' || mode === 'ellipse' || mode === 'whiteout' || mode === 'redact';
  const showStampPicker = mode === 'stamp';
  const showCheckboxControls = mode === 'checkbox';
  const showOpacity = Boolean(selected) || mode === 'draw' || mode === 'highlight' || mode === 'rect' || mode === 'ellipse';

  const currentColor = selected
    ? 'color' in selected
      ? selected.color
      : 'strokeColor' in selected
        ? selected.strokeColor
        : style.color
    : mode === 'highlight'
      ? style.color === '#111318'
        ? '#FACC15'
        : style.color
      : style.color;

  const currentFill = selected
    ? 'fillColor' in selected
      ? selected.fillColor
      : ''
    : mode === 'whiteout'
      ? '#FFFFFF'
      : mode === 'redact'
        ? '#000000'
        : style.fillColor;

  const currentStrokeWidth = selected
    ? 'strokeWidth' in selected
      ? selected.strokeWidth
      : style.strokeWidth
    : style.strokeWidth;

  const currentOpacity = selected ? selected.opacity : style.opacity;

  const applyColor = (hex: string) => {
    onStyleChange({ color: hex });
    if (!selected) return;
    if (selected.type === 'text' || selected.type === 'stamp') {
      onUpdateSelected({ color: hex });
    } else if (selected.type === 'checkbox') {
      onUpdateSelected({ color: hex, borderColor: hex });
    } else if (selected.type === 'whiteout' || selected.type === 'redact') {
      onUpdateSelected({ fillColor: hex });
    } else if (
      selected.type === 'draw' ||
      selected.type === 'highlight' ||
      selected.type === 'rect' ||
      selected.type === 'ellipse' ||
      selected.type === 'line' ||
      selected.type === 'arrow'
    ) {
      onUpdateSelected({ strokeColor: hex });
    }
  };

  const applyFill = (hex: string) => {
    onStyleChange({ fillColor: hex });
    if (!selected) return;
    if (selected.type === 'rect' || selected.type === 'ellipse' || selected.type === 'whiteout' || selected.type === 'redact') {
      onUpdateSelected({ fillColor: hex });
    }
  };

  const palette = showHighlightColors ? HIGHLIGHT_COLORS : INK_COLORS;

  return (
    <div className="h-11 px-3 bg-white dark:bg-[#111520] border-b border-[#E2E4E9] dark:border-[#1E2536] flex items-center gap-3 overflow-x-auto shrink-0 z-10">
      {(showStrokeColors || showHighlightColors) && (
        <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Color">
          {palette.map((hex) => {
            const active = currentColor.toLowerCase() === hex.toLowerCase();
            return (
              <button
                key={hex}
                type="button"
                onClick={() => applyColor(hex)}
                aria-label={`Color ${hex}`}
                aria-pressed={active}
                className={`w-5.5 h-5.5 shrink-0 rounded-full border transition-transform cursor-pointer ${
                  active
                    ? 'scale-110 ring-2 ring-[#2563EB] ring-offset-1 dark:ring-offset-[#111520] border-[#94A3B8]'
                    : 'border-[#CBD0DA] dark:border-[#334155] hover:scale-105'
                }`}
                style={{ backgroundColor: hex }}
              />
            );
          })}
        </div>
      )}

      {showFill && (
        <>
          <span className="h-5 w-px bg-[#E2E4E9] dark:bg-[#1E2536] shrink-0" aria-hidden="true" />
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs text-[#6B7280] dark:text-[#94A3B8] select-none">Fill</span>
            {mode !== 'whiteout' && mode !== 'redact' && (
              <button
                type="button"
                onClick={() => applyFill('')}
                className={`px-2 h-6 rounded text-xs font-medium border cursor-pointer ${
                  !currentFill
                    ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                    : 'border-[#E2E4E9] dark:border-[#242C40] text-[#4B5563] dark:text-[#94A3B8]'
                }`}
              >
                None
              </button>
            )}
            {['#FFFFFF', '#000000', '#FEF08A', '#DBEAFE', '#FEE2E2'].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => applyFill(hex)}
                aria-label={`Fill ${hex}`}
                className={`w-5 h-5 shrink-0 rounded border cursor-pointer ${
                  currentFill.toLowerCase() === hex.toLowerCase()
                    ? 'ring-2 ring-[#2563EB] ring-offset-1 dark:ring-offset-[#111520] border-[#94A3B8]'
                    : 'border-[#CBD0DA] dark:border-[#334155]'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </>
      )}

      {showTextControls && (
        <>
          <span className="h-5 w-px bg-[#E2E4E9] dark:bg-[#1E2536] shrink-0" aria-hidden="true" />
          <select
            aria-label="Font family"
            value={selected && selected.type === 'text' ? selected.fontFamily : style.fontFamily}
            onChange={(e) => {
              const fontFamily = e.target.value as FontFamilyKey;
              onStyleChange({ fontFamily });
              if (selected && selected.type === 'text') onUpdateSelected({ fontFamily });
            }}
            className="h-7 px-2 text-xs font-medium rounded-md border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-[#111318] dark:text-[#F1F5F9]"
          >
            <option value="sans">Sans</option>
            <option value="bengali">বাংলা</option>
            <option value="serif">Serif</option>
            <option value="mono">Mono</option>
          </select>

          <select
            aria-label="Font size"
            value={selected && selected.type === 'text' ? selected.fontSize : style.fontSize}
            onChange={(e) => {
              const fontSize = Number(e.target.value);
              onStyleChange({ fontSize });
              if (selected && selected.type === 'text') onUpdateSelected({ fontSize });
            }}
            className="h-7 px-2 text-xs font-mono tabular-nums font-medium rounded-md border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] text-[#111318] dark:text-[#F1F5F9]"
          >
            {FONT_SIZES.map((sz) => (
              <option key={sz} value={sz}>
                {sz}px
              </option>
            ))}
          </select>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              aria-label="Bold"
              aria-pressed={selected && selected.type === 'text' ? selected.bold : style.bold}
              onClick={() => {
                const next = !(selected && selected.type === 'text' ? selected.bold : style.bold);
                onStyleChange({ bold: next });
                if (selected && selected.type === 'text') onUpdateSelected({ bold: next });
              }}
              className={`h-7 w-7 rounded flex items-center justify-center cursor-pointer ${
                (selected && selected.type === 'text' ? selected.bold : style.bold)
                  ? 'bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536]'
              }`}
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Italic"
              aria-pressed={selected && selected.type === 'text' ? selected.italic : style.italic}
              onClick={() => {
                const next = !(selected && selected.type === 'text' ? selected.italic : style.italic);
                onStyleChange({ italic: next });
                if (selected && selected.type === 'text') onUpdateSelected({ italic: next });
              }}
              className={`h-7 w-7 rounded flex items-center justify-center cursor-pointer ${
                (selected && selected.type === 'text' ? selected.italic : style.italic)
                  ? 'bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536]'
              }`}
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {([
              ['left', AlignLeft],
              ['center', AlignCenter],
              ['right', AlignRight],
            ] as const).map(([align, Icon]) => {
              const active = (selected && selected.type === 'text' ? selected.align : style.align) === align;
              return (
                <button
                  key={align}
                  type="button"
                  aria-label={`Align ${align}`}
                  aria-pressed={active}
                  onClick={() => {
                    onStyleChange({ align });
                    if (selected && selected.type === 'text') onUpdateSelected({ align });
                  }}
                  className={`h-7 w-7 rounded flex items-center justify-center cursor-pointer ${
                    active
                      ? 'bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                      : 'text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className="text-xs text-[#6B7280] dark:text-[#94A3B8]">Bg</span>
            <button
              type="button"
              onClick={() => {
                onStyleChange({ textBgColor: '' });
                if (selected && selected.type === 'text') onUpdateSelected({ backgroundColor: '' });
              }}
              className={`px-1.5 h-6 rounded text-xs border cursor-pointer ${
                !(selected && selected.type === 'text' ? selected.backgroundColor : style.textBgColor)
                  ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-[#E2E4E9] dark:border-[#242C40] text-[#4B5563] dark:text-[#94A3B8]'
              }`}
            >
              None
            </button>
            <button
              type="button"
              onClick={() => {
                onStyleChange({ textBgColor: '#FFFFFF' });
                if (selected && selected.type === 'text') onUpdateSelected({ backgroundColor: '#FFFFFF' });
              }}
              className={`px-1.5 h-6 rounded text-xs border cursor-pointer ${
                (selected && selected.type === 'text' ? selected.backgroundColor : style.textBgColor) === '#FFFFFF'
                  ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-[#E2E4E9] dark:border-[#242C40] text-[#4B5563] dark:text-[#94A3B8]'
              }`}
            >
              White
            </button>
          </div>
        </>
      )}

      {showStrokeWidth && (
        <>
          <span className="h-5 w-px bg-[#E2E4E9] dark:bg-[#1E2536] shrink-0" aria-hidden="true" />
          <label className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#94A3B8] shrink-0">
            <span>Size</span>
            <input
              type="range"
              min={mode === 'highlight' ? 8 : 1}
              max={mode === 'highlight' ? 32 : 16}
              value={currentStrokeWidth}
              onChange={(e) => {
                const strokeWidth = Number(e.target.value);
                onStyleChange({ strokeWidth });
                if (
                  selected &&
                  (selected.type === 'draw' ||
                    selected.type === 'highlight' ||
                    selected.type === 'rect' ||
                    selected.type === 'ellipse' ||
                    selected.type === 'line' ||
                    selected.type === 'arrow')
                ) {
                  onUpdateSelected({ strokeWidth });
                }
              }}
              className="w-20 accent-[#2563EB]"
            />
            <span className="font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9] w-5">{currentStrokeWidth}</span>
          </label>
        </>
      )}

      {showStampPicker && (
        <>
          <span className="h-5 w-px bg-[#E2E4E9] dark:bg-[#1E2536] shrink-0" aria-hidden="true" />
          <div className="flex items-center gap-1 shrink-0">
            {STAMP_PRESETS.map((preset) => {
              const active =
                (selected && selected.type === 'stamp' ? selected.label : style.stampLabel) === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onStyleChange({ stampLabel: preset });
                    if (selected && selected.type === 'stamp') {
                      onUpdateSelected({ label: preset });
                    }
                  }}
                  className={`px-2 h-6 rounded text-[11px] font-semibold tracking-wide border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                      : 'border-[#E2E4E9] dark:border-[#242C40] text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536]'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </>
      )}

      {showOpacity && mode !== 'whiteout' && mode !== 'redact' && (
        <>
          <span className="h-5 w-px bg-[#E2E4E9] dark:bg-[#1E2536] shrink-0" aria-hidden="true" />
          <label className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#94A3B8] shrink-0">
            <span>Opacity</span>
            <input
              type="range"
              min={0.15}
              max={1}
              step={0.05}
              value={currentOpacity}
              onChange={(e) => {
                const opacity = Number(e.target.value);
                onStyleChange({ opacity });
                if (selected) onUpdateSelected({ opacity });
              }}
              className="w-16 accent-[#2563EB]"
            />
            <span className="font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9] w-8">{Math.round(currentOpacity * 100)}%</span>
          </label>
        </>
      )}

      {showCheckboxControls && selected && selected.type === 'checkbox' && (
        <>
          <span className="h-5 w-px bg-[#E2E4E9] dark:bg-[#1E2536] shrink-0" aria-hidden="true" />
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateSelected({ checked: !selected.checked })}
              className={`px-2 h-6 rounded text-xs font-medium border cursor-pointer ${
                selected.checked
                  ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-[#E2E4E9] dark:border-[#242C40] text-[#4B5563] dark:text-[#94A3B8]'
              }`}
            >
              {selected.checked ? (t?.checked ?? 'Checked') : (t?.unchecked ?? 'Unchecked')}
            </button>
            {(['check', 'cross', 'dot'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onUpdateSelected({ variant: v })}
                className={`px-2 h-6 rounded text-xs font-medium border capitalize cursor-pointer ${
                  selected.variant === v
                    ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                    : 'border-[#E2E4E9] dark:border-[#242C40] text-[#4B5563] dark:text-[#94A3B8]'
                }`}
              >
                {v === 'check' ? '✓' : v === 'cross' ? '✕' : '●'}
              </button>
            ))}
          </div>
        </>
      )}

      {selected && (
        <div className="ml-auto flex items-center gap-0.5 pl-2 shrink-0">
          {selectedCount > 1 && (
            <span className="text-xs font-mono tabular-nums font-medium text-[#2563EB] dark:text-[#60A5FA] mr-2 whitespace-nowrap">
              {t ? t.selectedCount(selectedCount) : `${selectedCount} selected`}
            </span>
          )}
          {onAlign && (
            <div className="flex items-center gap-0.5 mr-1 pr-1 border-r border-[#E2E4E9] dark:border-[#1E2536]">
              {([
                ['left', AlignStartVertical, t?.alignLeft ?? 'Align left'],
                ['centerH', AlignCenterHorizontal, t?.alignCenterH ?? 'Align center'],
                ['right', AlignEndVertical, t?.alignRight ?? 'Align right'],
                ['top', AlignStartHorizontal, t?.alignTop ?? 'Align top'],
                ['middleV', AlignCenterVertical, t?.alignMiddleV ?? 'Align middle'],
                ['bottom', AlignEndHorizontal, t?.alignBottom ?? 'Align bottom'],
              ] as const).map(([dir, Icon, label]) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => onAlign(dir)}
                  aria-label={label}
                  title={label}
                  className="h-7 w-7 rounded-md flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
              {selectedCount >= 3 && onDistribute && (
                <>
                  <button
                    type="button"
                    onClick={() => onDistribute('h')}
                    aria-label={t?.distributeH ?? 'Distribute horizontally'}
                    title={t?.distributeH ?? 'Distribute horizontally'}
                    className="h-7 w-7 rounded-md flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
                  >
                    <AlignHorizontalSpaceAround className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDistribute('v')}
                    aria-label={t?.distributeV ?? 'Distribute vertically'}
                    title={t?.distributeV ?? 'Distribute vertically'}
                    className="h-7 w-7 rounded-md flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
                  >
                    <AlignVerticalSpaceAround className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => onReorderLayer('front')}
            aria-label={t?.bringForward ?? 'Bring forward'}
            title={t?.bringForward ?? 'Bring forward'}
            className="h-7 w-7 rounded-md flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <ArrowUpToLine className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onReorderLayer('back')}
            aria-label={t?.sendBack ?? 'Send back'}
            title={t?.sendBack ?? 'Send back'}
            className="h-7 w-7 rounded-md flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDuplicateSelected}
            aria-label={t?.duplicate ?? 'Duplicate selected'}
            title={t?.duplicate ?? 'Duplicate'}
            className="h-7 w-7 rounded-md flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            aria-label={t?.delete ?? 'Delete selected'}
            title={t?.delete ?? 'Delete'}
            className="h-7 w-7 rounded-md flex items-center justify-center text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#451A1A] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
