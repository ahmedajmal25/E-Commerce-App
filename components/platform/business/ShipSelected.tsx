"use client";

import { request } from "@/lib/platform/request";
import { useTranslations } from "next-intl";
import { useState } from "react";
import Button from "../ui/Button";
import { ConfirmDialog } from "../ui/Dialog";
import { useToaster } from "../ui/Toaster";
import CarrierSelect from "./CarrierSelect";

interface Result {
  shipped: string[];
  failed: { number: string; problem: string }[];
}

const ShipSelected = ({ numbers, onDone }: { numbers: string[]; onDone: () => Promise<void> }) => {
  const t = useTranslations("business.orders");
  const orders = useTranslations("platform.orders");
  const { say, sayError } = useToaster();
  const [open, setOpen] = useState(false);
  const [carrier, setCarrier] = useState("");
  if (!numbers.length) return null;
  return (
    <div className="mb-4">
      <Button onClick={() => setOpen(true)}>{t("shipSelected", { count: numbers.length })}</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("shipSelected", { count: numbers.length })}
        description={
          <>
            <p className="mb-4">{t("shipText")}</p>
            <CarrierSelect label={t("carrier")} value={carrier} onChange={setCarrier} />
          </>
        }
        confirmLabel={t("shipSelected", { count: numbers.length })}
        cancelLabel={orders("notYet")}
        onConfirm={async () => {
          const { shipped, failed } = await request<Result>("manage/orders/ship", "POST", { numbers, carrier });
          if (failed.length) sayError(failed.map((f) => `${f.number}: ${f.problem}`).join(" "));
          else say(t("shipped", { count: shipped.length }));
          await onDone();
        }}
      />
    </div>
  );
};

export default ShipSelected;
