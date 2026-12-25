"use client";

import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import Link from "next/link";
import { useState } from "react";
import Button from "../ui/Button";
import { TextField } from "../ui/Field";
import Notice from "../ui/Notice";

const ForgotPasswordForm = () => {
  const form = useForm({ email: "" });
  const [sentTo, setSentTo] = useState("");

  const send = form.submit(async () => {
    await request("auth/password-reset", "POST", form.values);
    setSentTo(form.values.email);
  });

  return (
    <div className="mt-6">
      {sentTo ? (
        <Notice tone="success" title="Check your email.">
          If {sentTo} has an account, a link to choose a new password is on its way. It works once,
          for one hour. Look in your spam folder if it doesn&apos;t turn up.
        </Notice>
      ) : (
        <form method="post" onSubmit={send} className="flex flex-col gap-5">
          <p>Type your email and we&apos;ll send you a link to choose a new password.</p>
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={form.values.email}
            onChange={(email) => form.set({ email })}
            error={form.fields.email}
          />
          {form.error && <Notice tone="error">{form.error}</Notice>}
          <Button type="submit" busy={form.busy} className="min-h-12 text-lg">Send the link</Button>
        </form>
      )}
      <p className="mt-7 border-t border-(--line) pt-6">
        <Link href="/login" className="link">Back to sign in</Link>
      </p>
    </div>
  );
};

export default ForgotPasswordForm;
