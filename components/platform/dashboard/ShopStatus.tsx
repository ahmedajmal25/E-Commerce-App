"use client";

import { useTranslations } from "next-intl";
import { ApiError } from "@/lib/client";
import { copyPreviewLink, openPreview, publishShop } from "@/lib/platform/shop";
import Link from "next/link";
import { useRef, useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { ConfirmDialog } from "../ui/Dialog";
import { useToaster } from "../ui/Toaster";

/** Whether the shop is open to visitors, with the ways to look at it and change that. */
const ShopStatus = ({ hasProducts, onChange }: { hasProducts: boolean; onChange: () => void }) => {
  const t = useTranslations("platform.status");
  const { shop, setShop, may } = useShop();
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
      say(t("publishedNow"));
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
      say(t("copied"));
    } catch (error) {
      // Status 0: the link was made, but the browser wouldn't copy it.
      sayError(error instanceof ApiError && error.status === 0 ? t("copyFailed") : error);
    }
  };

  return (
    <section className="panel flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-lg font-bold">
          {shop.is_published ? t("published") : t("unpublished")}
        </h2>
        <p className="text-(--muted-ink) [overflow-wrap:anywhere]">
          {shop.is_published ? address : t("soon", { address })}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {shop.is_published ? (
          <>
            <a href={shop.url} target="_blank" rel="noreferrer" className="btn btn-secondary">{t("view")}</a>
            {may("owner") && <Button variant="quiet" onClick={() => setClosing(true)}>{t("unpublish")}</Button>}
          </>
        ) : (
          <>
            {hasProducts ? (
              <Button busy={busy} onClick={publish}>{t("publish")}</Button>
            ) : (
              <Link href="/start" className="btn btn-primary">{t("continue")}</Link>
            )}
            <Button variant="secondary" onClick={() => openPreview().catch(sayError)}>{t("preview")}</Button>
            <Button variant="quiet" onClick={copyPreview}>{t("copyLink")}</Button>
          </>
        )}
      </div>
      <ConfirmDialog
        open={closing}
        onClose={() => setClosing(false)}
        title={t("unpublishTitle")}
        description={t("unpublishText")}
        confirmLabel={t("unpublish")}
        cancelLabel={t("keep")}
        onConfirm={async () => {
          setShop(await publishShop(false));
          say(t("unpublishedNow"));
          onChange();
        }}
      />
    </section>
  );
};

export default ShopStatus;
