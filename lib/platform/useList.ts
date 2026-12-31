"use client";

import { ApiError, errorMessage } from "@/lib/client";
import type { ListDraft } from "@/lib/manage-types";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { request } from "./request";

const MAX_BYTES = 5 * 1024 * 1024; // MAX_BYTES in the API.

export interface ListChanges {
  mapping?: Record<string, number | null>;
  default_stock?: number;
}

/** The product list being looked at. The API keeps it in the visitor's session. */
export function useList() {
  const t = useTranslations("platform.list");
  /** undefined while we ask whether there is one already. */
  const [draft, setDraft] = useState<ListDraft | null>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    // First in the queue, so that its answer can't replace a list chosen meanwhile.
    queue.current = request<ListDraft>("list")
      .then(setDraft)
      .catch((error) => {
        setDraft(null);
        if (!(error instanceof ApiError && error.status === 404)) setError(errorMessage(error));
      });
  }, []);

  // One after the other, so that quick answers can't overtake each other.
  const run = (action: () => Promise<ListDraft | null>) => {
    setBusy(true); // At once: the first answer can still be on its way.
    queue.current = queue.current.then(async () => {
      setBusy(true);
      setError("");
      try {
        setDraft(await action());
      } catch (error) {
        setError(errorMessage(error));
      }
      setBusy(false);
    });
    return queue.current;
  };

  const send = (file: File) => {
    if (file.size > MAX_BYTES) throw new ApiError(t("tooLarge"), 0);
    const body = new FormData();
    body.set("file", file);
    return request<ListDraft>("list", "POST", body);
  };

  return {
    draft,
    error,
    busy,
    upload: (file: File) => run(async () => send(file)),
    useSample: () =>
      run(async () => {
        const response = await fetch("/api/manage/import/sample").catch(() => null);
        if (!response?.ok) throw new ApiError(t("noSample"), 0);
        return send(new File([await response.blob()], "sample-products.csv"));
      }),
    change: (changes: ListChanges) => run(() => request<ListDraft>("list", "PATCH", changes)),
    forget: () =>
      run(async () => {
        await request("list", "DELETE");
        return null;
      }),
    /** After saving, when the API has already thrown it away. */
    clear: () => setDraft(null),
  };
}

export type List = ReturnType<typeof useList>;
