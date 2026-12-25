"use client";

import { leaveFor } from "@/lib/platform/paths";
import { request } from "@/lib/platform/request";
import { useState } from "react";
import { useShop } from "./ShopContext";
import Button from "./ui/Button";
import Notice from "./ui/Notice";
import { useToaster } from "./ui/Toaster";

/** Where card payments stand, with the button for whatever comes next. */
const StripeConnect = () => {
  const { shop, platform } = useShop();
  const { sayError } = useToaster();
  const [busy, setBusy] = useState(false);

  const connect = async () => {
    setBusy(true);
    try {
      const { url } = await request<{ url: string }>("manage/payments/connect", "POST");
      await leaveFor(url);
    } catch (error) {
      sayError(error);
    }
    setBusy(false);
  };

  if (shop.stripe_ready) {
    return (
      <Notice tone="success" title="You can take card payments.">
        The money goes to your own Stripe account. See payouts and refunds at{" "}
        <a className="link" href="https://dashboard.stripe.com" target="_blank" rel="noreferrer">dashboard.stripe.com</a>.
      </Notice>
    );
  }
  if (shop.plan === "complimentary" && !platform.demo_payments) {
    return (
      <Notice tone="success" title="You can take card payments.">
        This shop uses {platform.name}&apos;s own Stripe account.
      </Notice>
    );
  }
  if (platform.demo_payments) {
    return (
      <Notice title="Card payments are in demo mode.">
        Customers can choose to pay by card and get a pretend payment page. No money moves, and
        there&apos;s no Stripe account to connect until this server has a Stripe key.
      </Notice>
    );
  }
  return (
    <div className="flex flex-col items-start gap-4">
      {shop.stripe_account_id ? (
        <Notice tone="warning" title="Stripe needs a little more from you." className="w-full">
          Until that&apos;s done, customers can&apos;t pay by card. Checks can also take a day or two
          after you&apos;ve sent everything.
        </Notice>
      ) : (
        <p>
          Stripe handles the cards and pays out to your bank. Connect an account you have, or make
          one; they&apos;ll ask for your business and bank details.
        </p>
      )}
      <Button busy={busy} onClick={connect}>
        {shop.stripe_account_id ? "Continue with Stripe" : "Connect Stripe"}
      </Button>
    </div>
  );
};

export default StripeConnect;
