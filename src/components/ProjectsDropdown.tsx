import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  FilePlus2,
  FileText,
  FolderOpen,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { formatSavedAt, type ProjectSummary } from '../utils/draftStorage';
import type { TranslationDict } from '../i18n/translations';

interface ProjectsDropdownProps {
  projects: ProjectSummary[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  onRenameProject: (id: string, newName: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onClearAll: () => void;
  onNewProject: () => void;
  t?: TranslationDict;
}

export const ProjectsDropdown: React.FC<ProjectsDropdownProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onClearAll,
  onNewProject,
  t,
}) => {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const label = t?.projects ?? 'Projects';
  const newLabel = t?.newProject ?? 'New project';

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setConfirmClear(false);
      return;
    }
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (editingId) {
          setEditingId(null);
        } else if (confirmClear) {
          setConfirmClear(false);
        } else {
          setOpen(false);
        }
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, editingId, confirmClear]);

  const commitRename = () => {
    if (editingId && draftName.trim()) {
      onRenameProject(editingId, draftName.trim());
    }
    setEditingId(null);
  };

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
          className="absolute left-0 mt-1.5 w-[min(21rem,calc(100vw-1rem))] rounded-xl bg-white dark:bg-[#111520] border border-[#E2E4E9] dark:border-[#242C40] shadow-xl overflow-hidden z-50"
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
              {newLabel}
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5">
            {projects.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[#6B7280] dark:text-[#94A3B8]">
                {t?.noSavedProjects ?? 'No saved projects'}
              </div>
            ) : (
              <div className="flex flex-col gap-0.5">
                {projects.map((p) => {
                  const isActive = p.id === activeProjectId;
                  const isEditing = editingId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors ${
                        isActive
                          ? 'bg-[#EFF6FF] dark:bg-[#172554]/50'
                          : 'hover:bg-[#F3F4F6] dark:hover:bg-[#181E2E]'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-1 min-w-0">
                          <input
                            type="text"
                            autoFocus
                            value={draftName}
                            aria-label="Rename project"
                            onChange={(e) => setDraftName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitRename();
                              }
                            }}
                            className="flex-1 min-w-0 h-7 px-2 rounded bg-white dark:bg-[#0B0E14] border border-[#2563EB] text-xs text-[#111318] dark:text-[#F1F5F9] focus:outline-none"
                          />
                          <button
                            type="button"
                            aria-label="Confirm rename"
                            onClick={commitRename}
                            className="h-7 w-7 rounded flex items-center justify-center bg-[#2563EB] text-white cursor-pointer shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel rename"
                            onClick={() => setEditingId(null)}
                            className="h-7 w-7 rounded flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpen(false);
                              onSelectProject(p.id);
                            }}
                            className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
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
                                {p.pageCount}p · {p.editCount} · {formatSavedAt(p.savedAt)}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              aria-label={`Rename ${p.filename}`}
                              title={t?.rename ?? 'Rename'}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingId(p.id);
                                setDraftName(p.filename);
                              }}
                              className="h-7 w-7 rounded flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111318] dark:hover:text-[#F1F5F9] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Duplicate ${p.filename}`}
                              title={t?.duplicate ?? 'Duplicate'}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDuplicateProject(p.id);
                              }}
                              className="h-7 w-7 rounded flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111318] dark:hover:text-[#F1F5F9] hover:bg-[#E5E7EB] dark:hover:bg-[#242C40] transition-colors cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${p.filename}`}
                              title={t?.remove ?? 'Remove'}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteProject(p.id);
                              }}
                              className="h-7 w-7 rounded flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEE2E2] dark:hover:bg-[#451A1A] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {projects.length > 0 && (
            <div className="px-2 py-1.5 border-t border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between gap-2">
              {confirmClear ? (
                <>
                  <span className="text-[11px] font-medium text-[#DC2626] dark:text-[#F87171] truncate">
                    {t?.confirmClear ?? 'Clear all projects?'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-2 h-6 rounded text-[11px] font-medium text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
                    >
                      {t?.cancel ?? 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmClear(false);
                        setOpen(false);
                        onClearAll();
                      }}
                      className="px-2 h-6 rounded text-[11px] font-medium bg-[#DC2626] hover:bg-[#B91C1C] text-white cursor-pointer"
                    >
                      {t?.clearAll ?? 'Clear all'}
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="ml-auto px-2 h-6 rounded text-[11px] font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#451A1A] transition-colors cursor-pointer"
                >
                  {t?.clearAll ?? 'Clear all'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
