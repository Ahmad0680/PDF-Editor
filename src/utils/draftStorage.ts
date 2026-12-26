import type { DocumentSnapshot } from '../types/pdf';

const DB_NAME = 'folio_pdf_editor_v1';
const STORE_NAME = 'drafts';
const ACTIVE_KEY = 'active_draft';

export interface StoredDraft {
  filename: string;
  activePageId: string;
  snapshot: DocumentSnapshot;
  sources: Array<[string, Uint8Array]>;
  savedAt: number;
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

export async function saveActiveDraft(
  filename: string,
  activePageId: string,
  snapshot: DocumentSnapshot,
  sources: Map<string, Uint8Array>
): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const payload: StoredDraft = {
      filename,
      activePageId,
      snapshot,
      sources: Array.from(sources.entries()).map(([k, v]) => [k, new Uint8Array(v)]),
      savedAt: Date.now(),
    };
    store.put(payload, ACTIVE_KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Gracefully skip persistence if storage quota is blocked/full
  }
}

export async function loadActiveDraft(): Promise<StoredDraft | null> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(ACTIVE_KEY);
    const result = await new Promise<StoredDraft | null>((resolve, reject) => {
      req.onsuccess = () => resolve((req.result as StoredDraft) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!result || !result.snapshot?.pages?.length) return null;
    return result;
  } catch {
    return null;
  }
}

export async function clearActiveDraft(): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(ACTIVE_KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}
