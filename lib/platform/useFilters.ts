"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/** List filters kept in the address, so Back and reload return to the same list. */
export function useFilters() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  /** Changing any filter goes back to page 1, unless the page is what changed. */
  const setFilters = useCallback(
    (changes: Record<string, string>) => {
      const next = new URLSearchParams(params);
      if (!("page" in changes)) next.delete("page");
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: "page" in changes });
    },
    [params, pathname, router]
  );

  return {
    query: params.get("query") ?? "",
    status: params.get("status") ?? "",
    category: params.get("category") ?? "",
    page: Math.max(1, Math.floor(Number(params.get("page"))) || 1),
    search: params.toString(),
    setFilters,
  };
}
