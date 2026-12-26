import type { DocumentSnapshot } from '../types/pdf';

const DB_NAME = 'folio_pdf_editor_v1';
const STORE_NAME = 'drafts';
const LEGACY_ACTIVE_KEY = 'active_draft';
const ACTIVE_ID_KEY = 'active_project_id';
const PROJECTS_META_KEY = 'projects_meta';
const PROJECT_PREFIX = 'project:';

export interface ProjectSummary {
  id: string;
  filename: string;
  pageCount: number;
  editCount: number;
  savedAt: number;
}

export interface StoredDraft {
  id?: string;
  filename: string;
  activePageId: string;
  snapshot: DocumentSnapshot;
  sources: Array<[string, Uint8Array]>;
  savedAt: number;
}

export function projectKey(id: string): string {
  return `${PROJECT_PREFIX}${id}`;
}

/** Pure helper: insert or update a project summary and sort most-recent first. */
export function upsertProjectSummary(
  list: ProjectSummary[],
  item: ProjectSummary
): ProjectSummary[] {
  const next = list.filter((p) => p.id !== item.id);
  next.push(item);
  return next.sort((a, b) => b.savedAt - a.savedAt);
}

/** Pure helper: remove a project summary by id. */
export function removeProjectSummary(
  list: ProjectSummary[],
  id: string
): ProjectSummary[] {
  return list.filter((p) => p.id !== id);
}

/** Pure helper: compact relative timestamp for dropdown rows. */
export function formatSavedAt(timestamp: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbGet<T>(store: IDBObjectStore, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

/** Migrates legacy single active_draft record into the multi-project store once. */
async function ensureMigrated(db: IDBDatabase): Promise<void> {
  const readTx = db.transaction(STORE_NAME, 'readonly');
  const readStore = readTx.objectStore(STORE_NAME);
  const existingMeta = await idbGet<ProjectSummary[]>(readStore, PROJECTS_META_KEY);
  if (existingMeta) return;

  const legacy = await idbGet<StoredDraft>(readStore, LEGACY_ACTIVE_KEY);
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  if (legacy && legacy.snapshot?.pages?.length) {
    const id = 'proj_migrated';
    const summary: ProjectSummary = {
      id,
      filename: legacy.filename || 'document',
      pageCount: legacy.snapshot.pages.length,
      editCount: legacy.snapshot.annotations?.length ?? 0,
      savedAt: legacy.savedAt || Date.now(),
    };
    store.put({ ...legacy, id }, projectKey(id));
    store.put([summary], PROJECTS_META_KEY);
    store.put(id, ACTIVE_ID_KEY);
    store.delete(LEGACY_ACTIVE_KEY);
  } else {
    store.put([], PROJECTS_META_KEY);
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listProjects(): Promise<ProjectSummary[]> {
  try {
    const db = await openDb();
    await ensureMigrated(db);
    const tx = db.transaction(STORE_NAME, 'readonly');
    const list = (await idbGet<ProjectSummary[]>(tx.objectStore(STORE_NAME), PROJECTS_META_KEY)) ?? [];
    db.close();
    return [...list].sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

export async function getActiveProjectId(): Promise<string | null> {
  try {
    const db = await openDb();
    await ensureMigrated(db);
    const tx = db.transaction(STORE_NAME, 'readonly');
    const id = await idbGet<string | null>(tx.objectStore(STORE_NAME), ACTIVE_ID_KEY);
    db.close();
    return id || null;
  } catch {
    return null;
  }
}

export async function setActiveProjectId(id: string | null): Promise<void> {
  try {
    const db = await openDb();
    await ensureMigrated(db);
    const tx = db.transaction(STORE_NAME, 'readwrite');
    if (id) {
      tx.objectStore(STORE_NAME).put(id, ACTIVE_ID_KEY);
    } else {
      tx.objectStore(STORE_NAME).delete(ACTIVE_ID_KEY);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore storage errors
  }
}

export async function saveProject(
  id: string,
  filename: string,
  activePageId: string,
  snapshot: DocumentSnapshot,
  sources: Map<string, Uint8Array>,
  markActive = true
): Promise<ProjectSummary[]> {
  try {
    const db = await openDb();
    await ensureMigrated(db);
    const savedAt = Date.now();
    const summary: ProjectSummary = {
      id,
      filename: filename.trim() || 'untitled',
      pageCount: snapshot.pages.length,
      editCount: snapshot.annotations.length,
      savedAt,
    };
    const payload: StoredDraft = {
      id,
      filename: summary.filename,
      activePageId,
      snapshot,
      sources: Array.from(sources.entries()).map(([k, v]) => [k, new Uint8Array(v)]),
      savedAt,
    };

    const readTx = db.transaction(STORE_NAME, 'readonly');
    const prevMeta =
      (await idbGet<ProjectSummary[]>(readTx.objectStore(STORE_NAME), PROJECTS_META_KEY)) ?? [];
    const nextMeta = upsertProjectSummary(prevMeta, summary);

    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(payload, projectKey(id));
    store.put(nextMeta, PROJECTS_META_KEY);
    if (markActive) {
      store.put(id, ACTIVE_ID_KEY);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return nextMeta;
  } catch {
    return [];
  }
}

export async function loadProject(id: string): Promise<StoredDraft | null> {
  try {
    const db = await openDb();
    await ensureMigrated(db);
    const tx = db.transaction(STORE_NAME, 'readonly');
    const result = await idbGet<StoredDraft>(tx.objectStore(STORE_NAME), projectKey(id));
    db.close();
    if (!result || !result.snapshot?.pages?.length) return null;
    return { ...result, id };
  } catch {
    return null;
  }
}

export async function deleteProject(id: string): Promise<ProjectSummary[]> {
  try {
    const db = await openDb();
    await ensureMigrated(db);
    const readTx = db.transaction(STORE_NAME, 'readonly');
    const readStore = readTx.objectStore(STORE_NAME);
    const prevMeta = (await idbGet<ProjectSummary[]>(readStore, PROJECTS_META_KEY)) ?? [];
    const currentActive = await idbGet<string | null>(readStore, ACTIVE_ID_KEY);
    const nextMeta = removeProjectSummary(prevMeta, id);

    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(projectKey(id));
    store.put(nextMeta, PROJECTS_META_KEY);
    if (currentActive === id) {
      store.delete(ACTIVE_ID_KEY);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return nextMeta;
  } catch {
    return [];
  }
}

/** Pure helper: rename a project summary without altering sort order. */
export function renameProjectSummary(
  list: ProjectSummary[],
  id: string,
  newName: string
): ProjectSummary[] {
  const clean = newName.trim() || 'untitled';
  return list.map((p) => (p.id === id ? { ...p, filename: clean } : p));
}

export async function renameProject(id: string, newName: string): Promise<ProjectSummary[]> {
  try {
    const clean = newName.trim() || 'untitled';
    const db = await openDb();
    await ensureMigrated(db);
    const readTx = db.transaction(STORE_NAME, 'readonly');
    const readStore = readTx.objectStore(STORE_NAME);
    const prevMeta = (await idbGet<ProjectSummary[]>(readStore, PROJECTS_META_KEY)) ?? [];
    const existing = await idbGet<StoredDraft>(readStore, projectKey(id));
    const nextMeta = renameProjectSummary(prevMeta, id, clean);

    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(nextMeta, PROJECTS_META_KEY);
    if (existing) {
      store.put({ ...existing, filename: clean }, projectKey(id));
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return nextMeta;
  } catch {
    return [];
  }
}

export async function duplicateProject(id: string, newId: string): Promise<ProjectSummary[]> {
  try {
    const db = await openDb();
    await ensureMigrated(db);
    const readTx = db.transaction(STORE_NAME, 'readonly');
    const readStore = readTx.objectStore(STORE_NAME);
    const prevMeta = (await idbGet<ProjectSummary[]>(readStore, PROJECTS_META_KEY)) ?? [];
    const existing = await idbGet<StoredDraft>(readStore, projectKey(id));
    if (!existing) {
      db.close();
      return prevMeta;
    }
    const savedAt = Date.now();
    const copyName = `${existing.filename || 'untitled'} copy`;
    const copyDraft: StoredDraft = {
      ...existing,
      id: newId,
      filename: copyName,
      savedAt,
      sources: existing.sources.map(([k, v]) => [k, new Uint8Array(v)]),
    };
    const copySummary: ProjectSummary = {
      id: newId,
      filename: copyName,
      pageCount: existing.snapshot.pages.length,
      editCount: existing.snapshot.annotations.length,
      savedAt,
    };
    const nextMeta = upsertProjectSummary(prevMeta, copySummary);

    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(copyDraft, projectKey(newId));
    store.put(nextMeta, PROJECTS_META_KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return nextMeta;
  } catch {
    return [];
  }
}

export async function clearAllProjects(): Promise<void> {
  try {
    const db = await openDb();
    await ensureMigrated(db);
    const readTx = db.transaction(STORE_NAME, 'readonly');
    const prevMeta =
      (await idbGet<ProjectSummary[]>(readTx.objectStore(STORE_NAME), PROJECTS_META_KEY)) ?? [];
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const p of prevMeta) {
      store.delete(projectKey(p.id));
    }
    store.put([], PROJECTS_META_KEY);
    store.delete(ACTIVE_ID_KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore storage errors
  }
}
