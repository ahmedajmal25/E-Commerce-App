"use client";

import Message from "@/components/store/Message";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Message title="Something went wrong.">
      <button className="default-btn" onClick={reset}>Try again</button>
    </Message>
  );
}
