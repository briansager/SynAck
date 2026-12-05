import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'synack_completed_protocols';

function loadCompleted(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((item): item is string => typeof item === 'string'));
    }
  } catch {
    // ignore storage errors
  }
  return new Set();
}

export function useCompletedProtocols() {
  const [completedIds, setCompletedIds] = useState<Set<string>>(() =>
    loadCompleted()
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(Array.from(completedIds))
      );
    } catch {
      // ignore storage errors
    }
  }, [completedIds]);

  const markCompleted = useCallback((protocolId: string) => {
    setCompletedIds((prev) => {
      if (prev.has(protocolId)) return prev;
      const next = new Set(prev);
      next.add(protocolId);
      return next;
    });
  }, []);

  const resetCompleted = useCallback(() => {
    setCompletedIds(new Set());
  }, []);

  return {
    completedIds,
    completedCount: completedIds.size,
    markCompleted,
    resetCompleted,
  };
}
