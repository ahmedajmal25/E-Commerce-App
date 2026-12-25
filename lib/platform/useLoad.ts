"use client";

import { useTranslations } from "next-intl";
import { ApiError, errorMessage } from "@/lib/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { request } from "./request";

/**
 * Loads `path` and reloads when it changes. The previous data stays while the
 * next loads, and a slow old answer never replaces a newer one.
 */
export function useLoad<T>(path: string) {
  const t = useTranslations("platform.common");
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const id = ++latest.current;
    setLoading(true);
    try {
      const next = await request<T>(path);
      if (id !== latest.current) return;
      setData(next);
      setError("");
    } catch (error) {
      const isMissing = error instanceof ApiError && error.status === 404;
      if (id === latest.current) {
        setError(isMissing ? t("gone") : errorMessage(error));
      }
    }
    if (id === latest.current) setLoading(false);
  }, [path, t]);

  useEffect(() => {
    const counter = latest;
    void reload();
    return () => {
      counter.current++; // Whatever is still on its way is no longer wanted.
    };
  }, [reload]);

  return { data, setData, error, loading, reload };
}
