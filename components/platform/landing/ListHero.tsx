"use client";

import { readDraft, saveDraft } from "@/lib/platform/draft";
import { suggestAddress } from "@/lib/platform/paths";
import { useList } from "@/lib/platform/useList";
import type { Platform } from "@/lib/types";
import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import ListReader from "../list/ListReader";
import ShopMock from "../list/ShopMock";
import Shopfront from "../Shopfront";
import SwatchPicker from "../SwatchPicker";
import Button from "../ui/Button";
import { TextField } from "../ui/Field";

interface Props {
  platform: Platform;
  host: string;
  signedIn: boolean;
}

/** Drop in a product list and see your own shop, before signing up. */
const ListHero = ({ platform, host, signedIn }: Props) => {
  const t = useTranslations("platform.landing");
  const setup = useTranslations("platform.setup");
  const { planPrice } = useFormat();
  const router = useRouter();
  const list = useList();
  const [look, setLook] = useState({ name: "", accent: "#1f6f54" });
  useEffect(() => setLook(readDraft()), []);

  const change = (changes: Partial<typeof look>) => {
    const next = { ...look, ...changes };
    setLook(next);
    saveDraft(next);
  };

  const keep = (event: FormEvent) => {
    event.preventDefault();
    router.push(signedIn ? "/start" : "/register");
  };

  const { draft } = list;
  const hasShop = Boolean(draft && !draft.missing_fields.length && draft.rows.length);

  return (
    <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-10 px-5 pt-8 sm:px-8 lg:grid-cols-[1fr_1.15fr]">
      <div className="min-w-0 lg:pb-12">
        <h1 className="display text-[clamp(2.1rem,5.8vw,3.6rem)] leading-[1.02]!">{t("headline")}</h1>
        <p className="mt-5 max-w-lg text-xl leading-snug">{t("intro")}</p>
        <p className="mb-6 mt-3 max-w-lg font-semibold">{t("for")}</p>
        <ListReader list={list} />
      </div>

      {hasShop && draft ? (
        <section aria-label={t("preview")} className="min-w-0 self-start pb-10">
          <ShopMock
            name={look.name}
            accent={look.accent}
            theme={draft.suggested_theme}
            currency={draft.currency ?? "EUR"}
            products={draft.rows}
            categories={draft.categories}
          />
          <form onSubmit={keep} className="mt-4 flex flex-col gap-4 rounded-md bg-white p-5">
            <TextField
              label={t("shopName")}
              maxLength={60}
              autoComplete="off"
              value={look.name}
              onChange={(name) => change({ name })}
            />
            <SwatchPicker label={t("color")} value={look.accent} onChange={(accent) => change({ accent })} />
            <div>
              <Button type="submit" className="min-h-14 w-full px-7 text-xl sm:w-auto">{t("keep")}</Button>
              <p className="mt-2">{t("keepNote", { days: platform.trial_days, price: planPrice(platform) })}</p>
            </div>
          </form>
        </section>
      ) : (
        <div className="self-end px-2.5 sm:px-6">
          <Shopfront
            name={look.name}
            accent={look.accent}
            address={`${suggestAddress(look.name) || setup("exampleAddress")}.${host}`}
            isOpen={false}
          />
        </div>
      )}
    </div>
  );
};

export default ListHero;
