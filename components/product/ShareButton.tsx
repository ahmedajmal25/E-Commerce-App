"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";

const ShareButton = ({ name }: { name: string }) => {
  const [message, setMessage] = useState("");

  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    setMessage("");
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url });
      } else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied");
      }
    } catch (error) {
      // Closing the share menu isn't a problem worth mentioning.
      if ((error as Error).name !== "AbortError") setMessage(`Copy this link: ${url}`);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <button onClick={share} className="flex h-11 items-center gap-1.5 text-sm text-ink-soft hover:underline">
        <Share2 className="size-4" aria-hidden />
        Share
      </button>
      <span role="status" className="break-all">{message}</span>
    </div>
  );
};

export default ShareButton;
