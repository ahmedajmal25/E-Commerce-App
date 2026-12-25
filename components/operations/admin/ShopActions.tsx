"use client";

import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useTranslations } from "next-intl";
import { useState } from "react";
import Button from "../../platform/ui/Button";
import Dialog, { ConfirmDialog } from "../../platform/ui/Dialog";
import { SelectField, TextArea, TextField } from "../../platform/ui/Field";
import Notice from "../../platform/ui/Notice";
import { useToaster } from "../../platform/ui/Toaster";
import type { AdminShop, Suspension } from "../types";

type Action = "trial" | "complimentary" | "suspend" | "reopen";

interface Props {
  shop: AdminShop;
  onChange: (shop: AdminShop) => void;
}

const ShopActions = ({ shop, onChange }: Props) => {
  const t = useTranslations("operations.actions");
  const [open, setOpen] = useState<Action | null>(null);
  const { say } = useToaster();
  const close = () => setOpen(null);

  const run = async (action: Action, body?: object) => {
    onChange(await request<AdminShop>(`admin/shops/${shop.id}/${action}`, "POST", body));
    say(t("done"));
  };

  const paying = shop.plan === "active" || shop.plan === "past_due";
  return (
    <div className="flex flex-wrap gap-2">
      {!paying && <Button variant="secondary" onClick={() => setOpen("trial")}>{t("trial")}</Button>}
      {shop.plan !== "complimentary" && (
        <Button variant="secondary" onClick={() => setOpen("complimentary")}>{t("complimentary")}</Button>
      )}
      {shop.suspension ? (
        <Button onClick={() => setOpen("reopen")}>{t("reopen")}</Button>
      ) : (
        <Button variant="danger" onClick={() => setOpen("suspend")}>{t("suspend")}</Button>
      )}

      <ConfirmDialog
        open={open === "complimentary"}
        onClose={close}
        title={t("complimentary")}
        description={shop.has_subscription ? t("complimentaryStops") : t("complimentaryText")}
        confirmLabel={t("complimentary")}
        cancelLabel={t("cancel")}
        onConfirm={() => run("complimentary")}
      />
      <ConfirmDialog
        open={open === "reopen"}
        onClose={close}
        title={t("reopen")}
        description={t("reopenText")}
        confirmLabel={t("reopen")}
        cancelLabel={t("cancel")}
        onConfirm={() => run("reopen")}
      />
      <Dialog open={open === "trial"} onClose={close} title={t("trial")} description={t("trialText")}>
        <TrialForm onSave={(body) => run("trial", body).then(close)} />
      </Dialog>
      <Dialog open={open === "suspend"} onClose={close} title={t("suspend")} description={t("suspendText")}>
        <SuspendForm onSave={(body) => run("suspend", body).then(close)} />
      </Dialog>
    </div>
  );
};

const TrialForm = ({ onSave }: { onSave: (body: { last_day: string }) => Promise<void> }) => {
  const t = useTranslations("operations.actions");
  const form = useForm({ last_day: "" });
  return (
    <form onSubmit={form.submit(() => onSave(form.values))} noValidate className="flex flex-col gap-4">
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <TextField type="date" label={t("lastDay")} value={form.values.last_day} onChange={(last_day) => form.set({ last_day })} error={form.fields.last_day} />
      <Button type="submit" busy={form.busy}>{t("save")}</Button>
    </form>
  );
};

const SuspendForm = ({ onSave }: { onSave: (body: { ground: string; reason: string }) => Promise<void> }) => {
  const t = useTranslations("operations.actions");
  const form = useForm<{ ground: Suspension["ground"]; reason: string }>({ ground: "terms", reason: "" });
  return (
    <form onSubmit={form.submit(() => onSave(form.values))} noValidate className="flex flex-col gap-4">
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <SelectField label={t("ground")} value={form.values.ground} onChange={(ground) => form.set({ ground: ground as Suspension["ground"] })}>
        <option value="terms">{t("terms")}</option>
        <option value="illegal">{t("illegal")}</option>
      </SelectField>
      <TextArea label={t("reason")} hint={t("reasonHint")} maxLength={2000} value={form.values.reason} onChange={(reason) => form.set({ reason })} error={form.fields.reason} />
      <Button type="submit" variant="danger" busy={form.busy}>{t("suspend")}</Button>
    </form>
  );
};

export default ShopActions;
