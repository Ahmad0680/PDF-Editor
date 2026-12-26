import React, { useState } from 'react';
import {
  FilePlus2,
  Files,
  FileText,
  ImagePlus,
  LayoutGrid,
  Moon,
  Sparkles,
  Sun,
  Type,
  Upload,
} from 'lucide-react';
import type { LanguageMode, ThemeMode } from '../types/pdf';
import type { ProjectSummary } from '../utils/draftStorage';
import type { TranslationDict } from '../i18n/translations';
import { ProjectsDropdown } from './ProjectsDropdown';

interface DropScreenProps {
  onOpenFiles: (files: FileList | File[], mode: 'open' | 'merge' | 'images') => void;
  onCreateBlank: () => void;
  onLoadSample: () => void;
  onOpenTextToPdf: () => void;
  onOpenNup?: () => void;
  projects: ProjectSummary[];
  onSelectProject: (id: string) => void;
  onRenameProject: (id: string, newName: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onClearAllProjects: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: LanguageMode;
  onToggleLang: () => void;
  t: TranslationDict;
  loading: boolean;
  error: string | null;
}

export const DropScreen: React.FC<DropScreenProps> = ({
  onOpenFiles,
  onCreateBlank,
  onLoadSample,
  onOpenTextToPdf,
  onOpenNup,
  projects,
  onSelectProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onClearAllProjects,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  t,
  loading,
  error,
}) => {
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files);
      const allImages = files.every((f) => f.type.startsWith('image/'));
      onOpenFiles(files, allImages ? 'images' : files.length > 1 ? 'merge' : 'open');
    }
  };

  const triggerInput = (accept: string, multiple: boolean, mode: 'open' | 'merge' | 'images') => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.onchange = () => {
      if (input.files && input.files.length > 0) {
        onOpenFiles(input.files, mode);
      }
    };
    input.click();
  };

  return (
    <div
      className="min-h-screen w-full bg-[#F3F4F6] dark:bg-[#0B0E14] text-[#111318] dark:text-[#F1F5F9] flex flex-col transition-colors"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={handleDrop}
    >
      <header className="h-14 px-4 sm:px-6 border-b border-[#E2E4E9] dark:border-[#1E2536] bg-white dark:bg-[#111520] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-lg font-bold tracking-tight text-[#111318] dark:text-[#F1F5F9] whitespace-nowrap shrink-0 flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" strokeWidth={2.2} />
            Folio
          </span>
          {projects.length > 0 && (
            <ProjectsDropdown
              projects={projects}
              activeProjectId={null}
              onSelectProject={onSelectProject}
              onRenameProject={onRenameProject}
              onDuplicateProject={onDuplicateProject}
              onDeleteProject={onDeleteProject}
              onClearAll={onClearAllProjects}
              onNewProject={() => triggerInput('application/pdf,.pdf', true, 'open')}
              t={t}
            />
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={lang === 'en' ? 'Switch to Bangla' : 'Switch to English'}
            className="h-9 px-2.5 rounded-lg text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] transition-colors cursor-pointer"
          >
            {lang === 'en' ? 'বাং' : 'EN'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="h-9 w-9 rounded-lg flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-xl flex flex-col items-center gap-7">
          <button
            type="button"
            onClick={() => triggerInput('application/pdf,.pdf', true, 'open')}
            disabled={loading}
            className={`w-full rounded-2xl border-2 border-dashed transition-all duration-150 bg-white dark:bg-[#111520] px-8 py-14 flex flex-col items-center justify-center gap-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
              dragging
                ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/40 scale-[1.01]'
                : 'border-[#CBD0DA] dark:border-[#242C40] hover:border-[#2563EB]/60 dark:hover:border-[#3B82F6]/60'
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-[#F3F4F6] dark:bg-[#181E2E] flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA]">
              <Upload className="w-6 h-6" strokeWidth={1.8} />
            </div>
            <div className="text-center">
              <h1 className="text-xl font-semibold tracking-tight text-[#111318] dark:text-[#F1F5F9]">
                {loading ? t.opening : t.dropPdf}
              </h1>
            </div>
            <span className="mt-1 px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap">
              {t.openPdf}
            </span>
          </button>

          {error && (
            <div
              role="alert"
              className="w-full px-4 py-2.5 rounded-lg bg-[#FEF2F2] dark:bg-[#451A1A] border border-[#FECACA] dark:border-[#7F1D1D] text-[#B91C1C] dark:text-[#FCA5A5] text-sm text-center"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => triggerInput('application/pdf,.pdf', true, 'merge')}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-white dark:bg-[#111520] border border-[#E2E4E9] dark:border-[#1E2536] hover:border-[#CBD0DA] dark:hover:border-[#334155] hover:bg-[#F9FAFB] dark:hover:bg-[#181E2E] text-sm font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Files className="w-4 h-4 text-[#4B5563] dark:text-[#94A3B8]" />
              {t.merge}
            </button>
            <button
              type="button"
              onClick={() => triggerInput('image/png,image/jpeg,image/webp', true, 'images')}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-white dark:bg-[#111520] border border-[#E2E4E9] dark:border-[#1E2536] hover:border-[#CBD0DA] dark:hover:border-[#334155] hover:bg-[#F9FAFB] dark:hover:bg-[#181E2E] text-sm font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-[#4B5563] dark:text-[#94A3B8]" />
              {t.imagesToPdf}
            </button>
            <button
              type="button"
              onClick={onOpenTextToPdf}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-white dark:bg-[#111520] border border-[#E2E4E9] dark:border-[#1E2536] hover:border-[#CBD0DA] dark:hover:border-[#334155] hover:bg-[#F9FAFB] dark:hover:bg-[#181E2E] text-sm font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Type className="w-4 h-4 text-[#4B5563] dark:text-[#94A3B8]" />
              {t.textToPdf}
            </button>
            {onOpenNup && (
              <button
                type="button"
                onClick={onOpenNup}
                disabled={loading}
                className="px-4 py-2 rounded-lg bg-white dark:bg-[#111520] border border-[#E2E4E9] dark:border-[#1E2536] hover:border-[#CBD0DA] dark:hover:border-[#334155] hover:bg-[#F9FAFB] dark:hover:bg-[#181E2E] text-sm font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LayoutGrid className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                {t.nupShort}
              </button>
            )}
            <button
              type="button"
              onClick={onCreateBlank}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-white dark:bg-[#111520] border border-[#E2E4E9] dark:border-[#1E2536] hover:border-[#CBD0DA] dark:hover:border-[#334155] hover:bg-[#F9FAFB] dark:hover:bg-[#181E2E] text-sm font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4 text-[#4B5563] dark:text-[#94A3B8]" />
              {t.blank}
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-white dark:bg-[#111520] border border-[#E2E4E9] dark:border-[#1E2536] hover:border-[#CBD0DA] dark:hover:border-[#334155] hover:bg-[#F9FAFB] dark:hover:bg-[#181E2E] text-sm font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
              {t.sample}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
