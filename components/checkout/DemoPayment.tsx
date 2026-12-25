"use client";

import Button from "@/components/form/Button";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import Message from "@/components/store/Message";
import { api } from "@/lib/client";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** Stands in for Stripe's page in development. Django refuses it in production. */
const DemoPayment = ({ number }: { number: string }) => {
  const router = useRouter();
  const { busy, error, submit } = useSubmit();

  const pay = () =>
    submit(async () => {
      await api(`orders/${number}/demo-payment`, "POST");
      router.push(`/orders/${number}`);
    });

  return (
    <Message title="Demo payment">
      <p className="max-w-prose text-lg">
        Card payments aren&apos;t set up yet, so no money is taken. This button marks the order as paid.
      </p>
      <Button onClick={pay} disabled={busy}>{busy ? "One moment…" : "Pay for this order"}</Button>
      <Link href="/cart" className="link">Go back to your cart</Link>
      <FormError>{error}</FormError>
    </Message>
  );
};

export default DemoPayment;
