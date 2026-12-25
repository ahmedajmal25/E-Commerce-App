"use client";

import { useTranslations } from "next-intl";
import { readDraft } from "@/lib/platform/draft";
import { leaveFor, withNext } from "@/lib/platform/paths";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import Link from "next/link";
import { useEffect, useState } from "react";
import Button from "../ui/Button";
import { TextField } from "../ui/Field";
import Notice from "../ui/Notice";
import { rememberEmail } from "./SignInFields";

const RegisterForm = ({ next }: { next: string }) => {
  const t = useTranslations("platform.register");
  const form = useForm({ first_name: "", last_name: "", email: "", password: "" });
  const { values, set, fields } = form;
  const [shopName, setShopName] = useState("");
  useEffect(() => setShopName(readDraft().name.trim()), []);

  const register = form.submit(async () => {
    await request("auth/register", "POST", values);
    await leaveFor(next || "/start");
  });

  const hasAccount = fields.email?.startsWith(t("hasAccountPrefix"));
  const signInPath = withNext("/login", next);

  return (
    <>
      <p className="mt-3 text-lg">
        {shopName ? t("carryOn", { name: shopName }) : t("oneAccount")}
      </p>
      <form method="post" onSubmit={register} className="mt-7 flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label={t("firstName")}
            name="first_name"
            autoComplete="given-name"
            required
            maxLength={150}
            value={values.first_name}
            onChange={(first_name) => set({ first_name })}
            error={fields.first_name}
          />
          <TextField
            label={t("lastName")}
            name="last_name"
            autoComplete="family-name"
            optional
            maxLength={150}
            value={values.last_name}
            onChange={(last_name) => set({ last_name })}
            error={fields.last_name}
          />
        </div>
        <TextField
          label={t("email")}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={values.email}
          onChange={(email) => set({ email })}
          error={hasAccount ? t("exists") : fields.email}
        />
        {hasAccount && (
          <Notice
            title={t("useIt")}
            action={
              <Link href={signInPath} className="btn btn-primary" onClick={() => rememberEmail(values.email)}>
                {t("signInWith")}
              </Link>
            }
          >
            {t("everywhere")}
          </Notice>
        )}
        <TextField
          label={t("password")}
          name="password"
          type="password"
          autoComplete="new-password"
          required
          maxLength={128}
          hint={t("passwordHint")}
          value={values.password}
          onChange={(password) => set({ password })}
          error={fields.password}
        />
        {form.error && !hasAccount && <Notice tone="error">{form.error}</Notice>}
        <Button type="submit" busy={form.busy} className="min-h-12 text-lg">{t("create")}</Button>
      </form>
      <p className="mt-7 border-t border-(--line) pt-6">
        {t("have")} <Link href={signInPath} className="link">{t("signIn")}</Link>
      </p>
    </>
  );
};

export default RegisterForm;
