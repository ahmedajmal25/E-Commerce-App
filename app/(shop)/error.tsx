"use client";

import Button from "@/components/form/Button";
import Message from "@/components/store/Message";
import { useRouter } from "next/navigation";
import { startTransition } from "react";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const router = useRouter();
  const retry = () =>
    startTransition(() => {
      router.refresh(); // Asks the server again; reset alone would show the same error.
      reset();
    });
  return (
    <Message title="We couldn't load this page">
      <p className="max-w-prose text-lg">The shop didn&apos;t answer. This is usually over in a moment.</p>
      <Button onClick={retry}>Try again</Button>
    </Message>
  );
}
