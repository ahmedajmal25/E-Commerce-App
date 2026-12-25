"use client";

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
  const form = useForm({ first_name: "", last_name: "", email: "", password: "" });
  const { values, set, fields } = form;
  const [shopName, setShopName] = useState("");
  useEffect(() => setShopName(readDraft().name.trim()), []);

  const register = form.submit(async () => {
    await request("auth/register", "POST", values);
    await leaveFor(next || "/start");
  });

  const hasAccount = fields.email?.startsWith("You already have an account");
  const signInPath = withNext("/login", next);

  return (
    <>
      <p className="mt-3 text-lg">
        {shopName
          ? `Then we'll carry on with ${shopName}. The next step is its web address.`
          : "One account is all you need to run your shop."}
      </p>
      <form method="post" onSubmit={register} className="mt-7 flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="First name"
            name="first_name"
            autoComplete="given-name"
            required
            maxLength={150}
            value={values.first_name}
            onChange={(first_name) => set({ first_name })}
            error={fields.first_name}
          />
          <TextField
            label="Last name"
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
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={values.email}
          onChange={(email) => set({ email })}
          error={hasAccount ? "You already have an account with this email." : fields.email}
        />
        {hasAccount && (
          <Notice
            title="Use that account for your shop."
            action={
              <Link href={signInPath} className="btn btn-primary" onClick={() => rememberEmail(values.email)}>
                Sign in with this email
              </Link>
            }
          >
            One account works everywhere, including in shops you&apos;ve bought from.
          </Notice>
        )}
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          maxLength={128}
          hint="At least 8 characters, and not one that's easy to guess."
          value={values.password}
          onChange={(password) => set({ password })}
          error={fields.password}
        />
        {form.error && !hasAccount && <Notice tone="error">{form.error}</Notice>}
        <Button type="submit" busy={form.busy} className="min-h-12 text-lg">Create account</Button>
      </form>
      <p className="mt-7 border-t border-(--line) pt-6">
        Have an account already? <Link href={signInPath} className="link">Sign in</Link>
      </p>
    </>
  );
};

export default RegisterForm;
