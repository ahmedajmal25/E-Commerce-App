"use client";

import { useStore } from "@/components/store/StoreProvider";
import Button from "@/components/uiComponents/Button";
import Field from "@/components/uiComponents/Field";
import { api, ApiError, errorMessage } from "@/lib/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

const AccountForm = ({ mode, next }: { mode: "login" | "register"; next: string }) => {
  const { reload } = useStore();
  const router = useRouter();
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const registering = mode === "register";

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setFields({});
    try {
      await api(`auth/${mode}`, "POST", data);
      await reload();
      router.push(next);
    } catch (error) {
      setError(errorMessage(error));
      if (error instanceof ApiError) setFields(error.fields);
      setBusy(false);
    }
  };

  return (
    <section className="max-w-md mx-auto px-6 py-16">
      <h1 className="text-2xl font-bold text-center mb-8">
        {registering ? "Create your account" : "Sign in"}
      </h1>
      {/* method="post" keeps the password out of the address bar if scripts haven't loaded. */}
      <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-5">
        {registering && (
          <div className="flex gap-4">
            <Field label="First name" name="first_name" autoComplete="given-name" required error={fields.first_name} />
            <Field label="Last name" name="last_name" autoComplete="family-name" error={fields.last_name} />
          </div>
        )}
        <Field label="Email" name="email" type="email" autoComplete="email" required error={fields.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete={registering ? "new-password" : "current-password"}
          required
          error={fields.password}
        />
        {!registering && (
          <Link href="/forgot-password" className="text-sm underline self-end -mt-2">
            Forgot your password?
          </Link>
        )}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button className="checkout-btn mt-0" disabled={busy}>
          {registering ? "Create account" : "Sign in"}
        </Button>
      </form>
      <p className="text-center text-gray-600 mt-6">
        {registering ? "Already have an account? " : "New here? "}
        <Link
          className="text-black font-medium underline"
          href={`${registering ? "/login" : "/register"}?next=${encodeURIComponent(next)}`}
        >
          {registering ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
};

export default AccountForm;
