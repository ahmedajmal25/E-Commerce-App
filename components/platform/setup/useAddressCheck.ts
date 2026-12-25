"use client";

import { request } from "@/lib/platform/request";
import { useEffect, useState } from "react";

interface Answer {
  slug: string;
  available: boolean;
  problem: string;
}

/**
 * Asks whether an address is free once typing pauses. The answer keeps the
 * address it was for, so a late reply can't be shown beside a newer one.
 */
export function useAddressCheck(slug: string) {
  const [answer, setAnswer] = useState<Answer>();

  useEffect(() => {
    if (!slug) return;
    const timer = setTimeout(async () => {
      try {
        const reply = await request<Omit<Answer, "slug">>(
          `manage/shop/address?slug=${encodeURIComponent(slug)}`
        );
        setAnswer({ slug, ...reply });
      } catch {
        // The address is checked again when the shop is created.
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [slug]);

  return answer?.slug === slug ? answer : undefined;
}
