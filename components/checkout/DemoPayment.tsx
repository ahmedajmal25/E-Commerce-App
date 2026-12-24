"use client";

import Message from "@/components/store/Message";
import { api, errorMessage } from "@/lib/client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Stands in for Stripe's page in development. Django refuses it in production. */
const DemoPayment = ({ number }: { number: string }) => {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const pay = async () => {
    setBusy(true);
    try {
      await api(`orders/${encodeURIComponent(number)}/demo-payment`, "POST");
      router.push(`/orders/${number}`);
    } catch (error) {
      setError(errorMessage(error));
      setBusy(false);
    }
  };

  return (
    <Message title="Demo payment">
      <p className="text-gray-600 max-w-md">
        Stripe isn&apos;t set up yet, so no money will be taken. This button marks the order as paid.
      </p>
      <button className="default-btn" onClick={pay} disabled={busy}>Pay for this order</button>
      {error && <p role="alert" className="text-red-600">{error}</p>}
    </Message>
  );
};

export default DemoPayment;
