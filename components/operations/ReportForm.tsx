"use client";

import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useTranslations } from "next-intl";
import { useState } from "react";
import Button from "../platform/ui/Button";
import { CheckField, SelectField, TextArea, TextField } from "../platform/ui/Field";
import Notice from "../platform/ui/Notice";

const KINDS = ["illegal", "counterfeit", "scam", "privacy", "child_safety", "other"] as const;

const ReportForm = ({ shop }: { shop: { name: string; slug: string; url: string } }) => {
  const t = useTranslations("operations.report");
  const kinds = useTranslations("operations.kinds");
  const [sent, setSent] = useState(false);
  const form = useForm({ kind: "scam", page: "", explanation: "", name: "", email: "", in_good_faith: false });
  const { values, set, fields } = form;

  const send = form.submit(async () => {
    await request("report", "POST", { ...values, shop: shop.slug });
    setSent(true);
  });

  if (sent) return <Notice tone="success" title={t("sent")}>{t("sentText")}</Notice>;
  return (
    <form onSubmit={send} noValidate className="flex flex-col gap-4">
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <SelectField label={t("kind")} value={values.kind} onChange={(kind) => set({ kind })} error={fields.kind}>
        {KINDS.map((id) => <option key={id} value={id}>{kinds(id)}</option>)}
      </SelectField>
      <TextArea label={t("explanation")} hint={t("explanationHint")} maxLength={5000} value={values.explanation} onChange={(explanation) => set({ explanation })} error={fields.explanation} />
      <TextField label={t("page")} optional maxLength={500} value={values.page} onChange={(page) => set({ page })} error={fields.page} />
      {values.kind === "child_safety" && <Notice>{t("anonymous")}</Notice>}
      <TextField label={t("name")} autoComplete="name" optional={values.kind === "child_safety"} maxLength={150} value={values.name} onChange={(name) => set({ name })} error={fields.name} />
      <TextField label={t("email")} type="email" autoComplete="email" optional={values.kind === "child_safety"} value={values.email} onChange={(email) => set({ email })} error={fields.email} />
      <CheckField label={t("goodFaith")} hint={fields.in_good_faith} checked={values.in_good_faith} onChange={(in_good_faith) => set({ in_good_faith })} />
      <Button type="submit" busy={form.busy}>{t("send")}</Button>
    </form>
  );
};

export default ReportForm;
