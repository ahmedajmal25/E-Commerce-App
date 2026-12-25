"use client";

import { useEmailReminder } from "@/lib/useEmailConfirmation";
import type { User } from "@/lib/types";
import { useTranslations } from "next-intl";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import Notice from "../ui/Notice";

/** Owners can't open their shop before this is done. Staff confirmed by accepting the invitation. */
const EmailReminder = ({ className }: { className?: string }) => {
  const { user, may } = useShop();
  return may("owner") && !user.email_confirmed ? <Reminder user={user} className={className} /> : null;
};

const Reminder = ({ user, className }: { user: User; className?: string }) => {
  const t = useTranslations("business.confirmEmail");
  const { confirmed, sent, demoLink, busy, error, send } = useEmailReminder(user);
  if (confirmed) return <Notice tone="success" className={className} title={t("done")} />;
  return (
    <Notice
      tone="warning"
      className={className}
      title={t("title")}
      action={!sent && <Button variant="secondary" busy={busy} onClick={send}>{t("send")}</Button>}
    >
      <p className="[overflow-wrap:anywhere]">{t("ownerText", { email: user.email })}</p>
      <p role="status">{sent && !demoLink && t("sent")}</p>
      {demoLink && <p>{t("demo")} <a href={demoLink} target="_blank" rel="noreferrer" className="link">{t("open")}</a></p>}
      {error && <p role="alert" className="text-(--tomato)">{error}</p>}
    </Notice>
  );
};

export default EmailReminder;
