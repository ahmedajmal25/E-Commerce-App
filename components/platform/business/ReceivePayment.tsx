"use client";

import type { ManagedOrder } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { useTranslations } from "next-intl";
import { useState } from "react";
import Button from "../ui/Button";
import { useToaster } from "../ui/Toaster";

const METHODS = ["cash", "terminal", "transfer"] as const;

/** For sales that were to be paid later. */
const ReceivePayment = ({ path, onPaid }: { path: string; onPaid: (order: ManagedOrder) => void }) => {
  const t = useTranslations("business");
  const { say, sayError } = useToaster();
  const [busy, setBusy] = useState(false);

  const paid = async (method: string) => {
    setBusy(true);
    try {
      onPaid(await request<ManagedOrder>(`${path}/paid`, "POST", { method }));
      say(t("orders.paidSaved"));
    } catch (error) {
      sayError(error);
    }
    setBusy(false);
  };

  return (
    <div className="mt-3">
      <p className="font-semibold">{t("orders.paidHow")}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {METHODS.map((method) => (
          <Button key={method} variant="secondary" busy={busy} onClick={() => paid(method)}>{t(`sale.pay_${method}`)}</Button>
        ))}
      </div>
    </div>
  );
};

export default ReceivePayment;
