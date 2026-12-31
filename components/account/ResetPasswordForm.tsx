"use client";

import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import FormPage from "@/components/form/FormPage";
import { useSubmit } from "@/components/form/useSubmit";
import Message from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import { api, ApiError } from "@/lib/client";
import { useReady } from "@/lib/useReady";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

const ResetPasswordForm = () => {
  const t = useTranslations("shop");
  const { reload } = useStore();
  const { busy, error, fields, submit } = useSubmit();
  const ready = useReady();
  const [done, setDone] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    // The emailed link ends in #uid/token.
    const [uid, token] = window.location.hash.slice(1).split("/");
    submit(async () => {
      if (!uid || !token) {
        throw new ApiError(t("account.brokenLink"), 400);
      }
      await api("auth/password-reset/confirm", "POST", { uid, token, password });
      setDone(true);
      await reload(); // If they were signed in, they no longer are.
    });
  };

  if (done) {
    return (
      <Message title={t("account.passwordChanged")}>
        <Link href="/login" className={buttonStyles()}>{t("common.signIn")}</Link>
      </Message>
    );
  }
  return (
    <FormPage
      title={t("titles.newPassword")}
      onSubmit={handleSubmit}
      footer={<Link href="/forgot-password" className="link">{t("account.newLink")}</Link>}
    >
      <Field
        label={t("account.newPassword")}
        name="password"
        type="password"
        autoComplete="new-password"
        hint={t("account.passwordHint")}
        maxLength={128}
        required
        error={fields.password}
      />
      <FormError>{error}</FormError>
      <Button disabled={busy || !ready}>{busy ? t("common.saving") : t("account.savePassword")}</Button>
    </FormPage>
  );
};

export default ResetPasswordForm;
