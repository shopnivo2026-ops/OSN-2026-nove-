import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchAdminCollection,
  saveAdminCollection,
  type AdminCollectionKey,
} from '../services/scoutService';

interface UseAdminCollectionOptions {
  /** Legacy localStorage key to clear once migrated to PostgreSQL */
  legacyStorageKey?: string;
  /** Optional debounce in milliseconds for high-frequency text drafts */
  debounceMs?: number;
}

export interface UseAdminCollectionResult<T> {
  value: T;
  setValue: (updater: T | ((prev: T) => T)) => void;
  loading: boolean;
  saving: boolean;
  error: string | null;
  clearError: () => void;
  reload: () => Promise<void>;
  saveNow: (nextValue: T) => Promise<void>;
}

/**
 * Synchronizes an Admin module's state directly with PostgreSQL (`admin_collections`)
 * so every addition, edit, or deletion is immediately persisted on the server.
 */
export function useAdminCollection<T>(
  key: AdminCollectionKey,
  emptyFallback: T,
  options: UseAdminCollectionOptions = {}
): UseAdminCollectionResult<T> {
  const { legacyStorageKey, debounceMs = 0 } = options;
  const [value, setValueState] = useState<T>(emptyFallback);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fallbackRef = useRef<T>(emptyFallback);
  const valueRef = useRef<T>(emptyFallback);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const clearLegacyKey = useCallback(() => {
    if (!legacyStorageKey) return;
    try {
      localStorage.removeItem(legacyStorageKey);
    } catch {
      // Ignore storage access errors
    }
  }, [legacyStorageKey]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    clearLegacyKey();
    try {
      const result = await fetchAdminCollection<T>(key);
      if (!mountedRef.current) return;
      if (result.data !== null && result.data !== undefined) {
        valueRef.current = result.data;
        setValueState(result.data);
      } else {
        valueRef.current = fallbackRef.current;
        setValueState(fallbackRef.current);
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load saved data.');
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [key, clearLegacyKey]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const saveNow = useCallback(
    async (nextValue: T) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (mountedRef.current) {
        setSaving(true);
        setError(null);
      }
      try {
        await saveAdminCollection(key, nextValue);
      } catch (err) {
        if (mountedRef.current) {
          setError(err instanceof Error ? err.message : 'Unable to save changes to database.');
        }
      } finally {
        if (mountedRef.current) {
          setSaving(false);
        }
      }
    },
    [key]
  );

  const setValue = useCallback(
    (updater: T | ((prev: T) => T)) => {
      const next =
        typeof updater === 'function'
          ? (updater as (prev: T) => T)(valueRef.current)
          : updater;
      valueRef.current = next;
      setValueState(next);

      if (debounceMs > 0) {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => {
          void saveNow(next);
        }, debounceMs);
      } else {
        void saveNow(next);
      }
    },
    [debounceMs, saveNow]
  );

  const clearError = useCallback(() => setError(null), []);

  return { value, setValue, loading, saving, error, clearError, reload, saveNow };
}
