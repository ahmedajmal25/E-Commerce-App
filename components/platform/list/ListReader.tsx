"use client";

import type { ListDraft } from "@/lib/manage-types";
import type { List } from "@/lib/platform/useList";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type DragEvent } from "react";
import Button from "../ui/Button";
import Notice from "../ui/Notice";
import { LoadingRows } from "../ui/States";

/** Drop in a list, then answer what we couldn't work out from it. */
const ListReader = ({ list }: { list: List }) => {
  const t = useTranslations("platform.list");
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const { draft, error, busy } = list;

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    const file = event.dataTransfer.files[0];
    if (file) void list.upload(file);
  };

  if (draft === undefined) return <LoadingRows rows={3} />;

  return (
    <div className="flex flex-col gap-5">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={`rounded-md border-2 border-dashed bg-white p-5 ${over ? "border-(--ink) bg-(--lemon-soft)!" : "border-(--edge)"}`}
      >
        <input
          ref={input}
          type="file"
          accept=".csv,.tsv,.txt,.xlsx"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void list.upload(file);
            event.target.value = "";
          }}
        />
        {draft ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">{draft.filename}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" busy={busy} onClick={() => input.current?.click()}>{t("another")}</Button>
              <Button variant="quiet" onClick={() => void list.forget()}>{t("remove")}</Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3">
            <p className="text-xl font-bold">{t("drop")}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Button className="min-h-13 px-6 text-lg" busy={busy} onClick={() => input.current?.click()}>
                {t("choose")}
              </Button>
              <Button variant="quiet" onClick={() => void list.useSample()}>{t("trySample")}</Button>
            </div>
            <p className="text-[0.9375rem] text-(--muted-ink)">
              {t("formats")}{" "}
              <a href="/api/manage/import/sample" download className="link">{t("downloadSample")}</a>
            </p>
          </div>
        )}
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {draft && <Questions draft={draft} list={list} />}
    </div>
  );
};

const Questions = ({ draft, list }: { draft: ListDraft; list: List }) => {
  const t = useTranslations("platform.list");
  const id = useId();
  const missing = draft.fields.filter((field) => draft.missing_fields.includes(field.name));
  const hasStock = draft.fields.some((field) => field.name === "stock" && field.column !== null);

  // A column can only be used once, so whoever had it gives it up in the same change.
  const assign = (name: string, column: number | null) => {
    const holder = draft.fields.find((field) => field.column === column && field.name !== name);
    return list.change({
      mapping: { [name]: column, ...(column !== null && holder ? { [holder.name]: null } : {}) },
    });
  };

  return (
    <>
      {missing.map((field) => (
        <fieldset key={field.name} className="rounded-md bg-(--lemon-soft) p-4">
          <legend className="sr-only">{t("whichColumn", { field: field.label })}</legend>
          <p aria-hidden className="mb-3 text-xl font-bold">{t("whichColumn", { field: field.label })}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {draft.columns.map((column) => (
              <button
                key={column.index}
                type="button"
                onClick={() => void assign(field.name, column.index)}
                className="min-w-0 cursor-pointer rounded-md border-[1.5px] border-(--edge) bg-white px-3 py-2 text-left hover:border-(--ink)"
              >
                <span className="block font-bold [overflow-wrap:anywhere]">{column.header}</span>
                <span className="block truncate text-[0.9375rem] text-(--muted-ink)">{column.samples.join(", ")}</span>
              </button>
            ))}
          </div>
        </fieldset>
      ))}

      {!missing.length && !hasStock && (
        <div className="rounded-md bg-(--ground) p-4">
          <label htmlFor={id} className="font-bold">{t("stockQuestion")}</label>
          <p className="mb-2 text-[0.9375rem] text-(--muted-ink)">{t("stockHint")}</p>
          <input
            key={draft.default_stock}
            id={id}
            type="number"
            min={0}
            max={100000}
            defaultValue={draft.default_stock}
            className="control max-w-32"
            onBlur={(event) => {
              const value = Math.min(100000, Math.max(0, Math.floor(Number(event.target.value) || 0)));
              if (value !== draft.default_stock) void list.change({ default_stock: value });
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              event.currentTarget.blur();
            }}
          />
        </div>
      )}

      {draft.problem_count > 0 && (
        <details className="rounded-md bg-(--lemon-soft) px-4 py-3">
          <summary className="cursor-pointer font-bold">{t("problems", { count: draft.problem_count })}</summary>
          <ul className="mt-2 max-h-64 divide-y divide-(--line) overflow-auto">
            {draft.problems.map((row) => (
              <li key={row.line} className="py-2 [overflow-wrap:anywhere]">
                <span className="font-semibold">{t("line", { line: row.line })}</span> {row.name || row.sku}
                <span className="block text-[0.9375rem]">{row.errors.join(" ")}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <details>
        <summary className="cursor-pointer py-1 font-semibold">{t("columns")}</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {draft.fields.map((field) => (
            <label key={field.name} className="flex flex-col gap-1 font-semibold">
              {field.label}
              <select
                className="control font-normal"
                value={field.column ?? ""}
                onChange={(event) =>
                  void assign(field.name, event.target.value === "" ? null : Number(event.target.value))
                }
              >
                <option value="">{t("noColumn")}</option>
                {draft.columns.map((column) => (
                  <option key={column.index} value={column.index}>
                    {column.header}
                    {column.samples[0] ? ` (${column.samples[0]})` : ""}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </details>
    </>
  );
};

export default ListReader;
