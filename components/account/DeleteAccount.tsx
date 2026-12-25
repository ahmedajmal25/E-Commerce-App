"use client";

import Button from "@/components/form/Button";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { api } from "@/lib/client";
import { useTranslations } from "next-intl";

const DeleteAccount = () => {
  const t = useTranslations("business.account");
  const { busy, error, fields, submit } = useSubmit();

  const remove = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const done = await submit(async () => void (await api("account/delete", "POST", data)));
    if (done) window.location.assign("/");
  };

  return (
    <details className="mt-10 max-w-md border-t border-line pt-5">
      <summary className="cursor-pointer font-semibold">{t("title")}</summary>
      <form method="post" onSubmit={remove} className="mt-4 flex flex-col gap-4">
        <p>{t("text")}</p>
        <Field label={t("password")} name="password" type="password" autoComplete="current-password" required error={fields.password} />
        <FormError>{error}</FormError>
        <div><Button disabled={busy}>{t("delete")}</Button></div>
      </form>
    </details>
  );
};

export default DeleteAccount;
