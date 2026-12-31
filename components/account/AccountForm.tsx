"use client";

import Button from "@/components/form/Button";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import FormPage from "@/components/form/FormPage";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import { api } from "@/lib/client";
import { useReady } from "@/lib/useReady";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const AccountForm = ({ mode, next }: { mode: "login" | "register"; next: string }) => {
  const t = useTranslations("shop");
  const { user, reload } = useStore();
  const router = useRouter();
  const { busy, error, fields, submit } = useSubmit();
  const ready = useReady();
  const registering = mode === "register";

  // Both after signing in here, and for people who already were.
  useEffect(() => {
    if (user) router.replace(next);
  }, [user, router, next]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    submit(async () => {
      await api(`auth/${mode}`, "POST", data);
      await reload();
    });
  };

  return (
    <FormPage
      title={registering ? t("titles.createAccount") : t("common.signIn")}
      text={
        registering ? t("account.registerText") : t("account.loginText")
      }
      onSubmit={handleSubmit}
      footer={
        <p>
          {t.rich(registering ? "account.haveAccount" : "account.newHere", {
            link: (chunks) => (
              <Link className="link font-medium" href={`${registering ? "/login" : "/register"}?next=${encodeURIComponent(next)}`}>
                {chunks}
              </Link>
            ),
          })}
        </p>
      }
    >
      {registering && (
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <Field label={t("account.firstName")} name="first_name" autoComplete="given-name" maxLength={150} required error={fields.first_name} />
          <Field label={t("account.lastName")} name="last_name" autoComplete="family-name" maxLength={150} error={fields.last_name} />
        </div>
      )}
      <Field label={t("common.email")} name="email" type="email" autoComplete="email" required error={fields.email} />
      <Field
        label={t("account.password")}
        name="password"
        type="password"
        autoComplete={registering ? "new-password" : "current-password"}
        hint={registering ? t("account.passwordHint") : undefined}
        maxLength={128}
        required
        error={fields.password}
      />
      <FormError>{error}</FormError>
      <Button disabled={busy || !ready}>
        {busy ? t("common.oneMoment") : registering ? t("account.create") : t("common.signIn")}
      </Button>
      {!registering && <Link href="/forgot-password" className="link self-start">{t("account.forgot")}</Link>}
    </FormPage>
  );
};

export default AccountForm;
