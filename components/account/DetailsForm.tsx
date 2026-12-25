"use client";

import Button from "@/components/form/Button";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import { api } from "@/lib/client";
import type { User } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

const DetailsForm = () => {
  const t = useTranslations("shop");
  const { user, setUser } = useStore();
  const { busy, error, fields, submit } = useSubmit();
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setSaved(false);
    setSaved(
      await submit(async () => setUser((await api<{ user: User }>("auth/profile", "PATCH", data)).user))
    );
  };

  return (
    <form method="post" onSubmit={handleSubmit} className="flex max-w-md flex-col gap-5">
      <p>{t("account.detailsText")}</p>
      <Field label={t("account.firstName")} name="first_name" autoComplete="given-name" defaultValue={user?.first_name} maxLength={150} error={fields.first_name} />
      <Field label={t("account.lastName")} name="last_name" autoComplete="family-name" defaultValue={user?.last_name} maxLength={150} error={fields.last_name} />
      <Field label={t("common.email")} type="email" value={user?.email ?? ""} readOnly hint={t("account.emailFixed")} />
      <FormError>{error}</FormError>
      <div className="flex items-center gap-4">
        <Button disabled={busy}>{busy ? t("common.saving") : t("account.saveChanges")}</Button>
        <span role="status">{saved && t("account.changesSaved")}</span>
      </div>
      <p className="border-t border-line pt-5">
        {t.rich("account.changePassword", { link: (chunks) => <Link href="/forgot-password" className="link">{chunks}</Link> })}
      </p>
    </form>
  );
};

export default DetailsForm;
