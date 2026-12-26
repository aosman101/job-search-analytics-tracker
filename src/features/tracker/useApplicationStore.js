import { useCallback, useEffect, useRef, useState } from "react";
import {
  STORAGE_KEY,
  connectTabs,
  createSaveQueue,
  decodeStoredApps,
  exportPayload,
  isQuotaError,
  migrateToIDB,
  readNewerSave,
  safeStorageCandidates,
  storageSize,
  storeCorruptPayload,
} from "../../storage";
import { autoGhost, findNewlyGhosted, normalizeApplications } from "../../utils/applicationLifecycle";
import { ensureIds } from "../../utils/ids";

const LARGE_BYTES = 4 * 1024 * 1024;
const SLOW_LOAD_MS = 5000;

const prepare = (apps) => normalizeApplications(ensureIds(apps));

/**
 * Owns the application list: loading it, saving it, and keeping it in step with
 * other tabs and with the date.
 *
 * `phase` is "loading", "failed" (saved data exists but can't be read) or
 * "ready". Nothing is written before "ready", so a slow or failed load can't
 * replace saved applications with an empty list.
 */
export function useApplicationStore({ initialApps, today, onError }) {
  const [apps, setApps] = useState([]);
  const [phase, setPhase] = useState("loading");
  const [slow, setSlow] = useState(false);
  const [health, setHealth] = useState({ level: "ok", backend: "IndexedDB", message: "Ready" });
  const [newlyGhosted, setNewlyGhosted] = useState([]);

  // Async work (Gmail, undo, other tabs) reads the list through this ref, so it
  // never acts on a copy captured before the latest edit.
  const appsRef = useRef(apps);
  const readyRef = useRef(false);
  const savedAtRef = useRef("");
  const tabsRef = useRef(null);
  const saveQueueRef = useRef(null);

  if (!saveQueueRef.current) {
    saveQueueRef.current = createSaveQueue({
      onComplete: (result, data) => {
        if (!result.ok) return;
        if (result.primary === "localStorage") {
          setHealth({ level: "warn", backend: "localStorage", message: "Running on localStorage fallback." });
          return;
        }
        tabsRef.current?.announce();
        setHealth(result.quotaExceeded || storageSize(data) > LARGE_BYTES
          ? { level: "warn", backend: "IndexedDB", message: "Storage usage is high. Export a backup." }
          : { level: "ok", backend: "IndexedDB", message: "Healthy" });
      },
      onError: (error) => {
        const full = error?.quotaExceeded || isQuotaError(error);
        setHealth({ level: "error", backend: "Unavailable", message: full ? "Storage quota exceeded. Export a backup now." : "Writes are failing. Export a backup now." });
        onError("Storage write failed — export your data as backup!");
      },
    });
  }

  const show = useCallback((next) => {
    appsRef.current = next;
    setApps(next);
  }, []);

  const save = useCallback((next) => {
    const payload = exportPayload(next);
    savedAtRef.current = payload.exportedAt;
    saveQueueRef.current(JSON.stringify(payload));
  }, []);

  const getApps = useCallback(() => appsRef.current, []);

  /** Replaces the list, or updates it with a function of the latest one, and saves it. */
  const commitApps = useCallback((change) => {
    if (!readyRef.current) return;
    const next = typeof change === "function" ? change(appsRef.current) : change;
    if (next === appsRef.current) return;
    show(next);
    save(next);
  }, [save, show]);

  const start = useCallback((list, { persist = false, savedAt = "" } = {}) => {
    show(list);
    savedAtRef.current = savedAt;
    readyRef.current = true;
    if (persist) save(list);
    setPhase("ready");
  }, [save, show]);

  useEffect(() => {
    let cancelled = false;
    const slowTimer = setTimeout(() => setSlow(true), SLOW_LOAD_MS);

    async function load() {
      await migrateToIDB();
      const candidates = await safeStorageCandidates(STORAGE_KEY);
      if (cancelled) return;

      const corrupt = [];
      let found = null;
      for (const candidate of candidates) {
        if (typeof candidate.value !== "string") continue;
        const decoded = decodeStoredApps(candidate.value);
        if (decoded?.apps) {
          found = { candidate, decoded };
          break;
        }
        corrupt.push(candidate);
      }
      // Kept before anything is written over it, so it can still be recovered.
      if (corrupt.length > 0) {
        await storeCorruptPayload(corrupt[0].value, {
          source: corrupt[0].source,
          key: corrupt[0].key,
          reason: found ? "load-fallback-used" : "no-valid-storage-candidate",
        });
        if (cancelled) return;
      }

      if (found) {
        const { candidate, decoded } = found;
        const fromIDB = candidate.source === "indexeddb";
        start(prepare(decoded.apps), { persist: decoded.recovered || !fromIDB, savedAt: decoded.savedAt });
        if (!fromIDB) setHealth({ level: "warn", backend: "localStorage", message: "Recovered from localStorage fallback." });
        else if (decoded.recovered) setHealth({ level: "warn", backend: "IndexedDB", message: "Recovered and repaired stored data." });
        else setHealth({ level: "ok", backend: "IndexedDB", message: "Healthy" });
        return;
      }
      if (candidates.some((candidate) => candidate.source === "indexeddb" && candidate.error)) {
        setPhase("failed");
        return;
      }
      if (initialApps.length > 0) {
        start(autoGhost(prepare(initialApps)), { persist: true });
        setHealth({ level: "ok", backend: "IndexedDB", message: "Starter dataset loaded." });
        return;
      }
      start([]);
      if (corrupt.length > 0) {
        setHealth({ level: "error", backend: corrupt[0].source === "indexeddb" ? "IndexedDB" : "localStorage", message: "Stored data is corrupt. Import a backup." });
        onError("Stored data is corrupted. Import a backup to continue.");
      }
    }

    load()
      .catch((error) => {
        console.error("JobTracker load error:", error);
        if (!cancelled) setPhase("failed");
      })
      .finally(() => clearTimeout(slowTimer));

    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, [initialApps, onError, start]);

  /** The deliberate way past a failed load, for browsers that block storage. */
  const startWithoutSaved = useCallback(() => {
    start(autoGhost(prepare(initialApps)));
    setHealth({ level: "warn", backend: "Unavailable", message: "Saved data couldn't be read." });
  }, [initialApps, start]);

  // Another tab saved: show its version instead of overwriting it later.
  useEffect(() => {
    const tabs = connectTabs(async () => {
      if (!readyRef.current) return;
      const newer = await readNewerSave(savedAtRef.current);
      // Checked again because this tab may have saved while that was loading.
      if (!newer || newer.savedAt <= savedAtRef.current) return;
      savedAtRef.current = newer.savedAt;
      show(prepare(newer.apps));
    });
    tabsRef.current = tabs;
    return () => {
      tabsRef.current = null;
      tabs.close();
    };
  }, [show]);

  // Runs once loaded and again whenever the date changes in an open tab.
  useEffect(() => {
    if (phase !== "ready") return;
    const current = appsRef.current;
    const next = autoGhost(current, today);
    const ghosted = findNewlyGhosted(current, next);
    if (ghosted.length === 0) return;
    commitApps(next);
    setNewlyGhosted((earlier) => [...earlier, ...ghosted]);
  }, [phase, today, commitApps]);

  return {
    apps,
    phase,
    slow,
    health,
    setHealth,
    newlyGhosted,
    clearNewlyGhosted: useCallback(() => setNewlyGhosted([]), []),
    getApps,
    commitApps,
    startWithoutSaved,
  };
}
