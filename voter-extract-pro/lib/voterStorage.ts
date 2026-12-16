import { VoterWithSource } from "@/app/page";

const DB_NAME = "VoterExtractProDB";
const DB_VERSION = 2;
const STORE_NAME = "voterState";
const STATE_KEY = "saved_session_v2";

export interface AreaWorkspace {
  id: string;
  name: string;
  voters: VoterWithSource[];
  loadedFiles: string[];
  rawText: string;
}

export interface SavedVoterSession {
  areas: AreaWorkspace[];
  activeAreaId: string;
  updatedAt: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB not supported"));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * ব্রাউজারের IndexedDB-তে সব এলাকার ভোটার ও ফাইলের তথ্য সেভ করা
 */
export async function saveVoterSession(session: SavedVoterSession): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(session, STATE_KEY);

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch (err) {
    console.error("Failed to save session to IndexedDB:", err);
  }
}

/**
 * পেজ লোড বা রিফ্রেশ হলে সেভ করা সব এলাকার তথ্য ফিরিয়ে আনা
 */
export async function loadVoterSession(): Promise<SavedVoterSession | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);

      req.onsuccess = () => {
        db.close();
        resolve((req.result as SavedVoterSession) || null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch (err) {
    console.error("Failed to load session from IndexedDB:", err);
    return null;
  }
}

/**
 * স্টোরেজ পরিষ্কার করা
 */
export async function clearVoterSession(): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(STATE_KEY);

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch (err) {
    console.error("Failed to clear session from IndexedDB:", err);
  }
}
