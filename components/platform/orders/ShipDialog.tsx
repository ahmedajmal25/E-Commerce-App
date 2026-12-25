"use client";

import type { ManagedOrder } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import { SelectField, TextField } from "../ui/Field";
import Notice from "../ui/Notice";

const LAST_CARRIER = "carrier";

interface Props {
  open: boolean;
  onClose: () => void;
  path: string;
  customer: string;
  onShipped: (order: ManagedOrder) => void;
}

const ShipDialog = ({ open, onClose, path, customer, onShipped }: Props) => {
  const t = useTranslations("platform.ship");
  const { platform } = useShop();
  const form = useForm({ carrier: "", tracking_number: "", tracking_url: "" });
  const { values, set, fields } = form;

  // Most shops use the same carrier every time.
  useEffect(() => {
    try {
      set({ carrier: localStorage.getItem(LAST_CARRIER) ?? "" });
    } catch {
      // They pick it again.
    }
    // Once, on opening the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ship = form.submit(async () => {
    const { carrier, tracking_number, tracking_url } = values;
    onShipped(
      await request<ManagedOrder>(path, "POST", {
        carrier,
        tracking_number,
        // Otherwise the API works the link out from the carrier.
        ...(carrier === "other" ? { tracking_url } : {}),
      })
    );
    try {
      localStorage.setItem(LAST_CARRIER, carrier);
    } catch {
      // Only a convenience.
    }
  });

  return (
    <Dialog open={open} onClose={onClose} title={t("title")} description={t("description", { customer })}>
      <form method="post" onSubmit={ship} noValidate className="flex flex-col gap-5">
        <SelectField label={t("carrier")} optional value={values.carrier} onChange={(carrier) => set({ carrier })} error={fields.carrier}>
          <option value="">{t("choose")}</option>
          {platform.carriers.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
          <option value="other">{t("other")}</option>
        </SelectField>
        <TextField label={t("number")} optional maxLength={100} autoComplete="off" value={values.tracking_number} onChange={(tracking_number) => set({ tracking_number })} error={fields.tracking_number} />
        {values.carrier === "other" && (
          <TextField label={t("link")} optional type="url" maxLength={500} autoComplete="off" placeholder="https://" hint={t("linkHint")} value={values.tracking_url} onChange={(tracking_url) => set({ tracking_url })} error={fields.tracking_url} />
        )}
        {form.error && <Notice tone="error">{form.error}</Notice>}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>{t("notYet")}</Button>
          <Button type="submit" busy={form.busy}>{t("confirm")}</Button>
        </div>
      </form>
    </Dialog>
  );
};

export default ShipDialog;
