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
import Link from "next/link";
import { useState } from "react";

const ResetPasswordForm = () => {
  const { reload } = useStore();
  const { busy, error, fields, submit } = useSubmit();
  const [done, setDone] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    // The emailed link ends in #uid/token.
    const [uid, token] = window.location.hash.slice(1).split("/");
    submit(async () => {
      if (!uid || !token) {
        throw new ApiError("This link is incomplete. Open it from the email again, or ask for a new one.", 400);
      }
      await api("auth/password-reset/confirm", "POST", { uid, token, password });
      setDone(true);
      await reload(); // If they were signed in, they no longer are.
    });
  };

  if (done) {
    return (
      <Message title="Your password has been changed">
        <Link href="/login" className={buttonStyles()}>Sign in</Link>
      </Message>
    );
  }
  return (
    <FormPage
      title="Choose a new password"
      onSubmit={handleSubmit}
      footer={<Link href="/forgot-password" className="link">Ask for a new link</Link>}
    >
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters, and not only numbers."
        maxLength={128}
        required
        error={fields.password}
      />
      <FormError>{error}</FormError>
      <Button disabled={busy}>{busy ? "Saving…" : "Save password"}</Button>
    </FormPage>
  );
};

export default ResetPasswordForm;
