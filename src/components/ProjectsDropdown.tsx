import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  FilePlus2,
  FileText,
  FolderOpen,
  Trash2,
} from 'lucide-react';
import { formatSavedAt, type ProjectSummary } from '../utils/draftStorage';

interface ProjectsDropdownProps {
  projects: ProjectSummary[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onNewProject: () => void;
  label?: string;
}

export const ProjectsDropdown: React.FC<ProjectsDropdownProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  onDeleteProject,
  onNewProject,
  label = 'Projects',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={`h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 rounded-lg border text-sm font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          open
            ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
            : 'border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] hover:bg-[#F9FAFB] dark:hover:bg-[#242C40] text-[#111318] dark:text-[#F1F5F9]'
        }`}
      >
        <FolderOpen className="w-4 h-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
        <span className="hidden sm:inline">{label}</span>
        {projects.length > 0 && (
          <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8]">
            {projects.length}
          </span>
        )}
        <ChevronDown
          className={`hidden sm:inline w-3.5 h-3.5 text-[#6B7280] dark:text-[#94A3B8] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Saved projects"
          className="absolute left-0 mt-1.5 w-72 sm:w-80 rounded-xl bg-white dark:bg-[#111520] border border-[#E2E4E9] dark:border-[#242C40] shadow-xl overflow-hidden z-50"
        >
          <div className="p-1.5 border-b border-[#ECEEF2] dark:border-[#1E2536]">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onNewProject();
              }}
              className="w-full h-9 px-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4 shrink-0" />
              New project
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5">
            {projects.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[#6B7280] dark:text-[#94A3B8]">
                No saved projects
              </div>
            ) : (
              <div className="flex flex-col gap-0.5">
                {projects.map((p) => {
                  const isActive = p.id === activeProjectId;
                  return (
                    <div
                      key={p.id}
                      className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors ${
                        isActive
                          ? 'bg-[#EFF6FF] dark:bg-[#172554]/50'
                          : 'hover:bg-[#F3F4F6] dark:hover:bg-[#181E2E]'
                      }`}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpen(false);
                          onSelectProject(p.id);
                        }}
                        className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <FileText
                          className={`w-4 h-4 shrink-0 ${
                            isActive
                              ? 'text-[#2563EB] dark:text-[#60A5FA]'
                              : 'text-[#6B7280] dark:text-[#94A3B8]'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-xs font-medium truncate ${
                              isActive
                                ? 'text-[#1D4ED8] dark:text-[#93C5FD]'
                                : 'text-[#111318] dark:text-[#F1F5F9]'
                            }`}
                          >
                            {p.filename}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8] truncate">
                            {p.pageCount}p · {p.editCount} edits · {formatSavedAt(p.savedAt)}
                          </div>
                        </div>
                        {isActive && (
                          <Check className="w-3.5 h-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
                        )}
                      </button>

                      <button
                        type="button"
                        aria-label={`Remove ${p.filename}`}
                        title={`Remove ${p.filename}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteProject(p.id);
                        }}
                        className="h-7 w-7 rounded-md shrink-0 flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEE2E2] dark:hover:bg-[#451A1A] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
