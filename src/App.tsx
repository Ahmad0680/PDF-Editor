import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react';
import { zipSync } from 'fflate';
import type {
  Annotation,
  CropInsets,
  DocumentMetadata,
  DocumentSnapshot,
  LanguageMode,
  NupOptions,
  PageNumberConfig,
  PdfFormField,
  PdfPageItem,
  ScrollMode,
  SearchMatch,
  ThemeMode,
  ToolStyle,
  ToolType,
  ViewMode,
  WatermarkConfig,
} from './types/pdf';
import {
  alignAnnotations,
  clamp,
  computeSplitChunks,
  createId,
  deletePageItem,
  distributeAnnotations,
  duplicatePageItem,
  formatBytes,
  getDisplayedPageSize,
  pushHistory,
  redoHistory,
  reorderAnnotationLayer,
  reorderPages,
  rotatePageBy,
  sanitizeFilename,
  undoHistory,
  type AlignDirection,
  type HistoryState,
} from './utils/pdfOps';
import {
  A4_PT,
  applyPdfFormFields,
  buildEditedPdf,
  buildNupPdfBytes,
  buildRasterizedPdfFromJpegs,
  buildTextToPdfBytes,
  createBlankPdfBytes,
  createSamplePdfBytes,
  DEFAULT_METADATA,
  DEFAULT_PAGE_NUMBERS,
  DEFAULT_WATERMARK,
  downloadBlob,
  extractPdfFormFields,
  inspectPdfSource,
} from './utils/pdfEngine';
import {
  clearPdfRendererCache,
  extractDocumentTextByPage,
  renderPageToCanvas,
  searchDocumentText,
} from './utils/pdfRenderer';
import {
  clearAllProjects,
  deleteProject,
  duplicateProject,
  getActiveProjectId,
  listProjects,
  loadProject,
  renameProject,
  saveProject,
  setActiveProjectId as persistActiveProjectId,
  type ProjectSummary,
} from './utils/draftStorage';
import { getTranslations } from './i18n/translations';
import { DropScreen } from './components/DropScreen';
import { TopBar } from './components/TopBar';
import { ToolRail } from './components/ToolRail';
import { ContextBar } from './components/ContextBar';
import { ThumbnailSidebar } from './components/ThumbnailSidebar';
import { PageCanvas } from './components/PageCanvas';
import type { ToolActionId } from './components/ToolsHubModal';

const OrganizeGrid = lazy(() =>
  import('./components/OrganizeGrid').then((m) => ({ default: m.OrganizeGrid }))
);
const TableView = lazy(() =>
  import('./components/TableView').then((m) => ({ default: m.TableView }))
);
const SignatureModal = lazy(() =>
  import('./components/SignatureModal').then((m) => ({ default: m.SignatureModal }))
);
const ToolsHubModal = lazy(() =>
  import('./components/ToolsHubModal').then((m) => ({ default: m.ToolsHubModal }))
);
const CropModal = lazy(() =>
  import('./components/CropModal').then((m) => ({ default: m.CropModal }))
);
const TextToPdfModal = lazy(() =>
  import('./components/TextToPdfModal').then((m) => ({ default: m.TextToPdfModal }))
);
const ComparePdfModal = lazy(() =>
  import('./components/ComparePdfModal').then((m) => ({ default: m.ComparePdfModal }))
);
const FormFieldsModal = lazy(() =>
  import('./components/FormFieldsModal').then((m) => ({ default: m.FormFieldsModal }))
);
const NupModal = lazy(() =>
  import('./components/NupModal').then((m) => ({ default: m.NupModal }))
);
const ExportModal = lazy(() =>
  import('./components/DocumentToolModals').then((m) => ({ default: m.ExportModal }))
);
const MetadataModal = lazy(() =>
  import('./components/DocumentToolModals').then((m) => ({ default: m.MetadataModal }))
);
const PageNumbersModal = lazy(() =>
  import('./components/DocumentToolModals').then((m) => ({ default: m.PageNumbersModal }))
);
const WatermarkModal = lazy(() =>
  import('./components/DocumentToolModals').then((m) => ({ default: m.WatermarkModal }))
);

const THEME_STORAGE_KEY = 'folio_theme_v1';
const LANG_STORAGE_KEY = 'folio_lang_v1';

const EMPTY_SNAPSHOT: DocumentSnapshot = {
  pages: [],
  annotations: [],
  watermark: DEFAULT_WATERMARK,
  pageNumbers: DEFAULT_PAGE_NUMBERS,
  metadata: DEFAULT_METADATA,
};

const DEFAULT_STYLE: ToolStyle = {
  color: '#111318',
  fillColor: '',
  textBgColor: '',
  strokeWidth: 2,
  fontSize: 16,
  fontFamily: 'sans',
  bold: false,
  italic: false,
  align: 'left',
  opacity: 1,
  stampLabel: 'APPROVED',
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 800, height: img.naturalHeight || 600 });
    img.onerror = reject;
    img.src = dataUrl;
  });
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const [lang, setLang] = useState<LanguageMode>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'bn' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });

  const t = useMemo(() => getTranslations(lang), [lang]);

  const [sources, setSources] = useState<Map<string, Uint8Array>>(() => new Map());
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: EMPTY_SNAPSHOT,
    future: [],
  });
  const [filename, setFilename] = useState('document');
  const [activePageId, setActivePageId] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('edit');
  const [scrollMode, setScrollMode] = useState<ScrollMode>('single');
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [selectedAnnIds, setSelectedAnnIds] = useState<string[]>([]);
  const [style, setStyle] = useState<ToolStyle>(DEFAULT_STYLE);
  const [zoom, setZoom] = useState<number>(1);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 900 : true)
  );
  const [loading, setLoading] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<SearchMatch[]>([]);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  // Modals
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [watermarkOpen, setWatermarkOpen] = useState(false);
  const [pageNumbersOpen, setPageNumbersOpen] = useState(false);
  const [metadataOpen, setMetadataOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);
  const [textToPdfOpen, setTextToPdfOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [formsOpen, setFormsOpen] = useState(false);
  const [formFields, setFormFields] = useState<PdfFormField[]>([]);
  const [nupOpen, setNupOpen] = useState(false);

  const canvasViewportRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const toastTimerRef = useRef<number | null>(null);

  const doc = history.present;
  const hasDocument = doc.pages.length > 0;

  // Apply light/dark theme class to <html> immediately
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const activePageIndex = useMemo(() => {
    const idx = doc.pages.findIndex((p) => p.id === activePageId);
    return idx >= 0 ? idx : 0;
  }, [doc.pages, activePageId]);

  const activePage = doc.pages[activePageIndex] ?? null;

  const annotationsByPage = useMemo(() => {
    const map = new Map<string, Annotation[]>();
    for (const a of doc.annotations) {
      const list = map.get(a.pageId) ?? [];
      list.push(a);
      map.set(a.pageId, list);
    }
    return map;
  }, [doc.annotations]);

  const matchesByPage = useMemo(() => {
    const map = new Map<string, SearchMatch[]>();
    for (const m of searchMatches) {
      const list = map.get(m.pageId) ?? [];
      list.push(m);
      map.set(m.pageId, list);
    }
    return map;
  }, [searchMatches]);

  const selectedAnnotation = useMemo(
    () => doc.annotations.find((a) => a.id === selectedAnnId) ?? null,
    [doc.annotations, selectedAnnId]
  );

  // Sync activePageId if current page was deleted/undone
  useEffect(() => {
    if (doc.pages.length > 0 && !doc.pages.some((p) => p.id === activePageId)) {
      setActivePageId(doc.pages[0].id);
    }
  }, [doc.pages, activePageId]);

  // Auto-collapse sidebar drawer on narrow viewports
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 768) {
        setSidebarOpen(false);
        if (activePage) {
          const w = getDisplayedPageSize(activePage).width;
          setZoom(clamp(+((window.innerWidth - 32) / w).toFixed(2), 0.4, 0.95));
        }
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [activePage]);

  // Debounced search across all PDF pages
  useEffect(() => {
    if (!searchOpen || !searchQuery.trim() || !hasDocument) {
      setSearchMatches([]);
      setActiveMatchIdx(0);
      return;
    }
    const timer = window.setTimeout(() => {
      searchDocumentText(doc.pages, sources, searchQuery)
        .then((res) => {
          setSearchMatches(res);
          setActiveMatchIdx(0);
          if (res.length > 0) {
            setActivePageId(res[0].pageId);
          }
        })
        .catch(() => {});
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchOpen, searchQuery, doc.pages, sources, hasDocument]);

  // Auto-save active project to IndexedDB (survives browser reloads even for multi-MB PDFs)
  useEffect(() => {
    if (!draftHydrated || !hasDocument || !activeProjectId) return;
    const timer = window.setTimeout(() => {
      saveProject(activeProjectId, filename, activePageId, doc, sources).then((next) => {
        if (next.length > 0) setProjects(next);
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [draftHydrated, hasDocument, activeProjectId, filename, activePageId, doc, sources]);

  const commit = useCallback((updater: (prev: DocumentSnapshot) => DocumentSnapshot) => {
    setHistory((h) => pushHistory(h, updater(h.present)));
  }, []);

  const patchLive = useCallback((updater: (prev: DocumentSnapshot) => DocumentSnapshot) => {
    setHistory((h) => ({ ...h, present: updater(h.present) }));
  }, []);

  const fitWidth = useCallback(
    (pageOverride?: PdfPageItem | null) => {
      const target = pageOverride ?? activePage;
      const vp = canvasViewportRef.current;
      if (!target || !vp) return;
      const { width } = getDisplayedPageSize(target);
      const avail = Math.max(260, vp.clientWidth - 48);
      setZoom(clamp(+(avail / width).toFixed(2), 0.35, 1.4));
    },
    [activePage]
  );

  const flushCurrentProject = useCallback(async () => {
    if (hasDocument && activeProjectId) {
      const next = await saveProject(activeProjectId, filename, activePageId, doc, sources, false);
      if (next.length > 0) setProjects(next);
    }
  }, [hasDocument, activeProjectId, filename, activePageId, doc, sources]);

  const resetToDropScreen = useCallback(async () => {
    clearPdfRendererCache();
    setSources(new Map());
    setHistory({ past: [], present: EMPTY_SNAPSHOT, future: [] });
    setFilename('document');
    setActivePageId('');
    setSelectedAnnId(null);
    setSelectedAnnIds([]);
    setActiveProjectId(null);
    setSearchOpen(false);
    setSearchQuery('');
    setSearchMatches([]);
    setViewMode('edit');
    setActiveTool('select');
    setError(null);
    await persistActiveProjectId(null);
  }, []);

  const handleNewProject = useCallback(async () => {
    await flushCurrentProject();
    await resetToDropScreen();
  }, [flushCurrentProject, resetToDropScreen]);

  const handleSwitchProject = useCallback(
    async (targetId: string) => {
      if (targetId === activeProjectId && hasDocument) return;
      setLoading(true);
      setError(null);
      try {
        await flushCurrentProject();
        const saved = await loadProject(targetId);
        if (!saved) {
          const next = await deleteProject(targetId);
          setProjects(next);
          showToast('Project unavailable');
          return;
        }
        clearPdfRendererCache();
        setSources(new Map(saved.sources));
        setHistory({
          past: [],
          present: {
            ...saved.snapshot,
            watermark: { ...DEFAULT_WATERMARK, ...saved.snapshot.watermark },
            pageNumbers: { ...DEFAULT_PAGE_NUMBERS, ...saved.snapshot.pageNumbers },
          },
          future: [],
        });
        setFilename(saved.filename || 'document');
        setActivePageId(saved.activePageId || saved.snapshot.pages[0].id);
        setActiveProjectId(targetId);
        setSelectedAnnId(null);
        setSelectedAnnIds([]);
        setSearchOpen(false);
        setViewMode('edit');
        setActiveTool('select');
        await persistActiveProjectId(targetId);
        requestAnimationFrame(() => {
          const vpW = window.innerWidth >= 900 ? window.innerWidth - 260 : window.innerWidth - 32;
          const firstW = getDisplayedPageSize(saved.snapshot.pages[0]).width;
          setZoom(clamp(+(Math.min(vpW, 760) / firstW).toFixed(2), 0.45, 1.15));
        });
      } finally {
        setLoading(false);
      }
    },
    [activeProjectId, hasDocument, flushCurrentProject, showToast]
  );

  const handleRenameProject = useCallback(
    async (targetId: string, newName: string) => {
      const clean = newName.trim() || 'untitled';
      const next = await renameProject(targetId, clean);
      setProjects(next);
      if (targetId === activeProjectId) {
        setFilename(clean);
      }
      showToast(t.projectRenamed);
    },
    [activeProjectId, showToast, t.projectRenamed]
  );

  const handleDuplicateProject = useCallback(
    async (targetId: string) => {
      if (targetId === activeProjectId) {
        await flushCurrentProject();
      }
      const next = await duplicateProject(targetId, createId('proj'));
      setProjects(next);
      showToast(t.projectDuplicated);
    },
    [activeProjectId, flushCurrentProject, showToast, t.projectDuplicated]
  );

  const handleDeleteProject = useCallback(
    async (targetId: string) => {
      const next = await deleteProject(targetId);
      setProjects(next);
      if (targetId === activeProjectId) {
        await resetToDropScreen();
      }
      showToast(t.projectRemoved);
    },
    [activeProjectId, resetToDropScreen, showToast, t.projectRemoved]
  );

  const handleClearAllProjects = useCallback(async () => {
    await clearAllProjects();
    setProjects([]);
    await resetToDropScreen();
    showToast(t.projectsCleared);
  }, [resetToDropScreen, showToast, t.projectsCleared]);

  const loadSample = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await flushCurrentProject();
      clearPdfRendererCache();
      const bytes = await createSamplePdfBytes();
      const sourceKey = createId('src');
      const pages = await inspectPdfSource(bytes, sourceKey);
      const nextSources = new Map([[sourceKey, bytes]]);
      const nextSnap: DocumentSnapshot = {
        pages,
        annotations: [],
        watermark: DEFAULT_WATERMARK,
        pageNumbers: DEFAULT_PAGE_NUMBERS,
        metadata: { title: 'Quarterly Project Brief', author: '', subject: '', keywords: '' },
      };
      const newProjId = createId('proj');
      setSources(nextSources);
      setHistory({ past: [], present: nextSnap, future: [] });
      setFilename('product-launch-plan');
      setActivePageId(pages[0]?.id ?? '');
      setActiveProjectId(newProjId);
      setSelectedAnnId(null);
      setViewMode('edit');
      setActiveTool('select');
      const updated = await saveProject(newProjId, 'product-launch-plan', pages[0]?.id ?? '', nextSnap, nextSources);
      if (updated.length > 0) setProjects(updated);
      requestAnimationFrame(() => {
        const vpW = window.innerWidth >= 900 ? window.innerWidth - 260 : window.innerWidth - 32;
        setZoom(clamp(+(Math.min(vpW, 760) / A4_PT.width).toFixed(2), 0.45, 1.15));
      });
    } catch {
      setError('Could not initialize sample PDF.');
    } finally {
      setLoading(false);
    }
  }, [flushCurrentProject]);

  // Restore saved IndexedDB projects & active draft on first boot (unless ?autostart=1 opens fresh sample)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      listProjects()
        .then((list) => setProjects(list))
        .finally(() => loadSample().finally(() => setDraftHydrated(true)));
      return;
    }
    Promise.all([listProjects(), getActiveProjectId()])
      .then(async ([list, activeId]) => {
        setProjects(list);
        if (!activeId) return;
        const saved = await loadProject(activeId);
        if (saved && saved.snapshot.pages.length > 0) {
          setSources(new Map(saved.sources));
          setHistory({
            past: [],
            present: {
              ...saved.snapshot,
              watermark: { ...DEFAULT_WATERMARK, ...saved.snapshot.watermark },
              pageNumbers: { ...DEFAULT_PAGE_NUMBERS, ...saved.snapshot.pageNumbers },
            },
            future: [],
          });
          setFilename(saved.filename || 'document');
          setActivePageId(saved.activePageId || saved.snapshot.pages[0].id);
          setActiveProjectId(activeId);
          requestAnimationFrame(() => {
            const vpW = window.innerWidth >= 900 ? window.innerWidth - 260 : window.innerWidth - 32;
            const firstW = getDisplayedPageSize(saved.snapshot.pages[0]).width;
            setZoom(clamp(+(Math.min(vpW, 760) / firstW).toFixed(2), 0.45, 1.15));
          });
        }
      })
      .finally(() => setDraftHydrated(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createBlank = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await flushCurrentProject();
      clearPdfRendererCache();
      const bytes = await createBlankPdfBytes(A4_PT.width, A4_PT.height, 1);
      const sourceKey = createId('src');
      const pages: PdfPageItem[] = [
        {
          id: createId('page'),
          kind: 'blank',
          widthPt: A4_PT.width,
          heightPt: A4_PT.height,
          rotation: 0,
        },
      ];
      const nextSources = new Map([[sourceKey, bytes]]);
      const nextSnap: DocumentSnapshot = {
        pages,
        annotations: [],
        watermark: DEFAULT_WATERMARK,
        pageNumbers: DEFAULT_PAGE_NUMBERS,
        metadata: DEFAULT_METADATA,
      };
      const newProjId = createId('proj');
      setSources(nextSources);
      setHistory({ past: [], present: nextSnap, future: [] });
      setFilename('untitled');
      setActivePageId(pages[0].id);
      setActiveProjectId(newProjId);
      setSelectedAnnId(null);
      setViewMode('edit');
      setActiveTool('text');
      const updated = await saveProject(newProjId, 'untitled', pages[0].id, nextSnap, nextSources);
      if (updated.length > 0) setProjects(updated);
      requestAnimationFrame(() => setZoom(window.innerWidth < 640 ? 0.58 : 1));
    } catch {
      setError('Could not create blank PDF.');
    } finally {
      setLoading(false);
    }
  }, [flushCurrentProject]);

  const openFiles = useCallback(
    async (fileList: FileList | File[], mode: 'open' | 'merge' | 'images') => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setLoading(true);
      setError(null);
      try {
        const nextSources = new Map(mode === 'open' ? [] : sources);
        const newPages: PdfPageItem[] = [];
        let firstTitle = '';

        for (const file of files) {
          if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
            const buf = await file.arrayBuffer();
            const bytes = new Uint8Array(buf);
            const sourceKey = createId('src');
            const extracted = await inspectPdfSource(bytes, sourceKey);
            nextSources.set(sourceKey, bytes);
            newPages.push(...extracted);
            if (!firstTitle) firstTitle = file.name.replace(/\.pdf$/i, '');
          } else if (file.type.startsWith('image/')) {
            const dataUrl = await readFileAsDataUrl(file);
            const dims = await getImageDimensions(dataUrl);
            const scale = Math.min(A4_PT.width / dims.width, A4_PT.height / dims.height);
            newPages.push({
              id: createId('imgp'),
              kind: 'image',
              imageDataUrl: dataUrl,
              widthPt: Math.max(100, dims.width * scale),
              heightPt: Math.max(100, dims.height * scale),
              rotation: 0,
            });
            if (!firstTitle) firstTitle = file.name.replace(/\.[^.]+$/, '');
          }
        }

        if (newPages.length === 0) {
          setError('No supported PDF or image files selected.');
          return;
        }

        if (mode === 'open' || !hasDocument) {
          await flushCurrentProject();
          clearPdfRendererCache();
          const nextSnap: DocumentSnapshot = {
            pages: newPages,
            annotations: [],
            watermark: DEFAULT_WATERMARK,
            pageNumbers: DEFAULT_PAGE_NUMBERS,
            metadata: DEFAULT_METADATA,
          };
          const newProjId = createId('proj');
          const nextName = firstTitle || 'document';
          setSources(nextSources);
          setHistory({ past: [], present: nextSnap, future: [] });
          setFilename(nextName);
          setActivePageId(newPages[0].id);
          setActiveProjectId(newProjId);
          setSelectedAnnId(null);
          setViewMode('edit');
          setActiveTool('select');
          const updated = await saveProject(newProjId, nextName, newPages[0].id, nextSnap, nextSources);
          if (updated.length > 0) setProjects(updated);
          requestAnimationFrame(() => {
            const vpW = window.innerWidth >= 900 ? window.innerWidth - 260 : window.innerWidth - 32;
            const targetW = getDisplayedPageSize(newPages[0]).width;
            setZoom(clamp(+(Math.min(vpW, 820) / targetW).toFixed(2), 0.45, 1.15));
          });
        } else {
          setSources(nextSources);
          commit((prev) => ({
            ...prev,
            pages: [...prev.pages, ...newPages],
          }));
          showToast(`Added ${newPages.length} ${newPages.length === 1 ? 'page' : 'pages'}`);
        }
      } catch {
        setError('Could not read file. Make sure it is a valid PDF or image.');
      } finally {
        setLoading(false);
      }
    },
    [sources, hasDocument, flushCurrentProject, commit, showToast]
  );

  const handleTextToPdf = useCallback(
    async (opts: { title: string; text: string; fontSize: number; mode: 'replace' | 'append' }) => {
      setLoading(true);
      try {
        const bytes = await buildTextToPdfBytes(opts.text, opts.title, opts.fontSize);
        const sourceKey = createId('txtpdf');
        const newPages = await inspectPdfSource(bytes, sourceKey);
        if (opts.mode === 'replace' || !hasDocument) {
          await flushCurrentProject();
          clearPdfRendererCache();
          const nextSources = new Map([[sourceKey, bytes]]);
          const nextSnap: DocumentSnapshot = {
            pages: newPages,
            annotations: [],
            watermark: DEFAULT_WATERMARK,
            pageNumbers: DEFAULT_PAGE_NUMBERS,
            metadata: { ...DEFAULT_METADATA, title: opts.title },
          };
          const newProjId = createId('proj');
          const nextName = opts.title.trim() || 'text-document';
          setSources(nextSources);
          setHistory({ past: [], present: nextSnap, future: [] });
          setFilename(nextName);
          setActivePageId(newPages[0].id);
          setActiveProjectId(newProjId);
          setViewMode('edit');
          const updated = await saveProject(newProjId, nextName, newPages[0].id, nextSnap, nextSources);
          if (updated.length > 0) setProjects(updated);
          showToast('PDF created');
        } else {
          setSources((prev) => {
            const next = new Map(prev);
            next.set(sourceKey, bytes);
            return next;
          });
          commit((prev) => ({ ...prev, pages: [...prev.pages, ...newPages] }));
          showToast(`Appended ${newPages.length} page(s)`);
        }
      } catch {
        showToast('Could not create PDF');
      } finally {
        setLoading(false);
      }
    },
    [hasDocument, flushCurrentProject, commit, showToast]
  );

  const promptFilePicker = useCallback(
    (accept: string, multiple: boolean, onPicked: (files: FileList) => void) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = accept;
      input.multiple = multiple;
      input.onchange = () => {
        if (input.files && input.files.length > 0) onPicked(input.files);
      };
      input.click();
    },
    []
  );

  const handleInsertImageOnPage = useCallback(() => {
    if (!activePage) return;
    promptFilePicker('image/png,image/jpeg,image/webp', false, async (files) => {
      const file = files[0];
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const dims = await getImageDimensions(dataUrl);
        const { width: dispW, height: dispH } = getDisplayedPageSize(activePage);
        const ratio = dims.width / Math.max(1, dims.height);
        const w = 0.34;
        const h = clamp((w * dispW) / ratio / dispH, 0.06, 0.65);
        const ann: Annotation = {
          id: createId('img'),
          pageId: activePage.id,
          type: 'image',
          x: clamp(0.5 - w / 2, 0, 1 - w),
          y: clamp(0.5 - h / 2, 0, 1 - h),
          w,
          h,
          opacity: 1,
          dataUrl,
          aspectRatio: ratio,
        };
        commit((prev) => ({ ...prev, annotations: [...prev.annotations, ann] }));
        setSelectedAnnId(ann.id);
        setActiveTool('select');
      } catch {
        showToast('Image failed to load');
      }
    });
  }, [activePage, commit, promptFilePicker, showToast]);

  const handlePlaceSignature = useCallback(
    (dataUrl: string, aspectRatio: number) => {
      if (!activePage) return;
      const { width: dispW, height: dispH } = getDisplayedPageSize(activePage);
      const w = 0.28;
      const h = clamp((w * dispW) / aspectRatio / dispH, 0.05, 0.25);
      const ann: Annotation = {
        id: createId('sig'),
        pageId: activePage.id,
        type: 'signature',
        x: clamp(0.5 - w / 2, 0, 1 - w),
        y: clamp(0.76 - h / 2, 0, 1 - h),
        w,
        h,
        opacity: 1,
        dataUrl,
        aspectRatio,
      };
      commit((prev) => ({ ...prev, annotations: [...prev.annotations, ann] }));
      setSelectedAnnId(ann.id);
      setActiveTool('select');
    },
    [activePage, commit]
  );

  const handleSelectAnnotation = useCallback((id: string | null, additive = false) => {
    if (!id) {
      setSelectedAnnId(null);
      setSelectedAnnIds([]);
      return;
    }
    if (additive) {
      setSelectedAnnIds((prev) => {
        const base = prev.length > 0 ? prev : selectedAnnId ? [selectedAnnId] : [];
        const exists = base.includes(id);
        const next = exists ? base.filter((x) => x !== id) : [...base, id];
        setSelectedAnnId(next.length > 0 ? next[next.length - 1] : null);
        return next;
      });
    } else {
      setSelectedAnnId(id);
      setSelectedAnnIds([id]);
    }
  }, [selectedAnnId]);

  const handleAddAnnotation = useCallback(
    (ann: Annotation, selectAfter = false) => {
      commit((prev) => ({ ...prev, annotations: [...prev.annotations, ann] }));
      if (selectAfter) {
        setSelectedAnnId(ann.id);
        setSelectedAnnIds([ann.id]);
      }
    },
    [commit]
  );

  const handleUpdateAnnotation = useCallback(
    (id: string, patch: Partial<Annotation>, recordHistory = true) => {
      const updater = (prev: DocumentSnapshot): DocumentSnapshot => ({
        ...prev,
        annotations: prev.annotations.map((a) =>
          a.id === id ? ({ ...a, ...patch } as Annotation) : a
        ),
      });
      if (recordHistory) commit(updater);
      else patchLive(updater);
    },
    [commit, patchLive]
  );

  const handleMoveAnnotations = useCallback(
    (updates: Array<{ id: string; patch: Partial<Annotation> }>, recordHistory = true) => {
      const patchMap = new Map(updates.map((u) => [u.id, u.patch]));
      const updater = (prev: DocumentSnapshot): DocumentSnapshot => ({
        ...prev,
        annotations: prev.annotations.map((a) => {
          const patch = patchMap.get(a.id);
          return patch ? ({ ...a, ...patch } as Annotation) : a;
        }),
      });
      if (recordHistory) commit(updater);
      else patchLive(updater);
    },
    [commit, patchLive]
  );

  const handleAlignSelected = useCallback(
    (dir: AlignDirection) => {
      const ids = selectedAnnIds.length > 0 ? selectedAnnIds : selectedAnnId ? [selectedAnnId] : [];
      if (ids.length === 0) return;
      commit((prev) => ({
        ...prev,
        annotations: alignAnnotations(prev.annotations, ids, dir),
      }));
    },
    [selectedAnnIds, selectedAnnId, commit]
  );

  const handleDistributeSelected = useCallback(
    (axis: 'h' | 'v') => {
      const ids = selectedAnnIds.length > 0 ? selectedAnnIds : selectedAnnId ? [selectedAnnId] : [];
      if (ids.length < 3) return;
      commit((prev) => ({
        ...prev,
        annotations: distributeAnnotations(prev.annotations, ids, axis),
      }));
    },
    [selectedAnnIds, selectedAnnId, commit]
  );

  const handleDeleteSelected = useCallback(() => {
    const ids = selectedAnnIds.length > 0 ? selectedAnnIds : selectedAnnId ? [selectedAnnId] : [];
    if (ids.length === 0) return;
    const delSet = new Set(ids);
    commit((prev) => ({
      ...prev,
      annotations: prev.annotations.filter((a) => !delSet.has(a.id)),
    }));
    setSelectedAnnId(null);
    setSelectedAnnIds([]);
  }, [selectedAnnIds, selectedAnnId, commit]);

  const handleDuplicateSelected = useCallback(() => {
    const ids = selectedAnnIds.length > 0 ? selectedAnnIds : selectedAnnId ? [selectedAnnId] : [];
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const originals = doc.annotations.filter((a) => idSet.has(a.id));
    if (originals.length === 0) return;
    const copies: Annotation[] = originals.map((orig) => ({
      ...orig,
      id: createId('dup'),
      x: clamp(orig.x + 0.025, 0, Math.max(0, 1 - orig.w)),
      y: clamp(orig.y + 0.025, 0, Math.max(0, 1 - orig.h)),
    }));
    commit((prev) => ({ ...prev, annotations: [...prev.annotations, ...copies] }));
    const nextIds = copies.map((c) => c.id);
    setSelectedAnnIds(nextIds);
    setSelectedAnnId(nextIds[nextIds.length - 1] ?? null);
  }, [selectedAnnIds, selectedAnnId, doc.annotations, commit]);

  const handleAddBlankPage = useCallback(() => {
    const refPage = activePage ?? { widthPt: A4_PT.width, heightPt: A4_PT.height };
    const newPage: PdfPageItem = {
      id: createId('page'),
      kind: 'blank',
      widthPt: refPage.widthPt,
      heightPt: refPage.heightPt,
      rotation: 0,
    };
    commit((prev) => {
      const idx = prev.pages.findIndex((p) => p.id === activePageId);
      const insertAt = idx >= 0 ? idx + 1 : prev.pages.length;
      const nextPages = [...prev.pages.slice(0, insertAt), newPage, ...prev.pages.slice(insertAt)];
      return { ...prev, pages: nextPages };
    });
    setActivePageId(newPage.id);
    showToast('Blank page added');
  }, [activePage, activePageId, commit, showToast]);

  const handleDownloadPdf = useCallback(
    async (opts: { filename: string; optimized: boolean; quality: number; pageIndices?: number[] }) => {
      setExportBusy(true);
      try {
        const rawPdf = await buildEditedPdf(doc, sources, opts.pageIndices);
        let finalBytes = rawPdf;

        if (opts.optimized) {
          const tempKey = createId('tmp');
          const tempPages = await inspectPdfSource(rawPdf, tempKey);
          const tempSources = new Map([[tempKey, rawPdf]]);
          const rasterized: Array<{ dataUrl: string; widthPt: number; heightPt: number }> = [];
          const off = document.createElement('canvas');
          for (const tp of tempPages) {
            await renderPageToCanvas(tp, tempSources, off, 1.5, 1);
            rasterized.push({
              dataUrl: off.toDataURL('image/jpeg', opts.quality),
              widthPt: tp.widthPt,
              heightPt: tp.heightPt,
            });
          }
          finalBytes = await buildRasterizedPdfFromJpegs(rasterized, doc.metadata);
          const savedMsg = `${formatBytes(rawPdf.byteLength)} → ${formatBytes(finalBytes.byteLength)}`;
          downloadBlob(finalBytes, sanitizeFilename(opts.filename, 'pdf'));
          setExportOpen(false);
          showToast(`Saved (${savedMsg})`);
          return;
        }

        downloadBlob(finalBytes, sanitizeFilename(opts.filename, 'pdf'));
        setExportOpen(false);
        showToast(`PDF exported (${formatBytes(finalBytes.byteLength)})`);
      } catch {
        showToast('Export failed');
      } finally {
        setExportBusy(false);
      }
    },
    [doc, sources, showToast]
  );

  const handleSplitChunkZip = useCallback(
    async (opts: { filename: string; chunkSize: number }) => {
      setExportBusy(true);
      try {
        const chunks = computeSplitChunks(doc.pages.length, opts.chunkSize);
        const filesObj: Record<string, Uint8Array> = {};
        for (let i = 0; i < chunks.length; i++) {
          const partBytes = await buildEditedPdf(doc, sources, chunks[i]);
          const partName = `part-${String(i + 1).padStart(2, '0')}.pdf`;
          filesObj[partName] = partBytes;
        }
        const zipped = zipSync(filesObj, { level: 0 });
        downloadBlob(zipped, sanitizeFilename(`${opts.filename}-split`, 'zip'), 'application/zip');
        setExportOpen(false);
        showToast(`Split into ${chunks.length} PDFs`);
      } catch {
        showToast('Split failed');
      } finally {
        setExportBusy(false);
      }
    },
    [doc, sources, showToast]
  );

  const handleExtractPages = useCallback(
    async (indices: number[]) => {
      if (indices.length === 0) return;
      setExportBusy(true);
      try {
        const bytes = await buildEditedPdf(doc, sources, indices);
        downloadBlob(bytes, sanitizeFilename(`${filename}-extracted`, 'pdf'));
        showToast(`Extracted ${indices.length} ${indices.length === 1 ? 'page' : 'pages'}`);
      } catch {
        showToast('Extract failed');
      } finally {
        setExportBusy(false);
      }
    },
    [doc, sources, filename, showToast]
  );

  const handleExportImagesZip = useCallback(
    async (opts: { filename: string; format: 'png' | 'jpeg'; pageIndices?: number[] }) => {
      setExportBusy(true);
      try {
        const rawPdf = await buildEditedPdf(doc, sources, opts.pageIndices);
        const tempKey = createId('tmpzip');
        const tempPages = await inspectPdfSource(rawPdf, tempKey);
        const tempSources = new Map([[tempKey, rawPdf]]);
        const off = document.createElement('canvas');
        const mime = opts.format === 'png' ? 'image/png' : 'image/jpeg';
        const ext = opts.format === 'png' ? 'png' : 'jpg';

        if (tempPages.length === 1) {
          await renderPageToCanvas(tempPages[0], tempSources, off, 2, 1);
          downloadBlob(dataUrlToUint8Array(off.toDataURL(mime, 0.92)), sanitizeFilename(`${opts.filename}-page-1`, ext), mime);
        } else {
          const filesObj: Record<string, Uint8Array> = {};
          for (let i = 0; i < tempPages.length; i++) {
            await renderPageToCanvas(tempPages[i], tempSources, off, 2, 1);
            filesObj[`page-${String(i + 1).padStart(2, '0')}.${ext}`] = dataUrlToUint8Array(off.toDataURL(mime, 0.92));
          }
          const zipped = zipSync(filesObj, { level: 0 });
          downloadBlob(zipped, sanitizeFilename(`${opts.filename}-images`, 'zip'), 'application/zip');
        }
        setExportOpen(false);
        showToast('Images exported');
      } catch {
        showToast('Image export failed');
      } finally {
        setExportBusy(false);
      }
    },
    [doc, sources, showToast]
  );

  const handleExportText = useCallback(
    async (opts: { filename: string; format: 'txt' | 'html' }) => {
      setExportBusy(true);
      try {
        const textMap = await extractDocumentTextByPage(doc.pages, sources);
        const encoder = new TextEncoder();
        if (opts.format === 'txt') {
          const body = doc.pages
            .map((p, i) => `--- Page ${i + 1} ---\n${textMap.get(p.id) ?? ''}`)
            .join('\n\n');
          downloadBlob(encoder.encode(body), sanitizeFilename(opts.filename, 'txt'), 'text/plain;charset=utf-8');
        } else {
          const sections = doc.pages
            .map(
              (p, i) =>
                `<section style="margin-bottom:2rem"><h2>Page ${i + 1}</h2><pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(textMap.get(p.id) ?? '')}</pre></section>`
            )
            .join('\n');
          const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(opts.filename)}</title><style>body{font-family:"DM Sans","Noto Sans Bengali",sans-serif;max-width:780px;margin:2rem auto;padding:0 1rem;color:#111318;line-height:1.6}</style></head><body>${sections}</body></html>`;
          downloadBlob(encoder.encode(html), sanitizeFilename(opts.filename, 'html'), 'text/html;charset=utf-8');
        }
        setExportOpen(false);
        showToast(opts.format === 'txt' ? 'Text exported' : 'HTML exported');
      } catch {
        showToast('Text export failed');
      } finally {
        setExportBusy(false);
      }
    },
    [doc.pages, sources, showToast]
  );

  const handleToolsAction = useCallback(
    (action: ToolActionId) => {
      switch (action) {
        case 'merge':
          promptFilePicker('application/pdf,.pdf', true, (files) => openFiles(files, 'merge'));
          break;
        case 'imagesToPdf':
          promptFilePicker('image/png,image/jpeg,image/webp', true, (files) => openFiles(files, 'images'));
          break;
        case 'split':
        case 'compress':
        case 'pdfToImages':
        case 'pdfToText':
        case 'pdfToHtml':
        case 'repair':
        case 'export':
          setExportOpen(true);
          break;
        case 'crop':
          setCropOpen(true);
          break;
        case 'rotateAll':
          commit((prev) => ({
            ...prev,
            pages: prev.pages.map((p) => ({ ...p, rotation: (p.rotation + 90) % 360 })),
          }));
          showToast('All pages rotated 90°');
          break;
        case 'watermark':
          setWatermarkOpen(true);
          break;
        case 'pageNumbers':
          setPageNumbersOpen(true);
          break;
        case 'sign':
          setSignatureOpen(true);
          break;
        case 'redact':
          setViewMode('edit');
          setActiveTool('redact');
          break;
        case 'textToPdf':
          setTextToPdfOpen(true);
          break;
        case 'compare':
          setCompareOpen(true);
          break;
        case 'nup':
          setNupOpen(true);
          break;
        case 'extract': {
          const idx = doc.pages.findIndex((p) => p.id === activePage?.id);
          if (idx >= 0) handleExtractPages([idx]);
          break;
        }
        case 'addBlank':
          handleAddBlankPage();
          break;
        case 'forms':
          extractPdfFormFields(sources)
            .then((fields) => {
              setFormFields(fields);
              setFormsOpen(true);
            })
            .catch(() => {
              setFormFields([]);
              setFormsOpen(true);
            });
          break;
        case 'metadata':
          setMetadataOpen(true);
          break;
      }
    },
    [promptFilePicker, openFiles, commit, showToast, doc.pages, activePage?.id, handleExtractPages, handleAddBlankPage, sources]
  );

  const handleOpenNupAsNew = useCallback(
    async (opts: NupOptions) => {
      setExportBusy(true);
      try {
        const bytes = await buildNupPdfBytes(doc, sources, opts);
        const sourceKey = createId('nup');
        const newPages = await inspectPdfSource(bytes, sourceKey);
        await flushCurrentProject();
        clearPdfRendererCache();
        const nextSources = new Map([[sourceKey, bytes]]);
        const nextName = `${filename}-${opts.pagesPerSheet}up-${opts.paperSize}`;
        const nextSnap: DocumentSnapshot = {
          pages: newPages,
          annotations: [],
          watermark: DEFAULT_WATERMARK,
          pageNumbers: DEFAULT_PAGE_NUMBERS,
          metadata: { ...DEFAULT_METADATA, title: nextName },
        };
        const newProjId = createId('proj');
        const vpW = window.innerWidth >= 900 ? window.innerWidth - 260 : window.innerWidth - 32;
        const firstW = newPages[0] ? getDisplayedPageSize(newPages[0]).width : A4_PT.width;
        const nextZoom = clamp(+(Math.min(vpW, 920) / firstW).toFixed(2), 0.4, 1.15);
        setSources(nextSources);
        setHistory({ past: [], present: nextSnap, future: [] });
        setFilename(nextName);
        setActivePageId(newPages[0]?.id ?? '');
        setActiveProjectId(newProjId);
        setSelectedAnnId(null);
        setSelectedAnnIds([]);
        setViewMode('edit');
        setActiveTool('select');
        setZoom(nextZoom);
        const updated = await saveProject(newProjId, nextName, newPages[0]?.id ?? '', nextSnap, nextSources);
        if (updated.length > 0) setProjects(updated);
        setNupOpen(false);
        showToast(t.nupCreated);
      } catch {
        showToast('Export failed');
      } finally {
        setExportBusy(false);
      }
    },
    [doc, sources, flushCurrentProject, filename, showToast, t.nupCreated]
  );

  const handleDownloadNup = useCallback(
    async (opts: NupOptions) => {
      setExportBusy(true);
      try {
        const bytes = await buildNupPdfBytes(doc, sources, opts);
        const outName = sanitizeFilename(`${filename}-${opts.pagesPerSheet}up-${opts.paperSize}`, 'pdf');
        downloadBlob(bytes, outName);
        setNupOpen(false);
        showToast(`PDF exported (${formatBytes(bytes.byteLength)})`);
      } catch {
        showToast('Export failed');
      } finally {
        setExportBusy(false);
      }
    },
    [doc, sources, filename, showToast]
  );

  const handleApplyFormFields = useCallback(
    async (updated: PdfFormField[]) => {
      setLoading(true);
      try {
        const nextSources = await applyPdfFormFields(sources, updated);
        clearPdfRendererCache();
        setSources(nextSources);
        setFormFields(updated);
        showToast(t.formsApplied);
      } catch {
        showToast('Could not apply form fields');
      } finally {
        setLoading(false);
      }
    },
    [sources, showToast, t.formsApplied]
  );

  const jumpToPage = useCallback(
    (pageId: string) => {
      setActivePageId(pageId);
      setSelectedAnnId(null);
      if (scrollMode === 'scroll') {
        const el = pageRefs.current.get(pageId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [scrollMode]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    if (!hasDocument) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (isEditingInput) return;
        e.preventDefault();
        if (e.shiftKey) setHistory((h) => redoHistory(h));
        else setHistory((h) => undoHistory(h));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (isEditingInput) return;
        e.preventDefault();
        setHistory((h) => redoHistory(h));
        return;
      }
      if (isEditingInput) return;

      if ((e.key === 'Delete' || e.key === 'Backspace') && (selectedAnnIds.length > 0 || selectedAnnId)) {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }
      if (e.key === 'Escape') {
        const anyModalOpen =
          signatureOpen ||
          watermarkOpen ||
          pageNumbersOpen ||
          metadataOpen ||
          exportOpen ||
          toolsOpen ||
          cropOpen ||
          textToPdfOpen ||
          compareOpen ||
          formsOpen ||
          nupOpen;
        if (anyModalOpen) {
          setSignatureOpen(false);
          setWatermarkOpen(false);
          setPageNumbersOpen(false);
          setMetadataOpen(false);
          setExportOpen(false);
          setToolsOpen(false);
          setCropOpen(false);
          setTextToPdfOpen(false);
          setCompareOpen(false);
          setFormsOpen(false);
          setNupOpen(false);
          return;
        }
        if (searchOpen) {
          setSearchOpen(false);
          return;
        }
        setSelectedAnnId(null);
        setSelectedAnnIds([]);
        setActiveTool('select');
        return;
      }
      if (
        (selectedAnnIds.length > 0 || selectedAnnotation) &&
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 0.02 : 0.005;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const ids =
          selectedAnnIds.length > 0 ? selectedAnnIds : selectedAnnotation ? [selectedAnnotation.id] : [];
        const idSet = new Set(ids);
        const updates = doc.annotations
          .filter((a) => idSet.has(a.id))
          .map((a) => ({
            id: a.id,
            patch: {
              x: clamp(a.x + dx, 0, Math.max(0, 1 - a.w)),
              y: clamp(a.y + dy, 0, Math.max(0, 1 - a.h)),
            },
          }));
        if (updates.length > 0) handleMoveAnnotations(updates, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hasDocument,
    doc.annotations,
    selectedAnnId,
    selectedAnnIds,
    selectedAnnotation,
    handleDeleteSelected,
    handleMoveAnnotations,
    signatureOpen,
    watermarkOpen,
    pageNumbersOpen,
    metadataOpen,
    exportOpen,
    toolsOpen,
    cropOpen,
    textToPdfOpen,
    compareOpen,
    formsOpen,
    nupOpen,
    searchOpen,
  ]);

  if (!hasDocument) {
    return (
      <>
        <DropScreen
          onOpenFiles={openFiles}
          onCreateBlank={createBlank}
          onLoadSample={loadSample}
          onOpenTextToPdf={() => setTextToPdfOpen(true)}
          onOpenNup={() =>
            promptFilePicker('application/pdf,.pdf,image/png,image/jpeg,image/webp', true, async (files) => {
              await openFiles(files, 'open');
              setNupOpen(true);
            })
          }
          projects={projects}
          onSelectProject={handleSwitchProject}
          onRenameProject={handleRenameProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onClearAllProjects={handleClearAllProjects}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          lang={lang}
          onToggleLang={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
          t={t}
          loading={loading}
          error={error}
        />
        <Suspense fallback={null}>
          <TextToPdfModal
            open={textToPdfOpen}
            onClose={() => setTextToPdfOpen(false)}
            onCreate={handleTextToPdf}
            hasExistingDoc={false}
          />
        </Suspense>
      </>
    );
  }

  const pagesToRender = scrollMode === 'scroll' ? doc.pages : activePage ? [activePage] : [];

  return (
    <div
      className="h-screen w-full overflow-hidden flex flex-col bg-[#F3F4F6] dark:bg-[#0B0E14] text-[#111318] dark:text-[#F1F5F9]"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          openFiles(e.dataTransfer.files, 'merge');
        }
      }}
    >
      <TopBar
        filename={filename}
        onFilenameChange={setFilename}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        scrollMode={scrollMode}
        onScrollModeChange={setScrollMode}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
        t={t}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={() => setHistory((h) => undoHistory(h))}
        onRedo={() => setHistory((h) => redoHistory(h))}
        zoom={zoom}
        onZoomChange={setZoom}
        onFitWidth={() => fitWidth()}
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={handleSwitchProject}
        onRenameProject={handleRenameProject}
        onDuplicateProject={handleDuplicateProject}
        onDeleteProject={handleDeleteProject}
        onClearAllProjects={handleClearAllProjects}
        onNewProject={handleNewProject}
        onOpenSearch={() => setSearchOpen((v) => !v)}
        onOpenTools={() => setToolsOpen(true)}
        onOpenExport={() => setExportOpen(true)}
      />

      {/* Quick Search Bar */}
      {searchOpen && viewMode === 'edit' && (
        <div className="h-10 px-3 bg-white dark:bg-[#111520] border-b border-[#E2E4E9] dark:border-[#1E2536] flex items-center gap-2 shrink-0 z-20">
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.findInPdf}
            aria-label={t.findInPdf}
            className="h-7 w-56 sm:w-72 px-2.5 rounded-md bg-[#F3F4F6] dark:bg-[#181E2E] text-xs text-[#111318] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
          />
          <span className="text-xs font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8]">
            {searchMatches.length > 0 ? `${activeMatchIdx + 1} / ${searchMatches.length}` : '0'}
          </span>
          <button
            type="button"
            disabled={searchMatches.length === 0}
            onClick={() => {
              const next = (activeMatchIdx - 1 + searchMatches.length) % searchMatches.length;
              setActiveMatchIdx(next);
              jumpToPage(searchMatches[next].pageId);
            }}
            aria-label="Previous match"
            className="h-6 w-6 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] disabled:opacity-30 cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={searchMatches.length === 0}
            onClick={() => {
              const next = (activeMatchIdx + 1) % searchMatches.length;
              setActiveMatchIdx(next);
              jumpToPage(searchMatches[next].pageId);
            }}
            aria-label="Next match"
            className="h-6 w-6 rounded flex items-center justify-center text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] disabled:opacity-30 cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery('');
              setSearchMatches([]);
            }}
            aria-label="Close search"
            className="ml-auto h-6 w-6 rounded flex items-center justify-center text-[#6B7280] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {viewMode === 'edit' && (
        <>
          <ContextBar
            activeTool={activeTool}
            selected={selectedAnnotation}
            selectedCount={selectedAnnIds.length > 0 ? selectedAnnIds.length : selectedAnnotation ? 1 : 0}
            style={style}
            onStyleChange={(patch) => setStyle((s) => ({ ...s, ...patch }))}
            onUpdateSelected={(patch) => {
              if (selectedAnnId) handleUpdateAnnotation(selectedAnnId, patch, true);
            }}
            onAlign={handleAlignSelected}
            onDistribute={handleDistributeSelected}
            onReorderLayer={(dir) => {
              if (!selectedAnnId) return;
              commit((prev) => ({
                ...prev,
                annotations: reorderAnnotationLayer(prev.annotations, selectedAnnId, dir),
              }));
            }}
            onDuplicateSelected={handleDuplicateSelected}
            onDeleteSelected={handleDeleteSelected}
            t={t}
          />

          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden relative">
            <ToolRail
              activeTool={activeTool}
              onSelectTool={(tool) => {
                setActiveTool(tool);
                if (tool !== 'select') {
                  setSelectedAnnId(null);
                  setSelectedAnnIds([]);
                }
              }}
              onInsertImage={handleInsertImageOnPage}
              onOpenSignature={() => setSignatureOpen(true)}
              t={t}
            />

            {sidebarOpen && (
              <>
                <div
                  className="fixed inset-0 bg-black/30 z-20 md:hidden"
                  onClick={() => setSidebarOpen(false)}
                  aria-hidden="true"
                />
                <div className="fixed top-14 bottom-14 left-0 z-30 md:static md:top-auto md:bottom-auto md:z-10 md:order-2 flex h-auto md:h-full">
                  <ThumbnailSidebar
                    pages={doc.pages}
                    sources={sources}
                    activePageId={activePage?.id ?? ''}
                    onSelectPage={(id) => {
                      jumpToPage(id);
                      if (window.innerWidth < 768) setSidebarOpen(false);
                    }}
                    onReorder={(from, to) =>
                      commit((prev) => ({ ...prev, pages: reorderPages(prev.pages, from, to) }))
                    }
                    onRotate={(id) =>
                      commit((prev) => ({ ...prev, pages: rotatePageBy(prev.pages, id, 90) }))
                    }
                    onDuplicate={(id) =>
                      commit((prev) => {
                        const res = duplicatePageItem(prev.pages, prev.annotations, id);
                        return { ...prev, pages: res.pages, annotations: res.annotations };
                      })
                    }
                    onDelete={(id) =>
                      commit((prev) => {
                        const res = deletePageItem(prev.pages, prev.annotations, id);
                        return { ...prev, pages: res.pages, annotations: res.annotations };
                      })
                    }
                    onAddBlank={handleAddBlankPage}
                  />
                </div>
              </>
            )}

            <div className="flex-1 min-w-0 min-h-0 relative order-1 md:order-3 flex">
              <main
                ref={canvasViewportRef}
                className="flex-1 min-w-0 min-h-0 overflow-auto bg-[#ECEEF2] dark:bg-[#0B0E14] flex flex-col items-center"
              >
                <div className="p-4 sm:p-6 md:p-10 pb-20 flex flex-col items-center gap-6 min-w-full">
                  {pagesToRender.map((pg) => {
                    const idx = doc.pages.findIndex((x) => x.id === pg.id);
                    return (
                      <div
                        key={pg.id}
                        ref={(el) => {
                          if (el) pageRefs.current.set(pg.id, el);
                          else pageRefs.current.delete(pg.id);
                        }}
                      >
                        <PageCanvas
                          page={pg}
                          pageIndex={idx >= 0 ? idx : 0}
                          totalPages={doc.pages.length}
                          sources={sources}
                          zoom={zoom}
                          activeTool={activeTool}
                          style={style}
                          annotations={annotationsByPage.get(pg.id) ?? []}
                          selectedId={selectedAnnId}
                          selectedIds={selectedAnnIds}
                          watermark={doc.watermark}
                          pageNumbers={doc.pageNumbers}
                          searchMatches={matchesByPage.get(pg.id) ?? []}
                          onSelectAnnotation={handleSelectAnnotation}
                          onAddAnnotation={handleAddAnnotation}
                          onUpdateAnnotation={handleUpdateAnnotation}
                          onMoveAnnotations={handleMoveAnnotations}
                          onToolDone={() => setActiveTool('select')}
                          onActivatePage={() => setActivePageId(pg.id)}
                        />
                      </div>
                    );
                  })}
                </div>
              </main>

              {doc.pages.length > 1 && (
                <div className="absolute right-4 bottom-4 z-10 flex items-center gap-1 px-2 py-1 bg-white/95 dark:bg-[#181E2E]/95 backdrop-blur-xs border border-[#E2E4E9] dark:border-[#2A3347] rounded-lg shadow-sm">
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={activePageIndex <= 0}
                    onClick={() => {
                      const prevPage = doc.pages[activePageIndex - 1];
                      if (prevPage) jumpToPage(prevPage.id);
                    }}
                    className="h-7 w-7 rounded flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#242C40] disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span
                    data-testid="page-indicator"
                    className="px-2 text-xs font-mono tabular-nums text-[#111318] dark:text-[#F1F5F9] select-none"
                  >
                    {activePageIndex + 1} / {doc.pages.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={activePageIndex >= doc.pages.length - 1}
                    onClick={() => {
                      const nextPage = doc.pages[activePageIndex + 1];
                      if (nextPage) jumpToPage(nextPage.id);
                    }}
                    className="h-7 w-7 rounded flex items-center justify-center text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#242C40] disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <Suspense fallback={null}>
        {viewMode === 'organize' && (
          <OrganizeGrid
            pages={doc.pages}
            sources={sources}
            activePageId={activePage?.id ?? ''}
            onEditPage={(id) => {
              setActivePageId(id);
              setViewMode('edit');
            }}
            onReorder={(from, to) =>
              commit((prev) => ({ ...prev, pages: reorderPages(prev.pages, from, to) }))
            }
            onRotate={(id, delta) =>
              commit((prev) => ({ ...prev, pages: rotatePageBy(prev.pages, id, delta) }))
            }
            onRotateAll={(delta) =>
              commit((prev) => ({
                ...prev,
                pages: prev.pages.map((p) => ({ ...p, rotation: (p.rotation + delta + 360) % 360 })),
              }))
            }
            onDuplicate={(id) =>
              commit((prev) => {
                const res = duplicatePageItem(prev.pages, prev.annotations, id);
                return { ...prev, pages: res.pages, annotations: res.annotations };
              })
            }
            onDelete={(id) =>
              commit((prev) => {
                const res = deletePageItem(prev.pages, prev.annotations, id);
                return { ...prev, pages: res.pages, annotations: res.annotations };
              })
            }
            onBulkRotate={(ids, delta) =>
              commit((prev) => {
                let next = prev.pages;
                ids.forEach((id) => {
                  next = rotatePageBy(next, id, delta);
                });
                return { ...prev, pages: next };
              })
            }
            onBulkDelete={(ids) =>
              commit((prev) => {
                const remaining = prev.pages.filter((p) => !ids.includes(p.id));
                if (remaining.length === 0) return prev;
                return {
                  ...prev,
                  pages: remaining,
                  annotations: prev.annotations.filter((a) => !ids.includes(a.pageId)),
                };
              })
            }
            onExtractSelected={handleExtractPages}
            onAddBlank={handleAddBlankPage}
            onMergePdf={() =>
              promptFilePicker('application/pdf,.pdf', true, (files) => openFiles(files, 'merge'))
            }
            onAddImagePage={() =>
              promptFilePicker('image/png,image/jpeg,image/webp', true, (files) => openFiles(files, 'images'))
            }
          />
        )}

        {viewMode === 'table' && (
          <TableView
            pages={doc.pages}
            sources={sources}
            annotations={doc.annotations}
            onOpenPage={(id) => {
              setActivePageId(id);
              setViewMode('edit');
            }}
            onRotate={(id) =>
              commit((prev) => ({ ...prev, pages: rotatePageBy(prev.pages, id, 90) }))
            }
            onDuplicate={(id) =>
              commit((prev) => {
                const res = duplicatePageItem(prev.pages, prev.annotations, id);
                return { ...prev, pages: res.pages, annotations: res.annotations };
              })
            }
            onDelete={(id) =>
              commit((prev) => {
                const res = deletePageItem(prev.pages, prev.annotations, id);
                return { ...prev, pages: res.pages, annotations: res.annotations };
              })
            }
            onExtract={(idx) => handleExtractPages([idx])}
          />
        )}

        {/* Modals */}
        {toolsOpen && (
          <ToolsHubModal
            open={toolsOpen}
            onClose={() => setToolsOpen(false)}
            onSelect={handleToolsAction}
          />
        )}
        {formsOpen && (
          <FormFieldsModal
            open={formsOpen}
            fields={formFields}
            onClose={() => setFormsOpen(false)}
            onApply={handleApplyFormFields}
            t={t}
          />
        )}
        {cropOpen && (
          <CropModal
            open={cropOpen}
            initial={activePage?.crop}
            onClose={() => setCropOpen(false)}
            onApply={(crop: CropInsets | undefined, applyAll: boolean) => {
              commit((prev) => ({
                ...prev,
                pages: prev.pages.map((p) =>
                  applyAll || p.id === activePage?.id ? { ...p, crop } : p
                ),
              }));
              showToast(crop ? 'Crop applied' : 'Crop cleared');
            }}
          />
        )}
        {textToPdfOpen && (
          <TextToPdfModal
            open={textToPdfOpen}
            onClose={() => setTextToPdfOpen(false)}
            onCreate={handleTextToPdf}
            hasExistingDoc={hasDocument}
          />
        )}
        {compareOpen && (
          <ComparePdfModal
            open={compareOpen}
            pages={doc.pages}
            sources={sources}
            onClose={() => setCompareOpen(false)}
          />
        )}
        {signatureOpen && (
          <SignatureModal
            open={signatureOpen}
            onClose={() => setSignatureOpen(false)}
            onPlace={handlePlaceSignature}
          />
        )}
        {watermarkOpen && (
          <WatermarkModal
            open={watermarkOpen}
            value={doc.watermark}
            onClose={() => setWatermarkOpen(false)}
            onApply={(cfg: WatermarkConfig) => {
              commit((prev) => ({ ...prev, watermark: cfg }));
              showToast(cfg.enabled ? 'Watermark applied' : 'Watermark removed');
            }}
          />
        )}
        {pageNumbersOpen && (
          <PageNumbersModal
            open={pageNumbersOpen}
            value={doc.pageNumbers}
            onClose={() => setPageNumbersOpen(false)}
            onApply={(cfg: PageNumberConfig) => {
              commit((prev) => ({ ...prev, pageNumbers: cfg }));
              showToast(cfg.enabled ? 'Page numbers applied' : 'Page numbers removed');
            }}
          />
        )}
        {metadataOpen && (
          <MetadataModal
            open={metadataOpen}
            value={doc.metadata}
            onClose={() => setMetadataOpen(false)}
            onApply={(metadata: DocumentMetadata) => {
              commit((prev) => ({ ...prev, metadata }));
              showToast('Metadata updated');
            }}
          />
        )}
        {nupOpen && (
          <NupModal
            open={nupOpen}
            totalPages={doc.pages.length}
            busy={exportBusy}
            onClose={() => setNupOpen(false)}
            onOpenAsNew={handleOpenNupAsNew}
            onDownload={handleDownloadNup}
            t={t}
          />
        )}
        {exportOpen && (
          <ExportModal
            open={exportOpen}
            filename={filename}
            totalPages={doc.pages.length}
            busy={exportBusy}
            onClose={() => setExportOpen(false)}
            onDownloadPdf={handleDownloadPdf}
            onSplitChunkZip={handleSplitChunkZip}
            onExportImagesZip={handleExportImagesZip}
            onExportText={handleExportText}
            onOpenNup={() => setNupOpen(true)}
          />
        )}
      </Suspense>

      {toast && (
        <div
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#111318] dark:bg-white text-white dark:text-[#111318] text-xs font-medium shadow-lg pointer-events-none"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
