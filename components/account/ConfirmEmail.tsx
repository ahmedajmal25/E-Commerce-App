"use client";

import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import FormError from "@/components/form/FormError";
import Message from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import { useConfirmEmail } from "@/lib/useEmailConfirmation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect } from "react";

/** A button, because some mail programs open every link to check it. */
const ConfirmEmail = () => {
  const t = useTranslations("business.confirmEmail");
  const shop = useTranslations("shop.common");
  const { reload } = useStore();
  const { incomplete, email, busy, error, confirm } = useConfirmEmail();
  useEffect(() => {
    if (email) void reload();
  }, [email, reload]);

  if (email) {
    return (
      <Message title={t("done")}>
        <p className="wrap-anywhere">{email}</p>
        <Link href="/products" className={buttonStyles()}>{shop("seeAllProducts")}</Link>
      </Message>
    );
  }
  return (
    <Message title={t("pageTitle")}>
      <p className="text-lg">{t("pageText")}</p>
      <FormError>{error || (incomplete && t("incomplete"))}</FormError>
      <Button type="button" disabled={busy || incomplete} onClick={confirm}>{busy ? shop("oneMoment") : t("confirm")}</Button>
    </Message>
  );
};

export default ConfirmEmail;
