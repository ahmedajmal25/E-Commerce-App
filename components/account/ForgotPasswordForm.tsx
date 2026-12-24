"use client";

import Message from "@/components/store/Message";
import Button from "@/components/uiComponents/Button";
import Field from "@/components/uiComponents/Field";
import { api, ApiError, errorMessage } from "@/lib/client";
import React, { useState } from "react";

const ForgotPasswordForm = () => {
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    setBusy(true);
    setError("");
    setFields({});
    try {
      await api("auth/password-reset", "POST", { email });
      setSentTo(email);
    } catch (error) {
      setError(errorMessage(error));
      if (error instanceof ApiError) setFields(error.fields);
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <Message title="Check your email.">
        <p className="text-gray-600 max-w-md">
          If there&apos;s an account for {sentTo}, we&apos;ve sent it a link to choose a new
          password. The link works for one hour.
        </p>
      </Message>
    );
  }

  return (
    <section className="max-w-md mx-auto px-6 py-16">
      <h1 className="text-2xl font-bold text-center mb-3">Forgot your password?</h1>
      <p className="text-center text-gray-600 mb-8">
        Enter your email and we&apos;ll send you a link to choose a new one.
      </p>
      <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field label="Email" name="email" type="email" autoComplete="email" required error={fields.email} />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button className="checkout-btn mt-0" disabled={busy}>Send link</Button>
      </form>
    </section>
  );
};

export default ForgotPasswordForm;
