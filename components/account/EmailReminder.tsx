"use client";

import FormError from "@/components/form/FormError";
import { useStore } from "@/components/store/StoreProvider";
import { useEmailReminder } from "@/lib/useEmailConfirmation";
import type { User } from "@/lib/types";
import { useTranslations } from "next-intl";

const EmailReminder = () => {
  const { user } = useStore();
  return user && !user.email_confirmed ? <Reminder key={user.id} user={user} /> : null;
};

const Reminder = ({ user }: { user: User }) => {
  const t = useTranslations("business.confirmEmail");
  const { confirmed, sent, demoLink, busy, error, send } = useEmailReminder(user);
  if (confirmed) return <p role="status" className="mb-8 rounded-shop bg-wash p-4 font-semibold">{t("done")}</p>;
  return (
    <div className="mb-8 space-y-1 rounded-shop bg-wash p-4">
      <p className="font-semibold">{t("title")}</p>
      <p className="wrap-anywhere">{t("shopperText", { email: user.email })}</p>
      <p role="status">{sent && !demoLink && t("sent")}</p>
      {demoLink && <p>{t("demo")} <a href={demoLink} target="_blank" rel="noreferrer" className="link">{t("open")}</a></p>}
      {!sent && <button type="button" className="link py-2" disabled={busy} onClick={send}>{t("send")}</button>}
      <FormError>{error}</FormError>
    </div>
  );
};

export default EmailReminder;
