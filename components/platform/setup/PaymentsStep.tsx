"use client";

import type { ShopSettings } from "@/lib/manage-types";
import { decimal } from "@/lib/platform/format";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import ShippingFields from "../settings/ShippingFields";
import { useShop } from "../ShopContext";
import StripeConnect from "../StripeConnect";
import Button from "../ui/Button";
import { CheckField } from "../ui/Field";
import Notice from "../ui/Notice";

const PaymentsStep = ({ onDone }: { onDone: () => void }) => {
  const { shop, setShop } = useShop();
  const form = useForm({
    accepts_pay_on_delivery: shop.accepts_pay_on_delivery,
    shipping_fee: shop.shipping_fee,
    free_shipping_over: shop.free_shipping_over ?? "",
  });
  const { values } = form;
  useUnsavedWarning(form.dirty && !form.busy);

  const save = form.submit(async () => {
    setShop(
      await request<ShopSettings>("manage/shop", "PATCH", {
        accepts_pay_on_delivery: values.accepts_pay_on_delivery,
        shipping_fee: decimal(values.shipping_fee) || "0",
        free_shipping_over: decimal(values.free_shipping_over) || null,
      })
    );
    onDone();
  });

  return (
    <form method="post" onSubmit={save} noValidate className="flex flex-col gap-9">
      <section>
        <h2 className="mb-3 text-xl font-bold">Pay on delivery</h2>
        <CheckField
          label="Let customers pay when the order arrives"
          hint="They pay you or your courier at the door. You can use this together with cards."
          checked={values.accepts_pay_on_delivery}
          onChange={(accepts_pay_on_delivery) => form.set({ accepts_pay_on_delivery })}
        />
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">Shipping</h2>
        <ShippingFields
          currency={shop.currency}
          values={values}
          onChange={form.set}
          fields={form.fields}
        />
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">Cards</h2>
        {form.dirty && !shop.stripe_ready && (
          <p className="mb-3 text-(--muted-ink)">Save this page first; connecting Stripe takes you to their site.</p>
        )}
        <StripeConnect />
      </section>
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" busy={form.busy}>Save and continue</Button>
        <Button variant="quiet" onClick={onDone}>Skip for now</Button>
      </div>
    </form>
  );
};

export default PaymentsStep;
