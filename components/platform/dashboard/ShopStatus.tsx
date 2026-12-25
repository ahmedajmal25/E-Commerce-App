"use client";

import { copyPreviewLink, openPreview, publishShop } from "@/lib/platform/shop";
import Link from "next/link";
import { useRef, useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { ConfirmDialog } from "../ui/Dialog";
import { useToaster } from "../ui/Toaster";

/** Whether the shop is open to visitors, with the ways to look at it and change that. */
const ShopStatus = ({ hasProducts, onChange }: { hasProducts: boolean; onChange: () => void }) => {
  const { shop, setShop } = useShop();
  const { say, sayError } = useToaster();
  const [closing, setClosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const address = shop.url.replace(/^https?:\/\//, "");

  const publish = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      setShop(await publishShop(true));
      say("Your shop is published");
      onChange();
    } catch (error) {
      sayError(error);
    }
    running.current = false;
    setBusy(false);
  };

  const copyPreview = async () => {
    try {
      await copyPreviewLink();
      say("Preview link copied. It works for one day.");
    } catch (error) {
      sayError(error);
    }
  };

  return (
    <section className="panel flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-lg font-bold">
          {shop.is_published ? "Your shop is published" : "Your shop isn't published yet"}
        </h2>
        <p className="text-(--muted-ink) [overflow-wrap:anywhere]">
          {shop.is_published ? address : `Visitors to ${address} are told it's opening soon.`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {shop.is_published ? (
          <>
            <a href={shop.url} target="_blank" rel="noreferrer" className="btn btn-secondary">View shop</a>
            <Button variant="quiet" onClick={() => setClosing(true)}>Unpublish</Button>
          </>
        ) : (
          <>
            {hasProducts ? (
              <Button busy={busy} onClick={publish}>Publish</Button>
            ) : (
              <Link href="/start" className="btn btn-primary">Continue setup</Link>
            )}
            <Button variant="secondary" onClick={() => openPreview().catch(sayError)}>Preview</Button>
            <Button variant="quiet" onClick={copyPreview}>Copy preview link</Button>
          </>
        )}
      </div>
      <ConfirmDialog
        open={closing}
        onClose={() => setClosing(false)}
        title="Unpublish your shop?"
        description="Visitors will be told that it's opening soon, and nobody can order. Your products and orders stay as they are, and you can publish again at any time."
        confirmLabel="Unpublish"
        cancelLabel="Keep it published"
        onConfirm={async () => {
          setShop(await publishShop(false));
          say("Your shop is unpublished");
          onChange();
        }}
      />
    </section>
  );
};

export default ShopStatus;
