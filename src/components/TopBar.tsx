import React from 'react';
import {
  Download,
  FilePlus2,
  FileText,
  Grid2x2,
  LayoutGrid,
  Maximize2,
  Minus,
  Moon,
  PanelLeft,
  PenTool,
  Plus,
  Redo2,
  Rows3,
  Search,
  Square,
  Sun,
  Table2,
  Undo2,
} from 'lucide-react';
import type { LanguageMode, ScrollMode, ThemeMode, ViewMode } from '../types/pdf';
import type { ProjectSummary } from '../utils/draftStorage';
import type { TranslationDict } from '../i18n/translations';
import { ProjectsDropdown } from './ProjectsDropdown';

interface TopBarProps {
  filename: string;
  onFilenameChange: (name: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  scrollMode: ScrollMode;
  onScrollModeChange: (mode: ScrollMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: LanguageMode;
  onToggleLang: () => void;
  t: TranslationDict;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onFitWidth: () => void;
  projects: ProjectSummary[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  onRenameProject: (id: string, newName: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onClearAllProjects: () => void;
  onNewProject: () => void;
  onOpenSearch: () => void;
  onOpenTools: () => void;
  onOpenExport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  filename,
  onFilenameChange,
  viewMode,
  onViewModeChange,
  scrollMode,
  onScrollModeChange,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  t,
  sidebarOpen,
  onToggleSidebar,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoom,
  onZoomChange,
  onFitWidth,
  projects,
  activeProjectId,
  onSelectProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onClearAllProjects,
  onNewProject,
  onOpenSearch,
  onOpenTools,
  onOpenExport,
}) => {
  const zoomPct = Math.round(zoom * 100);

  return (
    <header className="h-14 px-2 sm:px-3 md:px-4 bg-white dark:bg-[#111520] border-b border-[#E2E4E9] dark:border-[#1E2536] flex items-center justify-between gap-1.5 md:gap-2.5 shrink-0 z-30">
      {/* Left: Brand, Sidebar Toggle, Projects Dropdown, New Project, Document Name */}
      <div className="flex items-center gap-1 md:gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onNewProject}
          aria-label="Folio home"
          title="New project"
          className="hidden sm:flex h-9 px-1.5 md:px-2 rounded-lg items-center gap-1.5 text-[#111318] dark:text-[#F1F5F9] font-bold tracking-tight hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileText className="w-4.5 h-4.5 text-[#2563EB] dark:text-[#60A5FA]" strokeWidth={2.2} />
          <span className="hidden xl:inline text-base">Folio</span>
        </button>

        {viewMode === 'edit' && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'Hide pages' : 'Show pages'}
            aria-pressed={sidebarOpen}
            title="Pages"
            className={`h-8 w-8 sm:h-9 sm:w-9 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              sidebarOpen
                ? 'bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                : 'text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536]'
            }`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        <ProjectsDropdown
          projects={projects}
          activeProjectId={activeProjectId}
          onSelectProject={onSelectProject}
          onRenameProject={onRenameProject}
          onDuplicateProject={onDuplicateProject}
          onDeleteProject={onDeleteProject}
          onClearAll={onClearAllProjects}
          onNewProject={onNewProject}
          t={t}
        />

        <button
          type="button"
          onClick={onNewProject}
          aria-label={t.newProject}
          title={t.newProject}
          className="hidden sm:flex h-9 px-2 lg:px-2.5 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] hover:bg-[#F9FAFB] dark:hover:bg-[#242C40] text-sm font-medium text-[#111318] dark:text-[#F1F5F9] items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
          <span className="hidden lg:inline">{t.newProject}</span>
        </button>

        <span className="hidden 2xl:block h-5 w-px bg-[#E2E4E9] dark:bg-[#1E2536] mx-0.5 shrink-0" aria-hidden="true" />

        <label htmlFor="doc-filename" className="sr-only">
          Document name
        </label>
        <input
          id="doc-filename"
          type="text"
          value={filename}
          onChange={(e) => onFilenameChange(e.target.value)}
          spellCheck={false}
          className="hidden 2xl:block w-40 h-8 px-2 text-sm font-medium text-[#111318] dark:text-[#F1F5F9] bg-transparent rounded-md hover:bg-[#F3F4F6] dark:hover:bg-[#181E2E] focus:bg-[#F3F4F6] dark:focus:bg-[#181E2E] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 truncate"
        />
      </div>

      {/* Center: View Modes (Edit | Organize | Table) + Undo/Redo */}
      <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
        <div
          role="tablist"
          aria-label="Workspace mode"
          className="flex items-center p-0.5 bg-[#F3F4F6] dark:bg-[#181E2E] rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'edit'}
            onClick={() => onViewModeChange('edit')}
            className={`h-8 px-2 sm:px-2.5 text-xs sm:text-sm font-medium rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'edit'
                ? 'bg-white dark:bg-[#242C40] text-[#111318] dark:text-[#F1F5F9] shadow-xs'
                : 'text-[#4B5563] dark:text-[#94A3B8] hover:text-[#111318] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.edit}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'organize'}
            onClick={() => onViewModeChange('organize')}
            className={`h-8 px-2 sm:px-2.5 text-xs sm:text-sm font-medium rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'organize'
                ? 'bg-white dark:bg-[#242C40] text-[#111318] dark:text-[#F1F5F9] shadow-xs'
                : 'text-[#4B5563] dark:text-[#94A3B8] hover:text-[#111318] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.organize}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'table'}
            onClick={() => onViewModeChange('table')}
            className={`h-8 px-2 sm:px-2.5 text-xs sm:text-sm font-medium rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'table'
                ? 'bg-white dark:bg-[#242C40] text-[#111318] dark:text-[#F1F5F9] shadow-xs'
                : 'text-[#4B5563] dark:text-[#94A3B8] hover:text-[#111318] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.table}</span>
          </button>
        </div>

        <div className="hidden lg:flex items-center gap-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Right: Scroll Mode, Search, Zoom, Theme, Tools Hub, Export */}
      <div className="flex items-center gap-1 md:gap-1.5 shrink-0">
        {viewMode === 'edit' && (
          <>
            <button
              type="button"
              onClick={() => onScrollModeChange(scrollMode === 'single' ? 'scroll' : 'single')}
              aria-label={scrollMode === 'single' ? 'Continuous scroll view' : 'Single page view'}
              title={scrollMode === 'single' ? 'Continuous scroll' : 'Single page'}
              className={`hidden sm:flex h-8 w-8 rounded-lg items-center justify-center transition-colors cursor-pointer ${
                scrollMode === 'scroll'
                  ? 'bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536]'
              }`}
            >
              {scrollMode === 'scroll' ? <Rows3 className="w-4 h-4" /> : <Square className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search text"
              title="Search (Ctrl+F)"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <div className="hidden xl:flex items-center gap-0.5 bg-[#F3F4F6] dark:bg-[#181E2E] rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => onZoomChange(Math.max(0.25, +(zoom - 0.15).toFixed(2)))}
                aria-label="Zoom out"
                className="h-7 w-7 rounded-md flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-white dark:hover:bg-[#242C40] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span
                data-testid="zoom-indicator"
                className="w-11 text-center text-xs font-mono tabular-nums font-medium text-[#111318] dark:text-[#F1F5F9] select-none"
              >
                {zoomPct}%
              </span>
              <button
                type="button"
                onClick={() => onZoomChange(Math.min(3, +(zoom + 0.15).toFixed(2)))}
                aria-label="Zoom in"
                className="h-7 w-7 rounded-md flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-white dark:hover:bg-[#242C40] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onFitWidth}
                aria-label="Fit width"
                title="Fit width"
                className="h-7 w-7 rounded-md flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-white dark:hover:bg-[#242C40] cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={onToggleLang}
          aria-label={lang === 'en' ? 'Switch to Bangla' : 'Switch to English'}
          title={lang === 'en' ? 'বাংলা' : 'English'}
          className="hidden sm:flex h-8 px-2 rounded-lg items-center justify-center text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {lang === 'en' ? 'বাং' : 'EN'}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={t.theme}
          className="h-8 w-8 rounded-lg flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenTools}
          aria-label={t.tools}
          className="h-9 px-2.5 sm:px-3 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white dark:bg-[#181E2E] hover:bg-[#F9FAFB] dark:hover:bg-[#242C40] text-sm font-medium text-[#111318] dark:text-[#F1F5F9] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Grid2x2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
          <span className="hidden sm:inline">{t.tools}</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="h-9 px-2.5 sm:px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">{t.export}</span>
        </button>
      </div>
    </header>
  );
};
