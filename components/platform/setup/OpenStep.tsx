"use client";

import type { ManagedProduct, ShopSettings } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { canTakeCards, hasWayToPay, openPreview, publishShop } from "@/lib/platform/shop";
import { useFormat } from "@/lib/platform/useFormat";
import { useForm } from "@/lib/platform/useForm";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";
import EmailReminder from "../account/EmailReminder";
import ProductForm from "../products/ProductForm";
import { useShop } from "../ShopContext";
import StripeConnect from "../StripeConnect";
import Button from "../ui/Button";
import { CheckField } from "../ui/Field";
import Notice from "../ui/Notice";
import { useToaster } from "../ui/Toaster";

const OpenStep = () => {
  const t = useTranslations("platform.setup");
  const { money, date, planPrice } = useFormat();
  const { shop, setShop, platform } = useShop();
  const { say, sayError } = useToaster();
  const products = useLoad<Page<ManagedProduct>>("manage/products");
  const form = useForm({});
  const count = products.data?.count;
  const taxes = useTranslations("aftersales.owner");
  const address = shop.url.replace(/^https?:\/\//, "");
  const canPay = hasWayToPay(shop, platform);

  const publish = form.submit(async () => setShop(await publishShop(true)));

  const setDelivery = async (accepts_pay_on_delivery: boolean) => {
    try {
      setShop(await request<ShopSettings>("manage/shop", "PATCH", { accepts_pay_on_delivery }));
    } catch (error) {
      sayError(error);
    }
  };

  const setSmallBusiness = async (small_business: boolean) => {
    try {
      setShop(await request<ShopSettings>("manage/shop", "PATCH", { small_business }));
    } catch (error) {
      sayError(error);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shop.url);
      say(t("copied"));
    } catch {
      say(shop.url);
    }
  };

  if (shop.is_published) {
    return (
      <div className="flex flex-col items-start gap-6">
        <p className="text-xl leading-snug [overflow-wrap:anywhere]">
          {t.rich("liveText", { address, b: (chunks) => <strong>{chunks}</strong> })}
        </p>
        <div className="flex flex-wrap gap-3">
          <a href={shop.url} target="_blank" rel="noreferrer" className="btn btn-primary">{t("visit")}</a>
          <Button variant="secondary" onClick={copy}>{t("copy")}</Button>
          <Link href="/dashboard" className="btn btn-secondary">{t("goDashboard")}</Link>
        </div>
        {!canPay && <Notice tone="warning" title={t("nobody")}>{t("nobodyText")}</Notice>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-7">
      {count === 0 ? (
        <section className="flex flex-col gap-4">
          <p className="font-semibold">{t("noProducts")}</p>
          <ProductForm
            simple
            currency={shop.currency}
            submitLabel={t("addProduct")}
            onSaved={(product) => {
              say(t("productAdded", { name: product.name }));
              void products.reload();
            }}
          />
          <Link href="/start?step=list" className="link">{t("useList")}</Link>
        </section>
      ) : (
        count !== undefined && <p className="text-xl font-bold">{t("productCount", { count })}</p>
      )}

      <section className="flex flex-col gap-3 border-t border-(--line) pt-5">
        <h2 className="text-xl font-bold">{t("pay")}</h2>
        {platform.demo_payments ? (
          <p>{t("cardsDemo")}</p>
        ) : canTakeCards(shop, platform) ? (
          <p>{t("cardsYes")}</p>
        ) : (
          <>
            <p>{t("cardsNo")}</p>
            <StripeConnect />
          </>
        )}
        <CheckField
          label={t("delivery")}
          hint={t("deliveryHint")}
          checked={shop.accepts_pay_on_delivery}
          onChange={(value) => void setDelivery(value)}
        />
      </section>

      <section className="border-t border-(--line) pt-5">
        <h2 className="text-xl font-bold">{t("shipping")}</h2>
        <p className="mt-1">
          {Number(shop.shipping_fee) ? t("shippingFee", { fee: money(shop.shipping_fee, shop.currency) }) : t("shippingFree")}{" "}
          {t("shippingLater")}
        </p>
      </section>

      {(Number(shop.tax_rate) > 0 || shop.small_business) && (
        <section className="flex flex-col gap-3 border-t border-(--line) pt-5">
          <h2 className="text-xl font-bold">{t("vat")}</h2>
          {!shop.small_business && <p>{t("vatIncluded", { rate: Number(shop.tax_rate) })}</p>}
          <CheckField label={taxes("smallBusiness")} hint={taxes("smallBusinessHint")} checked={shop.small_business} onChange={(value) => void setSmallBusiness(value)} />
        </section>
      )}

      {!canPay && <Notice tone="warning" title={t("nobody")}>{t("nobodyText")}</Notice>}
      <EmailReminder />
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button className="min-h-13 px-6 text-lg" disabled={!count} busy={form.busy} onClick={() => publish()}>
          {canPay ? t("publish") : t("publishNoPay")}
        </Button>
        <Button variant="secondary" className="min-h-13" onClick={() => openPreview().catch(sayError)}>
          {t("lookAround")}
        </Button>
      </div>
      {shop.plan === "trialing" && (
        <p className="text-(--muted-ink)">{t("trial", { date: date(shop.trial_ends_at), price: planPrice(platform) })}</p>
      )}
    </div>
  );
};

export default OpenStep;
