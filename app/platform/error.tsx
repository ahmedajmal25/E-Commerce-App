"use client";

import Button from "@/components/platform/ui/Button";

export default function PlatformError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="display text-6xl">This page didn&apos;t load.</h1>
      <p className="mt-4">
        Something went wrong on our side. Nothing you saved is lost. Wait a moment, then try again.
      </p>
      <Button className="mt-8" onClick={reset}>Try again</Button>
    </main>
  );
}
