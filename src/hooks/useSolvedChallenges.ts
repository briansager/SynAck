import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'synack_solved_challenges';

function loadSolved(): Set<string> {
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

export function useSolvedChallenges() {
  const [solvedIds, setSolvedIds] = useState<Set<string>>(() => loadSolved());

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(Array.from(solvedIds))
      );
    } catch {
      // ignore storage errors
    }
  }, [solvedIds]);

  const markSolved = useCallback((challengeId: string) => {
    setSolvedIds((prev) => {
      if (prev.has(challengeId)) return prev;
      const next = new Set(prev);
      next.add(challengeId);
      return next;
    });
  }, []);

  return {
    solvedIds,
    solvedCount: solvedIds.size,
    markSolved,
  };
}
