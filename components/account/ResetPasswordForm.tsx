"use client";

import Message from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import Button from "@/components/uiComponents/Button";
import Field from "@/components/uiComponents/Field";
import { api, ApiError, errorMessage } from "@/lib/client";
import Link from "next/link";
import React, { useState } from "react";

const ResetPasswordForm = () => {
  const { reload } = useStore();
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    // The emailed link ends in #uid/token.
    const [uid = "", token = ""] = window.location.hash.slice(1).split("/");
    setError("");
    setFields({});
    if (!uid || !token) {
      setError("This link is incomplete. Open it from the email again, or request a new one.");
      return;
    }
    setBusy(true);
    try {
      await api("auth/password-reset/confirm", "POST", { uid, token, password });
      setDone(true);
      await reload(); // If they were signed in, they no longer are.
    } catch (error) {
      setError(errorMessage(error));
      if (error instanceof ApiError) setFields(error.fields);
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Message title="Your password has been changed.">
        <Link href="/login" className="default-btn">Sign in</Link>
      </Message>
    );
  }

  return (
    <section className="max-w-md mx-auto px-6 py-16">
      <h1 className="text-2xl font-bold text-center mb-8">Choose a new password</h1>
      <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          error={fields.password}
        />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button className="checkout-btn mt-0" disabled={busy}>Save password</Button>
      </form>
      <p className="text-center mt-6">
        <Link href="/forgot-password" className="underline">Request a new link</Link>
      </p>
    </section>
  );
};

export default ResetPasswordForm;
