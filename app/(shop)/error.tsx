"use client";

import Button from "@/components/form/Button";
import SwingTag from "@/components/store/SwingTag";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect } from "react";

const CHECK_EVERY = 5000;

export default function ErrorPage({ reset }: { reset: () => void }) {
  const router = useRouter();
  const retry = useCallback(
    () =>
      startTransition(() => {
        router.refresh(); // Asks the server again; reset alone would show the same error.
        reset();
      }),
    [router, reset]
  );

  // Open the page by itself once the API is back.
  useEffect(() => {
    let wasDown = false;
    const timer = setInterval(async () => {
      const isUp = await fetch("/api/shop", { cache: "no-store" }).then(({ ok }) => ok, () => false);
      if (isUp && wasDown) retry(); // If it was up all along, this would only fail again.
      wasDown = !isUp;
    }, CHECK_EVERY);
    return () => clearInterval(timer);
  }, [retry]);

  return (
    <SwingTag title="Back in a moment">
      <p role="alert" className="max-w-prose text-lg">
        We couldn&apos;t load this page. That&apos;s usually over quickly, and your cart is safe.
      </p>
      <Button onClick={retry}>Try again</Button>
    </SwingTag>
  );
}
