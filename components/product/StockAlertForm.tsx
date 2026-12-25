"use client";

import Button from "@/components/form/Button";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import { api } from "@/lib/client";
import { useState } from "react";

const StockAlertForm = ({ slug }: { slug: string }) => {
  const { user } = useStore();
  const { busy, error, fields, submit } = useSubmit();
  const [sentTo, setSentTo] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    if (await submit(() => api(`products/${slug}/stock-alert`, "POST", { email }))) setSentTo(email);
  };

  return (
    <div className="rounded-[4px] bg-wash p-5">
      <p className="text-lg font-semibold">Sold out</p>
      {sentTo ? (
        <p role="status" className="mt-1 break-words">
          We&apos;ll email {sentTo} once, when it&apos;s back.
        </p>
      ) : (
        <form method="post" onSubmit={handleSubmit} className="mt-3 space-y-3">
          <div className="flex flex-wrap items-start gap-3">
            <Field
              key={user?.email} // Fills it in once we know who's signed in.
              label="Email me when it's back"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={user?.email}
              required
              error={fields.email}
              className="min-w-48 flex-1"
            />
            <Button disabled={busy} className="mt-[1.875rem]">{busy ? "Saving…" : "Email me"}</Button>
          </div>
          {!fields.email && <FormError>{error}</FormError>}
        </form>
      )}
    </div>
  );
};

export default StockAlertForm;
