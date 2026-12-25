"use client";

import Button from "@/components/form/Button";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import Message from "@/components/store/Message";
import { api } from "@/lib/client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** Stands in for Stripe's page in development. Django refuses it in production. */
const DemoPayment = ({ number }: { number: string }) => {
  const t = useTranslations("shop");
  const router = useRouter();
  const { busy, error, submit } = useSubmit();

  const pay = () =>
    submit(async () => {
      await api(`orders/${number}/demo-payment`, "POST");
      router.push(`/orders/${number}`);
    });

  return (
    <Message title={t("titles.demoPayment")}>
      <p className="max-w-prose text-lg">
        {t("checkout.demoText")}
      </p>
      <Button onClick={pay} disabled={busy}>{busy ? t("common.oneMoment") : t("checkout.demoPay")}</Button>
      <Link href="/cart" className="link">{t("checkout.backToCart")}</Link>
      <FormError>{error}</FormError>
    </Message>
  );
};

export default DemoPayment;
