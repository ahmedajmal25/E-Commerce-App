"use client";

import Button from "@/components/form/Button";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import { api } from "@/lib/client";
import type { User } from "@/lib/types";
import Link from "next/link";
import { useState } from "react";

const DetailsForm = () => {
  const { user, setUser } = useStore();
  const { busy, error, fields, submit } = useSubmit();
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setSaved(false);
    setSaved(
      await submit(async () => setUser((await api<{ user: User }>("auth/profile", "PATCH", data)).user))
    );
  };

  return (
    <form method="post" onSubmit={handleSubmit} className="flex max-w-md flex-col gap-5">
      <p>These are used in every ShopMind shop you sign in to.</p>
      <Field label="First name" name="first_name" autoComplete="given-name" defaultValue={user?.first_name} maxLength={150} error={fields.first_name} />
      <Field label="Last name" name="last_name" autoComplete="family-name" defaultValue={user?.last_name} maxLength={150} error={fields.last_name} />
      <Field label="Email" type="email" value={user?.email ?? ""} readOnly hint="Your email can't be changed here." />
      <FormError>{error}</FormError>
      <div className="flex items-center gap-4">
        <Button disabled={busy}>{busy ? "Saving…" : "Save changes"}</Button>
        <span role="status">{saved && "Changes saved"}</span>
      </div>
      <p className="border-t border-line pt-5">
        To change your password, <Link href="/forgot-password" className="link">ask for a link by email</Link>.
      </p>
    </form>
  );
};

export default DetailsForm;
