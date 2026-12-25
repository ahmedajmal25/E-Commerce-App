"use client";

import { useFilters } from "@/lib/platform/useFilters";
import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback } from "react";
import { useSearchParams } from "next/navigation";
import PageHeader from "../../platform/ui/PageHeader";
import SearchBox from "../../platform/ui/SearchBox";
import Paged from "../Paged";
import type { ShopRow } from "../types";
import PlanBadges from "./PlanBadges";

const PLANS = ["trialing", "active", "past_due", "cancelled", "complimentary"] as const;
const STATES = ["published", "unpublished", "suspended"] as const;

const ShopsPage = () => {
  const t = useTranslations("operations.shops");
  const { date } = useFormat();
  const params = useSearchParams();
  const { query, setFilters } = useFilters();
  const plan = params.get("plan") ?? "";
  const state = params.get("state") ?? "";
  const search = useCallback((value: string) => setFilters({ query: value }), [setFilters]);

  return (
    <>
      <PageHeader title={t("title")} />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchBox label={t("search")} value={query} onSearch={search} />
        <select aria-label={t("plan")} className="control w-auto!" value={plan} onChange={(event) => setFilters({ plan: event.target.value })}>
          <option value="">{t("anyPlan")}</option>
          {PLANS.map((id) => <option key={id} value={id}>{t(`plans.${id}`)}</option>)}
        </select>
        <select aria-label={t("state")} className="control w-auto!" value={state} onChange={(event) => setFilters({ state: event.target.value })}>
          <option value="">{t("anyState")}</option>
          {STATES.map((id) => <option key={id} value={id}>{t(id)}</option>)}
        </select>
      </div>
      <Paged<ShopRow> path={`admin/shops?${new URLSearchParams({ query, plan, state })}`} empty={t("none")}>
        {(shops) => (
          <ul className="divide-y divide-(--line)">
            {shops.map((shop) => (
              <li key={shop.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
                <div className="min-w-0">
                  <Link href={`/admin/shops/${shop.id}`} className="link [overflow-wrap:anywhere]">{shop.name}</Link>
                  <p className="text-[0.9375rem] text-(--muted-ink) [overflow-wrap:anywhere]">
                    {shop.slug}, {shop.owner_email || t("noOwner")}, {t("since", { date: date(shop.created_at) })}
                  </p>
                </div>
                <PlanBadges shop={shop} />
              </li>
            ))}
          </ul>
        )}
      </Paged>
    </>
  );
};

export default ShopsPage;
