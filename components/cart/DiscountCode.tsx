"use client";

import Button from "@/components/form/Button";
import Field from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import { api } from "@/lib/client";
import type { Cart } from "@/lib/types";
import { useTranslations } from "next-intl";

const DiscountCode = ({ cart }: { cart: Cart }) => {
  const t = useTranslations("shop.cart");
  const { setCart } = useStore();
  const { busy, error, submit } = useSubmit();

  if (cart.discount_code) {
    return (
      <div>
        <p className="flex items-center justify-between gap-4">
          <span>{t.rich("codeUsed", { code: cart.discount_code, b: (chunks) => <strong className="break-all">{chunks}</strong> })}</span>
          <button
            type="button"
            className="link min-h-11"
            disabled={busy}
            onClick={() => submit(async () => setCart(await api<Cart>("cart/discount", "DELETE")))}
          >
            {t("removeCode")}
          </button>
        </p>
        {cart.discount_problem && (
          <p className="text-problem">{cart.discount_problem} {t("notCounted")}</p>
        )}
        <FormError>{error}</FormError>
      </div>
    );
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get("code");
    submit(async () => setCart(await api<Cart>("cart/discount", "POST", { code })));
  };

  return (
    <form method="post" onSubmit={handleSubmit} className="flex items-start gap-3">
      <Field
        label={t("discountCode")}
        name="code"
        autoComplete="off"
        autoCapitalize="characters"
        maxLength={30}
        required
        error={error}
        className="flex-1"
      />
      <Button look="plain" disabled={busy} className="mt-[1.875rem]">{t("apply")}</Button>
    </form>
  );
};

export default DiscountCode;
