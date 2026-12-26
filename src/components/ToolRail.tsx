import React from 'react';
import {
  CheckSquare,
  Circle,
  Eraser,
  Highlighter,
  Image as ImageIcon,
  Minus,
  MousePointer2,
  MoveUpRight,
  Pen,
  ShieldAlert,
  Signature,
  Square,
  Stamp,
  TextCursorInput,
  Type,
} from 'lucide-react';
import type { ToolType } from '../types/pdf';
import type { TranslationDict } from '../i18n/translations';

interface ToolRailProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  onInsertImage: () => void;
  onOpenSignature: () => void;
  t?: TranslationDict;
}

export const ToolRail: React.FC<ToolRailProps> = ({
  activeTool,
  onSelectTool,
  onInsertImage,
  onOpenSignature,
  t,
}) => {
  const tools: Array<{ id: ToolType; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'select', label: t?.select ?? 'Select', icon: MousePointer2 },
    { id: 'editText', label: t?.editText ?? 'Edit text', icon: TextCursorInput },
    { id: 'text', label: t?.addText ?? 'Add text', icon: Type },
    { id: 'checkbox', label: t?.checkbox ?? 'Checkbox', icon: CheckSquare },
    { id: 'whiteout', label: t?.whiteout ?? 'Whiteout', icon: Eraser },
    { id: 'redact', label: t?.redact ?? 'Redact', icon: ShieldAlert },
    { id: 'draw', label: t?.draw ?? 'Draw', icon: Pen },
    { id: 'highlight', label: t?.highlight ?? 'Highlight', icon: Highlighter },
    { id: 'rect', label: t?.rect ?? 'Rectangle', icon: Square },
    { id: 'ellipse', label: t?.ellipse ?? 'Ellipse', icon: Circle },
    { id: 'line', label: t?.line ?? 'Line', icon: Minus },
    { id: 'arrow', label: t?.arrow ?? 'Arrow', icon: MoveUpRight },
    { id: 'stamp', label: t?.stamp ?? 'Stamp', icon: Stamp },
    { id: 'signature', label: t?.signature ?? 'Signature', icon: Signature },
    { id: 'image', label: t?.image ?? 'Image', icon: ImageIcon },
  ];

  const handleClick = (id: ToolType) => {
    if (id === 'image') {
      onInsertImage();
      return;
    }
    if (id === 'signature') {
      onOpenSignature();
      return;
    }
    onSelectTool(id);
  };

  return (
    <nav
      aria-label="Editing tools"
      className="bg-white dark:bg-[#111520] border-t md:border-t-0 md:border-r border-[#E2E4E9] dark:border-[#1E2536] flex md:flex-col items-center justify-start md:py-2 px-2 md:px-0 gap-1 overflow-x-auto md:overflow-y-auto shrink-0 order-3 md:order-1 h-14 md:h-auto md:w-13 z-20"
    >
      {tools.map(({ id, label, icon: Icon }) => {
        const isActive = activeTool === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleClick(id)}
            aria-label={label}
            aria-pressed={isActive}
            title={label}
            className={`h-10 w-10 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
              isActive
                ? 'bg-[#EFF6FF] dark:bg-[#172554]/70 text-[#2563EB] dark:text-[#60A5FA]'
                : 'text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] hover:text-[#111318] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Icon className="w-[18px] h-[18px]" />
          </button>
        );
      })}
    </nav>
  );
};
