"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiClientError } from "@/lib/api/client";

/** GET a JSON route, re-fetching every `intervalMs` while the tab is visible. */
export function usePoll<T>(path: string, intervalMs = 8000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const paused = useRef(false);

  const load = useCallback(async () => {
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Алдаа гарлаа.");
    }
  }, [path]);

  useEffect(() => {
    void load();
    const t = setInterval(() => {
      if (!paused.current && document.visibilityState === "visible") void load();
    }, intervalMs);
    return () => clearInterval(t);
  }, [load, intervalMs]);

  return { data, error, setData, reload: load, paused };
}
