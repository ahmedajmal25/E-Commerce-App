"use client";

import { useTranslations } from "next-intl";
import { ApiError } from "@/lib/client";
import type { User } from "@/lib/types";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useEffect } from "react";
import Button from "../ui/Button";
import { TextField } from "../ui/Field";
import Notice from "../ui/Notice";

const EMAIL_KEY = "sign-in-email";

/** Hands an email over to the sign-in form without putting it in the address. */
export function rememberEmail(email: string) {
  try {
    sessionStorage.setItem(EMAIL_KEY, email);
  } catch {
    // They will have to type it again.
  }
}

interface Props {
  /** Whose session ran out, if we know. */
  email?: string;
  onSignedIn: (user: User) => void | Promise<void>;
}

const SignInFields = ({ email = "", onSignedIn }: Props) => {
  const t = useTranslations("platform.account");
  const form = useForm({ email, password: "" });
  const { set } = form;

  useEffect(() => {
    try {
      const email = sessionStorage.getItem(EMAIL_KEY);
      if (email) set({ email });
      sessionStorage.removeItem(EMAIL_KEY);
    } catch {
      // Nothing to fill in.
    }
    // Only once, on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = form.submit(async () => {
    try {
      const { user } = await request<{ user: User }>("auth/login", "POST", form.values);
      await onSignedIn(user);
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        throw new ApiError(t("tooMany"), 429);
      }
      throw error;
    }
  });

  return (
    <form method="post" onSubmit={signIn} className="flex flex-col gap-5">
      <TextField
        label={t("email")}
        name="email"
        type="email"
        autoComplete="email"
        required
        value={form.values.email}
        onChange={(email) => set({ email })}
        error={form.fields.email}
      />
      <TextField
        label={t("password")}
        name="password"
        type="password"
        autoComplete="current-password"
        required
        value={form.values.password}
        onChange={(password) => set({ password })}
        error={form.fields.password}
      />
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <Button type="submit" busy={form.busy} className="min-h-12 text-lg">{t("signIn")}</Button>
    </form>
  );
};

export default SignInFields;
