"use client";

import Button from "@/components/form/Button";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import FormPage from "@/components/form/FormPage";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import { api } from "@/lib/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const AccountForm = ({ mode, next }: { mode: "login" | "register"; next: string }) => {
  const { user, reload } = useStore();
  const router = useRouter();
  const { busy, error, fields, submit } = useSubmit();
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
      title={registering ? "Create your account" : "Sign in"}
      text={
        registering
          ? "Keep your orders and wishlist in one place. The same account works in every ShopMind shop."
          : "Use the same account as in any other ShopMind shop."
      }
      onSubmit={handleSubmit}
      footer={
        <p>
          {registering ? "Already have an account? " : "New here? "}
          <Link className="link font-medium" href={`${registering ? "/login" : "/register"}?next=${encodeURIComponent(next)}`}>
            {registering ? "Sign in" : "Create an account"}
          </Link>
        </p>
      }
    >
      {registering && (
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <Field label="First name" name="first_name" autoComplete="given-name" maxLength={150} required error={fields.first_name} />
          <Field label="Last name" name="last_name" autoComplete="family-name" maxLength={150} error={fields.last_name} />
        </div>
      )}
      <Field label="Email" name="email" type="email" autoComplete="email" required error={fields.email} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete={registering ? "new-password" : "current-password"}
        hint={registering ? "At least 8 characters, and not only numbers." : undefined}
        maxLength={128}
        required
        error={fields.password}
      />
      <FormError>{error}</FormError>
      <Button disabled={busy}>
        {busy ? "One moment…" : registering ? "Create account" : "Sign in"}
      </Button>
      {!registering && <Link href="/forgot-password" className="link self-start">Forgot your password?</Link>}
    </FormPage>
  );
};

export default AccountForm;
