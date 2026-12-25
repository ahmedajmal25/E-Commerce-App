"use client";

import type { ManagedProduct } from "@/lib/manage-types";
import { formatDate, plural } from "@/lib/platform/format";
import { hasWayToPay, openPreview, publishShop } from "@/lib/platform/shop";
import { useForm } from "@/lib/platform/useForm";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { Check, CircleAlert } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import Notice from "../ui/Notice";
import { useToaster } from "../ui/Toaster";

const OpenStep = () => {
  const { shop, setShop, platform } = useShop();
  const { say, sayError } = useToaster();
  const products = useLoad<Page<ManagedProduct>>("manage/products");
  const form = useForm({});
  const count = products.data?.count;
  const address = shop.url.replace(/^https?:\/\//, "");

  const publish = form.submit(async () => setShop(await publishShop(true)));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shop.url);
      say("Address copied");
    } catch {
      say(shop.url);
    }
  };

  if (shop.is_published) {
    return (
      <div className="flex flex-col items-start gap-6">
        <p className="text-xl leading-snug">
          Anyone can visit <span className="font-bold [overflow-wrap:anywhere]">{address}</span> now.
          Send the address to someone who should be your first customer.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href={shop.url} target="_blank" rel="noreferrer" className="btn btn-primary">Visit your shop</a>
          <Button variant="secondary" onClick={copy}>Copy the address</Button>
          <Link href="/dashboard" className="btn btn-secondary">Go to your dashboard</Link>
        </div>
        {!hasWayToPay(shop, platform) && (
          <Notice tone="warning" title="Nobody can pay yet." action={<Link href="/dashboard/payments" className="btn btn-secondary">Set up payments</Link>}>
            People can look around, but can&apos;t order until you connect Stripe or turn on pay on delivery.
          </Notice>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-7">
      <ul className="flex flex-col divide-y divide-(--line) border-y border-(--line)">
        <Item done label={shop.name} step="name">{address}</Item>
        <Item done={Boolean(shop.logo)} label={shop.logo ? "Logo added" : "No logo yet"} step="look">
          {shop.logo ? `Prices in ${shop.currency}` : `Your name is on the sign instead. Prices in ${shop.currency}`}
        </Item>
        <Item
          done={Boolean(count)}
          label={count === undefined ? "Counting products…" : count ? plural(count, "product") : "No products yet"}
          step="products"
        >
          {count === 0 && "Add at least one before you publish."}
        </Item>
        <Item
          done={hasWayToPay(shop, platform)}
          label={hasWayToPay(shop, platform) ? "Customers can pay" : "No way to pay yet"}
          step="payments"
        >
          {!hasWayToPay(shop, platform) && "You can publish now, but nobody can order until this is set up."}
        </Item>
      </ul>
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button className="min-h-13 px-6 text-lg" disabled={!count} busy={form.busy} onClick={() => publish()}>
          Publish your shop
        </Button>
        <Button variant="secondary" className="min-h-13" onClick={() => openPreview().catch(sayError)}>
          Look around first
        </Button>
      </div>
      {shop.plan === "trialing" && (
        <p className="text-(--muted-ink)">
          Your free trial runs until {formatDate(shop.trial_ends_at)}. After that it&apos;s {platform.price}.
        </p>
      )}
    </div>
  );
};

interface ItemProps {
  done: boolean;
  label: string;
  step: string;
  children?: ReactNode;
}

const Item = ({ done, label, step, children }: ItemProps) => (
  <li className="flex items-start gap-3 py-3">
    {done ? (
      <Check aria-label="Done" className="mt-0.5 size-5 flex-none text-(--leaf)" />
    ) : (
      <CircleAlert aria-label="Not done" className="mt-0.5 size-5 flex-none text-(--muted-ink)" />
    )}
    <div className="min-w-0 flex-1">
      <p className="font-semibold [overflow-wrap:anywhere]">{label}</p>
      {children && <p className="text-[0.9375rem] text-(--muted-ink) [overflow-wrap:anywhere]">{children}</p>}
    </div>
    <Link href={`/start?step=${step}`} className="link">Change</Link>
  </li>
);

export default OpenStep;
