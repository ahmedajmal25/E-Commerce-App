"use client";

import Button from "@/components/form/Button";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import FormPage from "@/components/form/FormPage";
import { useSubmit } from "@/components/form/useSubmit";
import Message from "@/components/store/Message";
import { api } from "@/lib/client";
import { useReady } from "@/lib/useReady";
import { useTranslations } from "next-intl";
import { useState } from "react";

const ForgotPasswordForm = () => {
  const t = useTranslations("shop");
  const { busy, error, fields, submit } = useSubmit();
  const ready = useReady();
  const [sentTo, setSentTo] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    if (await submit(() => api("auth/password-reset", "POST", { email }))) setSentTo(email);
  };

  if (sentTo) {
    return (
      <Message title={t("account.checkEmail")}>
        <p className="max-w-prose text-lg break-words">
          {t("account.checkEmailText", { email: sentTo })}
        </p>
        <button className="link" onClick={() => setSentTo("")}>{t("account.otherEmail")}</button>
      </Message>
    );
  }
  return (
    <FormPage
      title={t("titles.forgotPassword")}
      text={t("account.forgotText")}
      onSubmit={handleSubmit}
    >
      <Field label={t("common.email")} name="email" type="email" autoComplete="email" required error={fields.email} />
      <FormError>{error}</FormError>
      <Button disabled={busy || !ready}>{busy ? t("account.sending") : t("account.sendLink")}</Button>
    </FormPage>
  );
};

export default ForgotPasswordForm;
