"use client";

import { errorMessage } from "@/lib/client";
import { request } from "@/lib/platform/request";
import { useFormat } from "@/lib/platform/useFormat";
import type { List } from "@/lib/platform/useList";
import { useTranslations } from "next-intl";
import { useState } from "react";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { CheckField } from "../ui/Field";
import Notice from "../ui/Notice";

export interface Saved {
  added: number;
  updated: number;
  hidden: number;
}

export function saveList(hideMissing: boolean) {
  return request<Saved>("manage/import/confirm", "POST", { hide_missing: hideMissing });
}

interface Props {
  list: List;
  currency: string;
  onSaved: (saved: Saved) => void;
}

/** What saving the list would change in the shop, and the button that does it. */
const ListSave = ({ list, currency, onSaved }: Props) => {
  const t = useTranslations("platform.list");
  const { money } = useFormat();
  const [hide, setHide] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { draft } = list;
  if (!draft || draft.missing_fields.length) return null;
  const ready = draft.to_add + draft.to_update;

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const saved = await saveList(hide);
      list.clear();
      onSaved(saved);
    } catch (error) {
      setError(errorMessage(error));
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xl font-bold" aria-live="polite">
        {ready ? t("ready", { added: draft.to_add, updated: draft.to_update }) : t("nothingReady")}
      </p>
      {draft.rows.length > 0 && (
        <>
          <div className="max-h-96 overflow-auto rounded-md border border-(--line)">
            <table className="table">
              <caption className="sr-only">{t("readyCaption")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("product")}</th>
                  <th scope="col" className="num">{t("price")}</th>
                  <th scope="col" className="num max-sm:hidden">{t("stock")}</th>
                  <th scope="col">{t("change")}</th>
                </tr>
              </thead>
              <tbody>
                {draft.rows.map((row) => (
                  <tr key={row.line}>
                    <td className="[overflow-wrap:anywhere]">
                      {row.name}
                      {row.option && <span className="text-(--muted-ink)"> ({row.option})</span>}
                    </td>
                    <td className="num">{money(row.price, currency)}</td>
                    <td className="num max-sm:hidden">{row.stock ?? t("asIs")}</td>
                    <td><Badge tone={row.is_new ? "good" : "plain"}>{row.is_new ? t("new") : t("update")}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {ready > draft.rows.length && (
            <p className="text-(--muted-ink)">{t("showing", { shown: draft.rows.length, total: ready })}</p>
          )}
        </>
      )}
      {draft.not_in_list > 0 && (
        <CheckField
          label={t("hideMissing", { count: draft.not_in_list })}
          hint={t("hideMissingHint")}
          checked={hide}
          onChange={setHide}
        />
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div>
        <Button disabled={!ready} busy={busy} onClick={save}>{t("save", { count: ready })}</Button>
      </div>
    </div>
  );
};

export default ListSave;
