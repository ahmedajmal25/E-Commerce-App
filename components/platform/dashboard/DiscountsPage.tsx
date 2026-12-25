"use client";

import type { Discount } from "@/lib/manage-types";
import { decimal, formatDate, money, plural } from "@/lib/platform/format";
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
      say(saved.is_active ? `${saved.code} is on` : `${saved.code} is off`);
    } catch (error) {
      sayError(error);
    }
  };

  return (
    <>
      <PageHeader title="Discounts">
        <Button onClick={() => setEditing("new")}>Add a code</Button>
      </PageHeader>
      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : (
        <div className="panel">
          {!data ? (
            <LoadingRows />
          ) : !data.length ? (
            <Empty title="No discount codes yet" action={<Button onClick={() => setEditing("new")}>Add a code</Button>}>
              Customers type a code in their cart to get money off. Put one on a flyer, or thank
              people who&apos;ve bought before.
            </Empty>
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
                  <div className="-ml-2 flex">
                    <Button variant="quiet" aria-label={`Edit ${discount.code}`} onClick={() => setEditing(discount)}>Edit</Button>
                    <Button variant="quiet" aria-label={`Turn ${discount.code} ${discount.is_active ? "off" : "on"}`} onClick={() => toggle(discount)}>
                      Turn {discount.is_active ? "off" : "on"}
                    </Button>
                    <Button variant="quiet" aria-label={`Delete ${discount.code}`} onClick={() => setDeleting(discount)}>Delete</Button>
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
        title={editing === "new" ? "Add a discount code" : "Edit discount code"}
      >
        {editing && (
          <DiscountForm
            discount={editing === "new" ? undefined : editing}
            currency={shop.currency}
            onSaved={(saved) => {
              say(`${saved.code} saved`);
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
        title="Delete this code?"
        description={`${deleting?.code} stops working straight away. Orders that used it keep their price.`}
        confirmLabel="Delete code"
        onConfirm={async () => {
          await request(`manage/discounts/${deleting?.id}`, "DELETE");
          say(`${deleting?.code} deleted`);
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
  if (!discount.is_active) return <Badge>Off</Badge>;
  if (isExpired(discount)) return <Badge tone="bad">Expired</Badge>;
  if (discount.max_uses !== null && discount.used >= discount.max_uses) return <Badge tone="bad">Used up</Badge>;
  return <Badge tone="good">On</Badge>;
};

function describe(discount: Discount, currency: string) {
  const off =
    discount.kind === "percent" ? `${discount.value.replace(/\.?0+$/, "")}% off` : `${money(discount.value, currency)} off`;
  return Number(discount.minimum_spend) > 0
    ? `${off} when you spend ${money(discount.minimum_spend, currency)} or more`
    : `${off} any order`;
}

function usage(discount: Discount) {
  const uses = discount.max_uses === null ? `Used ${plural(discount.used, "time")}` : `Used ${discount.used} of ${plural(discount.max_uses, "time")}`;
  if (!discount.expires_at) return uses;
  return `${uses}. ${isExpired(discount) ? "Ended" : "Ends"} ${formatDate(discount.expires_at)}`;
}

/** A moment as the date it falls on here, for <input type="date">. */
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
        label="Code"
        maxLength={30}
        autoComplete="off"
        autoCapitalize="characters"
        placeholder="SPRING10"
        value={values.code}
        onChange={(code) => set({ code: code.toUpperCase() })}
        error={fields.code}
      />
      <fieldset>
        <legend className="mb-2 font-semibold">What it takes off</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <CheckField type="radio" name="kind" label="A percentage" checked={isPercent} onChange={() => set({ kind: "percent" })} />
          <CheckField type="radio" name="kind" label="A fixed amount" checked={!isPercent} onChange={() => set({ kind: "amount" })} />
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label={isPercent ? "Percentage" : "Amount"}
          inputMode="decimal"
          {...(isPercent ? { suffix: "%" } : { prefix: currencySymbol(currency) })}
          value={values.value}
          onChange={(value) => set({ value })}
          error={fields.value}
        />
        <TextField
          label="Minimum spend"
          optional
          inputMode="decimal"
          prefix={currencySymbol(currency)}
          value={values.minimum_spend}
          onChange={(minimum_spend) => set({ minimum_spend })}
          error={fields.minimum_spend}
        />
        <TextField
          label="Total uses"
          optional
          inputMode="numeric"
          hint="Leave blank for no limit."
          value={values.max_uses}
          onChange={(max_uses) => set({ max_uses })}
          error={fields.max_uses}
        />
        <TextField
          label="Last day"
          optional
          type="date"
          value={values.expires_on}
          onChange={(expires_on) => set({ expires_on })}
          error={fields.expires_at}
        />
      </div>
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div><Button type="submit" busy={form.busy}>{discount ? "Save code" : "Add code"}</Button></div>
    </form>
  );
};

export default DiscountsPage;
