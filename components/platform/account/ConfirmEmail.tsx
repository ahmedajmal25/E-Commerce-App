"use client";

import { useConfirmEmail } from "@/lib/useEmailConfirmation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import Button from "../ui/Button";
import Notice from "../ui/Notice";

/** A button, because some mail programs open every link to check it. */
const ConfirmEmail = () => {
  const t = useTranslations("business.confirmEmail");
  const { incomplete, email, busy, error, confirm } = useConfirmEmail();
  return (
    <div className="mt-6 flex flex-col items-start gap-6">
      {email ? (
        <>
          <Notice tone="success" className="w-full" title={t("done")}><span className="[overflow-wrap:anywhere]">{email}</span></Notice>
          <Link href="/dashboard" className="btn btn-primary min-h-12 text-lg">{t("continue")}</Link>
        </>
      ) : (
        <>
          <p className="text-lg">{t("pageText")}</p>
          {(incomplete || error) && <Notice tone="error" className="w-full">{error || t("incomplete")}</Notice>}
          <Button className="min-h-12 text-lg" busy={busy} disabled={incomplete} onClick={confirm}>{t("confirm")}</Button>
        </>
      )}
    </div>
  );
};

export default ConfirmEmail;
