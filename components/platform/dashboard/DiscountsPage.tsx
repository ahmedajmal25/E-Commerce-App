"use client";

import { useTranslations } from "next-intl";
import { useFormat } from "@/lib/platform/useFormat";
import type { Discount } from "@/lib/manage-types";
import { decimal } from "@/lib/platform/format";
import { request } from "@/lib/platform/request";
import { currencySymbol } from "@/lib/platform/shop";
import { useForm } from "@/lib/platform/useForm";
import { useLoad } from "@/lib/platform/useLoad";
import { useState } from "react";
import { useShop } from "../ShopContext";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Dialog, { ConfirmDialog } from "../ui/Dialog";
import { CheckField, TextField } from "../ui/Field";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

const DiscountsPage = () => {
  const t = useTranslations("platform.discounts");
  const { describe, usage } = useDescribe();
  const { shop } = useShop();
  const { say, sayError } = useToaster();
  const { data, setData, error, reload } = useLoad<Discount[]>("manage/discounts");
  const [editing, setEditing] = useState<Discount | "new" | null>(null);
  const [deleting, setDeleting] = useState<Discount | null>(null);

  const toggle = async (discount: Discount) => {
    try {
      const saved = await request<Discount>(`manage/discounts/${discount.id}`, "PATCH", {
        is_active: !discount.is_active,
      });
      setData((now) => now?.map((item) => (item.id === saved.id ? saved : item)));
      say(t(saved.is_active ? "isOn" : "isOff", { code: saved.code }));
    } catch (error) {
      sayError(error);
    }
  };

  return (
    <>
      <PageHeader title={t("title")}>
        <Button onClick={() => setEditing("new")}>{t("add")}</Button>
      </PageHeader>
      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : (
        <div className="panel">
          {!data ? (
            <LoadingRows />
          ) : !data.length ? (
            <Empty title={t("none")} action={<Button onClick={() => setEditing("new")}>{t("add")}</Button>}>{t("noneText")}</Empty>
          ) : (
            <ul className="divide-y divide-(--line)">
              {data.map((discount) => (
                <li key={discount.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4">
                  <div className="min-w-0 flex-[1_1_14rem]">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-bold [overflow-wrap:anywhere]">{discount.code}</span>
                      <State discount={discount} />
                    </p>
                    <p>{describe(discount, shop.currency)}</p>
                    <p className="text-[0.9375rem] text-(--muted-ink)">{usage(discount)}</p>
                  </div>
                  <div className="-ml-2 flex flex-wrap">
                    <Button variant="quiet" aria-label={t("editName", { code: discount.code })} onClick={() => setEditing(discount)}>{t("edit")}</Button>
                    <Button variant="quiet" aria-label={t(discount.is_active ? "offName" : "onName", { code: discount.code })} onClick={() => toggle(discount)}>{discount.is_active ? t("turnOff") : t("turnOn")}</Button>
                    <Button variant="quiet" aria-label={t("deleteName", { code: discount.code })} onClick={() => setDeleting(discount)}>{t("delete")}</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? t("addTitle") : t("editTitle")}
      >
        {editing && (
          <DiscountForm
            discount={editing === "new" ? undefined : editing}
            currency={shop.currency}
            onSaved={(saved) => {
              say(t("saved", { code: saved.code }));
              setEditing(null);
              void reload();
            }}
          />
        )}
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        danger
        title={t("deleteTitle")}
        description={t("deleteText", { code: deleting?.code ?? "" })}
        confirmLabel={t("deleteConfirm")}
        onConfirm={async () => {
          await request(`manage/discounts/${deleting?.id}`, "DELETE");
          say(t("deleted", { code: deleting?.code ?? "" }));
          void reload();
        }}
      />
    </>
  );
};

function isExpired({ expires_at }: Discount) {
  return expires_at !== null && new Date(expires_at) <= new Date();
}

const State = ({ discount }: { discount: Discount }) => {
  const t = useTranslations("platform.discounts");
  if (!discount.is_active) return <Badge>{t("off")}</Badge>;
  if (isExpired(discount)) return <Badge tone="bad">{t("expired")}</Badge>;
  if (discount.max_uses !== null && discount.used >= discount.max_uses) return <Badge tone="bad">{t("usedUp")}</Badge>;
  return <Badge tone="good">{t("on")}</Badge>;
};

/** What a code is worth and how often it has been used, in words. */
function useDescribe() {
  const t = useTranslations("platform.discounts");
  const { money, date } = useFormat();
  return {
    describe: (discount: Discount, currency: string) => {
      const off =
        discount.kind === "percent"
          ? t("percentOff", { value: Number(discount.value) })
          : t("amountOff", { value: money(discount.value, currency) });
      return Number(discount.minimum_spend) > 0
        ? t("whenSpend", { off, minimum: money(discount.minimum_spend, currency) })
        : t("anyOrder", { off });
    },
    usage: (discount: Discount) => {
      const uses =
        discount.max_uses === null
          ? t("used", { count: discount.used })
          : t("usedOf", { used: discount.used, count: discount.max_uses });
      if (!discount.expires_at) return uses;
      return `${uses}. ${t(isExpired(discount) ? "ended" : "ends", { date: date(discount.expires_at) })}`;
    },
  };
}

function toDateInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

interface FormProps {
  discount?: Discount;
  currency: string;
  onSaved: (discount: Discount) => void;
}

const DiscountForm = ({ discount, currency, onSaved }: FormProps) => {
  const t = useTranslations("platform.discounts");
  const form = useForm({
    code: discount?.code ?? "",
    kind: discount?.kind ?? ("percent" as Discount["kind"]),
    value: discount?.value.replace(/\.00$/, "") ?? "",
    minimum_spend: Number(discount?.minimum_spend) ? (discount?.minimum_spend ?? "") : "",
    max_uses: discount?.max_uses?.toString() ?? "",
    expires_on: toDateInput(discount?.expires_at ?? null),
  });
  const { values, set, fields } = form;
  const isPercent = values.kind === "percent";

  const save = form.submit(async () => {
    const { expires_on, ...rest } = values;
    onSaved(
      await request<Discount>(
        discount ? `manage/discounts/${discount.id}` : "manage/discounts",
        discount ? "PATCH" : "POST",
        {
          ...rest,
          value: decimal(values.value),
          minimum_spend: decimal(values.minimum_spend) || "0",
          max_uses: values.max_uses.trim() || null,
          // The code works until the end of that day, where the owner is.
          expires_at: expires_on ? new Date(`${expires_on}T23:59:59`).toISOString() : null,
        }
      )
    );
  });

  return (
    <form method="post" onSubmit={save} noValidate className="flex flex-col gap-5">
      <TextField
        label={t("code")}
        maxLength={30}
        autoComplete="off"
        autoCapitalize="characters"
        placeholder="SPRING10"
        value={values.code}
        onChange={(code) => set({ code: code.toUpperCase() })}
        error={fields.code}
      />
      <fieldset>
        <legend className="mb-2 font-semibold">{t("takesOff")}</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <CheckField type="radio" name="kind" label={t("percent")} checked={isPercent} onChange={() => set({ kind: "percent" })} />
          <CheckField type="radio" name="kind" label={t("fixed")} checked={!isPercent} onChange={() => set({ kind: "amount" })} />
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label={isPercent ? t("percentage") : t("amount")}
          inputMode="decimal"
          {...(isPercent ? { suffix: "%" } : { prefix: currencySymbol(currency) })}
          value={values.value}
          onChange={(value) => set({ value })}
          error={fields.value}
        />
        <TextField
          label={t("minimum")}
          optional
          inputMode="decimal"
          prefix={currencySymbol(currency)}
          value={values.minimum_spend}
          onChange={(minimum_spend) => set({ minimum_spend })}
          error={fields.minimum_spend}
        />
        <TextField
          label={t("uses")}
          optional
          inputMode="numeric"
          hint={t("usesHint")}
          value={values.max_uses}
          onChange={(max_uses) => set({ max_uses })}
          error={fields.max_uses}
        />
        <TextField
          label={t("lastDay")}
          optional
          type="date"
          value={values.expires_on}
          onChange={(expires_on) => set({ expires_on })}
          error={fields.expires_at}
        />
      </div>
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div><Button type="submit" busy={form.busy}>{discount ? t("saveCode") : t("addCode")}</Button></div>
    </form>
  );
};

export default DiscountsPage;
