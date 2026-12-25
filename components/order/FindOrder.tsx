"use client";

import Button from "@/components/form/Button";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import FormPage from "@/components/form/FormPage";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import { api } from "@/lib/client";
import type { Order } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Props {
  title: string;
  text: string;
  number?: string;
  /** Without it, the order opens on its own page. */
  onFound?: (order: Order) => void;
}

const FindOrder = ({ title, text, number, onFound }: Props) => {
  const t = useTranslations("shop");
  const { user } = useStore();
  const router = useRouter();
  const { busy, error, fields, submit } = useSubmit();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const wanted = String(data.get("number")).trim().replace(/^#/, "");
    submit(async () => {
      const order = await api<Order>(`orders/${encodeURIComponent(wanted)}/lookup`, "POST", {
        email: data.get("email"),
      });
      if (onFound) onFound(order);
      else router.push(`/orders/${order.number}`);
    });
  };

  return (
    <FormPage title={title} text={text} onSubmit={handleSubmit}>
      <Field
        label={t("order.number")}
        name="number"
        defaultValue={number}
        autoComplete="off"
        maxLength={30}
        required
        hint={t("order.numberHint")}
      />
      <Field label={t("common.email")} name="email" type="email" autoComplete="email" required error={fields.email} />
      <FormError>{error}</FormError>
      <Button disabled={busy}>{busy ? t("order.looking") : t("order.find")}</Button>
      {user && (
        <p>{t.rich("order.inAccount", { link: (chunks) => <Link href="/profile" className="link">{chunks}</Link> })}</p>
      )}
    </FormPage>
  );
};

export default FindOrder;
