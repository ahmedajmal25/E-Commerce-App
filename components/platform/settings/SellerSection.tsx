"use client";

import type { Seller, SellerAnswer } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useLoad } from "@/lib/platform/useLoad";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import { useTranslations } from "next-intl";
import { CheckField, TextArea, TextField } from "../ui/Field";
import Notice from "../ui/Notice";
import { LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";
import SettingsSection from "./SettingsSection";

/** Who sells: printed on invoices and in the legal pages. */
const SellerSection = () => {
  const { data, setData, error, reload } = useLoad<SellerAnswer>("manage/seller");
  if (data) return <SellerForm seller={data} onSaved={setData} />;
  return error ? <LoadFailed error={error} onRetry={reload} /> : <div className="panel"><LoadingRows rows={3} /></div>;
};

const TEXTS = [
  "legal_name", "representative", "address", "postal_code", "city", "country", "email", "phone",
  "vat_id", "tax_number", "register_entry",
] as const;
const REQUIRED = ["legal_name", "address", "postal_code", "city", "country", "email", "phone"];

const CHOICES = [...TEXTS, "return_address", "pays_return_shipping"] as const;

/** Only what the form edits, without the warnings that come with it. */
const pick = (seller: SellerAnswer) => Object.fromEntries(CHOICES.map((name) => [name, seller[name]])) as unknown as Seller;

const SellerForm = ({ seller, onSaved }: { seller: SellerAnswer; onSaved: (next: SellerAnswer) => void }) => {
  const t = useTranslations("aftersales.owner");
  const { say } = useToaster();
  const form = useForm(pick(seller));
  const { values, set, fields } = form;
  useUnsavedWarning(form.dirty && !form.busy);
  const save = form.submit(async () => {
    const saved = await request<SellerAnswer>("manage/seller", "PATCH", values);
    onSaved(saved);
    form.reset(pick(saved));
    say(saved.invoices_made ? t("sellerSavedInvoices", { count: saved.invoices_made }) : t("sellerSaved"));
  });

  return (
    <SettingsSection id="seller" title={t("seller")} form={{ ...form, save }}>
      <p>{t("sellerText")}</p>
      {seller.warnings.length > 0 && (
        <Notice tone="warning">
          {seller.warnings.map((warning) => <p key={warning.code}>{warning.message}</p>)}
          {seller.waiting_invoices > 0 && <p>{t("waitingInvoices", { count: seller.waiting_invoices })}</p>}
        </Notice>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        {TEXTS.map((name) => (
          <TextField
            key={name}
            label={t(`fields.${name}`)}
            optional={!REQUIRED.includes(name)}
            maxLength={name === "country" ? 2 : 200}
            value={values[name]}
            onChange={(value) => set({ [name]: name === "country" ? value.toUpperCase() : value })}
            error={fields[name]}
          />
        ))}
      </div>
      <TextArea label={t("fields.return_address")} optional rows={2} value={values.return_address} onChange={(return_address) => set({ return_address })} error={fields.return_address} />
      <CheckField label={t("paysReturn")} checked={values.pays_return_shipping} onChange={(pays_return_shipping) => set({ pays_return_shipping })} />
    </SettingsSection>
  );
};

export default SellerSection;
