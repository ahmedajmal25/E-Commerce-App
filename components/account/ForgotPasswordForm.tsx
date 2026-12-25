"use client";

import Button from "@/components/form/Button";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import FormPage from "@/components/form/FormPage";
import { useSubmit } from "@/components/form/useSubmit";
import Message from "@/components/store/Message";
import { api } from "@/lib/client";
import { useState } from "react";

const ForgotPasswordForm = () => {
  const { busy, error, fields, submit } = useSubmit();
  const [sentTo, setSentTo] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    if (await submit(() => api("auth/password-reset", "POST", { email }))) setSentTo(email);
  };

  if (sentTo) {
    return (
      <Message title="Check your email">
        <p className="max-w-prose text-lg break-words">
          If there&apos;s an account for {sentTo}, we&apos;ve sent it a link to choose a new
          password. The link works once, for one hour.
        </p>
        <button className="link" onClick={() => setSentTo("")}>Use a different email</button>
      </Message>
    );
  }
  return (
    <FormPage
      title="Forgot your password?"
      text="Enter your email and we'll send you a link to choose a new one. It changes your password in every ShopMind shop."
      onSubmit={handleSubmit}
    >
      <Field label="Email" name="email" type="email" autoComplete="email" required error={fields.email} />
      <FormError>{error}</FormError>
      <Button disabled={busy}>{busy ? "Sending…" : "Send link"}</Button>
    </FormPage>
  );
};

export default ForgotPasswordForm;
