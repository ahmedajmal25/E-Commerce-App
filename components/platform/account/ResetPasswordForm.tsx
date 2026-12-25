"use client";

import { ApiError } from "@/lib/client";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import Link from "next/link";
import { useState } from "react";
import Button from "../ui/Button";
import { TextField } from "../ui/Field";
import Notice from "../ui/Notice";

const ResetPasswordForm = () => {
  const form = useForm({ password: "" });
  const [done, setDone] = useState(false);

  const save = form.submit(async () => {
    // The emailed link ends in #uid/token, which browsers never send to a server.
    const [uid, token] = window.location.hash.slice(1).split("/");
    if (!uid || !token) {
      throw new ApiError("This link is incomplete. Open it from the email again, or ask for a new one.", 0);
    }
    await request("auth/password-reset/confirm", "POST", { uid, token, ...form.values });
    setDone(true);
  });

  if (done) {
    return (
      <div className="mt-6 flex flex-col items-start gap-6">
        <Notice tone="success" className="w-full">Your password has been changed.</Notice>
        <Link href="/login" className="btn btn-primary min-h-12 text-lg">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="mt-7">
      <form method="post" onSubmit={save} className="flex flex-col gap-5">
        <TextField
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          maxLength={128}
          hint="At least 8 characters, and not one that's easy to guess."
          value={form.values.password}
          onChange={(password) => form.set({ password })}
          error={form.fields.password}
        />
        {form.error && <Notice tone="error">{form.error}</Notice>}
        <Button type="submit" busy={form.busy} className="min-h-12 text-lg">Save password</Button>
      </form>
      <p className="mt-7 border-t border-(--line) pt-6">
        <Link href="/forgot-password" className="link">Ask for a new link</Link>
      </p>
    </div>
  );
};

export default ResetPasswordForm;
