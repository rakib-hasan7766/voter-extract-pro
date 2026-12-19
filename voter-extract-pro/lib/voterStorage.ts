import { VoterWithSource } from "@/app/page";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabaseClient";

const DB_NAME = "VoterExtractProDB";
const DB_VERSION = 3;
const STORE_NAME = "voterState";
const STATE_KEY = "saved_session_v3";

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

export async function saveVoterSession(session: SavedVoterSession): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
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

export async function loadVoterSession(): Promise<SavedVoterSession | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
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

export async function clearVoterSession(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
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

export async function pushSingleAreaToCloud(area: AreaWorkspace): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const { url, anonKey } = getSupabaseConfig();

  try {
    const res = await fetch(`${url}/rest/v1/area_voter_lists?on_conflict=area_id`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify([
        {
          area_id: area.id,
          area_name: area.name,
          voters: area.voters,
          loaded_files: area.loadedFiles,
          raw_text: area.rawText,
          updated_at: new Date().toISOString(),
        },
      ]),
    });

    return res.ok;
  } catch (err) {
    console.error("Push single area failed:", err);
    return false;
  }
}

export async function deleteAreaFromCloud(areaId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const { url, anonKey } = getSupabaseConfig();

  try {
    const res = await fetch(
      `${url}/rest/v1/area_voter_lists?area_id=eq.${encodeURIComponent(areaId)}`,
      {
        method: "DELETE",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
      }
    );

    if (!res.ok) {
      console.error("Delete area from cloud failed:", await res.text());
    }
    return res.ok;
  } catch (err) {
    console.error("Delete area failed:", err);
    return false;
  }
}

export async function pullAllAreasFromCloud(): Promise<AreaWorkspace[] | null> {
  if (!isSupabaseConfigured()) return null;
  const { url, anonKey } = getSupabaseConfig();

  try {
    const res = await fetch(
      `${url}/rest/v1/area_voter_lists?select=area_id,area_name,voters,loaded_files,raw_text&order=area_id.asc`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        cache: "no-store",
      }
    );

    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows)) return null;

    return rows.map((r: any) => ({
      id: String(r.area_id),
      name: String(r.area_name || "এলাকা"),
      voters: Array.isArray(r.voters) ? r.voters : [],
      loadedFiles: Array.isArray(r.loaded_files) ? r.loaded_files : [],
      rawText: String(r.raw_text || ""),
    }));
  } catch (err) {
    console.error("Pull areas failed:", err);
    return null;
  }
}

export function subscribeToAreaChanges(
  onAreaChanged: (area: AreaWorkspace) => void
): () => void {
  if (!isSupabaseConfigured() || typeof window === "undefined") {
    return () => {};
  }

  const { url, anonKey } = getSupabaseConfig();
  const wsUrl =
    url.replace(/^https?:\/\//, (m) => (m === "https://" ? "wss://" : "ws://")) +
    `/realtime/v1/websocket?apikey=${encodeURIComponent(anonKey)}&vsn=1.0.0`;

  let ws: WebSocket | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let closedByUser = false;

  const connect = () => {
    if (closedByUser) return;
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      ws?.send(
        JSON.stringify({
          topic: "realtime:public:area_voter_lists",
          event: "phx_join",
          payload: {
            config: {
              postgres_changes: [
                {
                  event: "*",
                  schema: "public",
                  table: "area_voter_lists",
                },
              ],
            },
          },
          ref: "1",
        })
      );

      heartbeatTimer = setInterval(() => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              topic: "phoenix",
              event: "heartbeat",
              payload: {},
              ref: "hb",
            })
          );
        }
      }, 25000);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        const record = msg?.payload?.data?.record || msg?.payload?.record;
        if (record?.area_id) {
          onAreaChanged({
            id: String(record.area_id),
            name: String(record.area_name || "এলাকা"),
            voters: Array.isArray(record.voters) ? record.voters : [],
            loadedFiles: Array.isArray(record.loaded_files) ? record.loaded_files : [],
            rawText: String(record.raw_text || ""),
          });
        }
      } catch {}
    };

    ws.onclose = () => {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (!closedByUser) {
        setTimeout(connect, 3000);
      }
    };
  };

  connect();

  return () => {
    closedByUser = true;
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    ws?.close();
  };
}
