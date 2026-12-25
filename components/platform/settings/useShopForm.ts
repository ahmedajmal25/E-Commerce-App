"use client";

import type { ShopSettings } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import { useTranslations } from "next-intl";
import { useShop } from "../ShopContext";
import { useToaster } from "../ui/Toaster";

/**
 * A form for some of the shop's settings. `pick` reads them from the shop and
 * `toBody` turns them into what the API wants, when that differs.
 */
export function useShopForm<T extends object>(
  pick: (shop: ShopSettings) => T,
  toBody: (values: T) => object = (values) => values
) {
  const { shop, setShop } = useShop();
  const { say } = useToaster();
  const t = useTranslations("platform.settings");
  const form = useForm(pick(shop));
  useUnsavedWarning(form.dirty && !form.busy);

  const save = form.submit(async () => {
    const saved = await request<ShopSettings>("manage/shop", "PATCH", toBody(form.values));
    setShop(saved);
    form.reset(pick(saved));
    say(t("saved"));
  });
  return { ...form, save };
}
