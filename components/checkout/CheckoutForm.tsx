"use client";

import CartSummary from "@/components/cart/CartSummary";
import Message from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import Button from "@/components/uiComponents/Button";
import Field from "@/components/uiComponents/Field";
import { api, ApiError, errorMessage } from "@/lib/client";
import Link from "next/link";
import React, { useState } from "react";

const CheckoutForm = ({ country, countryName }: { country: string; countryName: string }) => {
  const { user, cart } = useStore();
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (!cart?.items.length) {
    return (
      <Message title="Your cart is empty.">
        <Link href="/products" className="default-btn">Browse products</Link>
      </Message>
    );
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setFields({});
    try {
      const { url } = await api<{ url: string }>("checkout", "POST", data);
      window.location.assign(url);
    } catch (error) {
      setError(errorMessage(error));
      if (error instanceof ApiError) setFields(error.fields);
      setBusy(false);
    }
  };

  return (
    <form method="post" onSubmit={handleSubmit} className="main-max-width padding-x mx-auto py-9">
      <h1 className="font-semibold text-2xl text-gray-800 mb-6">Checkout</h1>
      <div className="flex flex-wrap items-start gap-8">
        <div className="lg:flex-1 max-lg:w-full flex flex-col gap-5">
          <h2 className="font-semibold text-lg">Delivery address</h2>
          <Field
            label="Full name"
            name="full_name"
            autoComplete="name"
            defaultValue={[user?.first_name, user?.last_name].filter(Boolean).join(" ")}
            maxLength={150}
            required
            error={fields.full_name}
          />
          <Field label="Address" name="address" autoComplete="street-address" maxLength={250} required error={fields.address} />
          <div className="flex gap-4">
            <Field label="Postal code" name="postal_code" autoComplete="postal-code" maxLength={20} required error={fields.postal_code} />
            <Field label="City" name="city" autoComplete="address-level2" maxLength={100} required error={fields.city} />
          </div>
          <input type="hidden" name="country" value={country} />
          <p>We deliver to {countryName}.</p>
        </div>

        <CartSummary cart={cart}>
          {error && <p role="alert" className="text-sm text-red-600 mt-4">{error}</p>}
          <Button className="checkout-btn" disabled={busy}>
            {busy ? "One moment…" : "Continue to Payment"}
          </Button>
        </CartSummary>
      </div>
    </form>
  );
};

export default CheckoutForm;
