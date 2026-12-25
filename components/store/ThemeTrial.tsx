"use client";

import type { Theme } from "@/lib/types";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

/** Keeps ?theme= in the address while an owner looks around with a theme they're trying. */
const ThemeTrial = ({ theme }: { theme: Theme }) => {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();

  // Links take it along, so the next page doesn't start out in the old theme.
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest("a");
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const url = new URL(link.href);
      const isHere = url.pathname === location.pathname && url.hash;
      if (url.origin !== location.origin || link.target || isHere) return;
      event.preventDefault(); // Next's own link handler then leaves it to us.
      url.searchParams.set("theme", theme);
      router.push(url.pathname + url.search + url.hash);
    };
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [router, theme]);

  // Searches, filters and redirects lose it, so put it back.
  useEffect(() => {
    if (params.has("theme")) return;
    const next = new URLSearchParams(params);
    next.set("theme", theme);
    router.replace(`${path}?${next}`, { scroll: false });
  }, [router, path, params, theme]);

  return null;
};

export default ThemeTrial;
