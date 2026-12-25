"use client";

import CartGate from "@/components/cart/CartGate";
import DiscountCode from "@/components/cart/DiscountCode";
import { rememberHeldOrder, useCartProblems } from "@/components/cart/heldOrder";
import Totals from "@/components/cart/Totals";
import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { DeliveryEstimate } from "@/components/store/DeliveryCost";
import GuaranteeNotice from "@/components/store/GuaranteeNotice";
import Message, { Loading } from "@/components/store/Message";
import Price from "@/components/store/Price";
import { useStore } from "@/components/store/StoreProvider";
import { api, ApiError } from "@/lib/client";
import type { Cart, CheckoutLegal, PaymentMethod } from "@/lib/types";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import AddressFields from "./AddressFields";
import PaymentChoice from "./PaymentChoice";

const FORM = "checkout";

const CheckoutForm = () => {
  const t = useTranslations("shop");
  const { shop, user, loadError } = useStore();
  if (!shop.payment_methods.length) {
    return (
      <Message title={t("checkout.closed")}>
        <p className="max-w-prose text-lg">
          {shop.is_published ? t("common.notTakingOrders", { shop: shop.name }) : t("checkout.publishFirst")}
        </p>
        <Link href="/products" className={buttonStyles()}>{t("common.seeAllProducts")}</Link>
      </Message>
    );
  }
  // The form fills in the shopper's details, so it has to know who they are first.
  if (user === undefined && !loadError) return <Loading />;
  return <CartGate>{(cart) => <Checkout cart={cart} />}</CartGate>;
};

const Checkout = ({ cart }: { cart: Cart }) => {
  const t = useTranslations("shop");
  const { shop, user, reload } = useStore();
  const [pickup, setPickup] = useState(false);
  const [country, setCountry] = useState(shop.ships_to[0]);
  // The totals for the chosen delivery. `of` says which cart and choice they're for.
  const [quote, setQuote] = useState<{ of: Cart; query: string; cart: Cart }>();
  const [quoteFailed, setQuoteFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const query = pickup ? "pickup=true" : `country=${country}`;
  const current = quote?.of === cart && quote.query === query ? quote.cart : undefined;

  useEffect(() => {
    let stale = false;
    setQuoteFailed(false);
    api<Cart>(`cart?${query}`).then(
      (result) => !stale && setQuote({ of: cart, query, cart: result }),
      () => !stale && setQuoteFailed(true)
    );
    return () => {
      stale = true;
    };
  }, [cart, query, attempt]);
  const { busy, error, fields, submit } = useSubmit();
  const legal = useLegal();
  const problemWith = useCartProblems();
  const [method, setMethod] = useState<PaymentMethod>(shop.payment_methods[0]);
  const [leaving, setLeaving] = useState(false);
  const hasProblems = cart.items.some(problemWith);

  // The browser may bring this page back exactly as it was left.
  useEffect(() => {
    const wake = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setLeaving(false);
      reload();
    };
    window.addEventListener("pageshow", wake);
    return () => window.removeEventListener("pageshow", wake);
  }, [reload]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    delete details.method_of_delivery;
    if (!current) return;
    submit(async () => {
      try {
        const order = await api<{ number: string; url: string }>("checkout", "POST", {
          ...details,
          pickup,
          expected_total: current.total,
        });
        if (method === "card") rememberHeldOrder(order.number);
        setLeaving(true);
        window.location.assign(order.url);
      } catch (error) {
        // Without a field to blame, it's the cart: a new price, or less stock.
        if (error instanceof ApiError && error.status === 400 && !Object.keys(error.fields).length) {
          await reload();
        }
        throw error;
      }
    });
  };

  return (
    <div className="container-shop pt-8 lg:pt-12">
      <h1 className="sign mb-2 text-3xl sm:text-5xl">{t("checkout.title")}</h1>
      <p className="mb-8">
        {user ? (
          <span className="break-all">{t("checkout.signedInAs", { email: user.email })}</span>
        ) : (
          t.rich("checkout.noAccountNeeded", {
            link: (chunks) => <Link href="/login?next=/checkout" className="link">{chunks}</Link>,
          })
        )}
      </p>
      <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[1fr_26rem]">
        <form id={FORM} method="post" onSubmit={handleSubmit} className="space-y-10">
          <AddressFields
            shop={shop}
            user={user ?? null}
            errors={fields}
            pickup={pickup}
            onPickupChange={setPickup}
            country={country}
            onCountryChange={setCountry}
          />
          <PaymentChoice methods={shop.payment_methods} value={method} pickup={pickup} onChange={setMethod} />
          {/* Has to be in plain sight before the order button, not behind a link. */}
          {shop.eu_guarantee && <GuaranteeNotice />}
        </form>

        <aside aria-label={t("titles.order")} className="space-y-6 rounded-card bg-tile p-5 sm:p-7">
          <ul className="space-y-3">
            {cart.items.map((item) => (
              <li key={item.id}>
                <div className="flex justify-between gap-4">
                  <span className="min-w-0 break-words">
                    {item.quantity} × {item.product.name}
                    {item.product.option && `, ${item.product.option}`}
                  </span>
                  <span className="shrink-0"><Price amount={item.subtotal} /></span>
                </div>
                {problemWith(item) && <p className="font-medium text-problem">{problemWith(item)}</p>}
              </li>
            ))}
          </ul>
          <Link href="/cart" className="link inline-block">{t("checkout.changeCart")}</Link>
          <DiscountCode key={cart.discount_code} cart={cart} />
          {current ? (
            <Totals of={current} discountCode={current.discount_code} pickup={pickup} />
          ) : quoteFailed ? (
            <div className="space-y-2">
              <p role="alert" className="text-problem">{t("checkout.quoteFailed")}</p>
              <Button type="button" look="plain" onClick={() => setAttempt(attempt + 1)}>{t("common.tryAgain")}</Button>
            </div>
          ) : (
            <p role="status" className="text-ink-soft">{t("common.loading")}</p>
          )}
          {!pickup && <p className="text-sm text-ink-soft"><DeliveryEstimate shop={shop} /></p>}
          <FormError>{error}</FormError>
          {legal && <Consent legal={legal} />}
          {/* The law wants the button itself to say that ordering costs money. */}
          <Button form={FORM} disabled={busy || leaving || hasProblems || !current || !legal} className="min-h-12 w-full text-lg">
            {busy || leaving ? t("common.oneMoment") : legal?.button}
          </Button>
        </aside>
      </div>
    </div>
  );
};

/** The legal texts for this shop, in the shopper's language. */
function useLegal() {
  const locale = useLocale();
  const [legal, setLegal] = useState<CheckoutLegal>();
  useEffect(() => {
    api<CheckoutLegal>("checkout/legal").then(setLegal, () => setLegal(undefined));
  }, [locale]);
  return legal;
}

const Consent = ({ legal }: { legal: CheckoutLegal }) => (
  <div className="space-y-1 text-sm">
    <p>{legal.consent}</p>
    <p className="flex flex-wrap gap-x-4">
      {legal.links.map(({ kind, title }) => (
        // A new tab, so that the filled-in form stays.
        <a key={kind} href={`/legal/${kind}`} target="_blank" className="link py-1.5">{title}</a>
      ))}
    </p>
  </div>
);

export default CheckoutForm;
