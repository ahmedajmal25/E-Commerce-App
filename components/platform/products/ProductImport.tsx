"use client";

import type { ImportPreview } from "@/lib/manage-types";
import { errorMessage } from "@/lib/client";
import { money, plural } from "@/lib/platform/format";
import { request } from "@/lib/platform/request";
import { useRef, useState, type DragEvent } from "react";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Notice from "../ui/Notice";

const MAX_BYTES = 2 * 1024 * 1024; // MAX_BYTES in the API's csv_import.py.

const COLUMNS = [
  ["sku", "Your code for the product. A row with a code you already have updates that product."],
  ["name", "What customers see."],
  ["category", "Made for you if it's new."],
  ["price", "A plain number, like 19.99."],
  ["stock, description, image_url, featured, compare_at_price, group, option", "All optional. A blank cell leaves what's there."],
];

interface Props {
  currency: string;
  onImported: (summary: string) => void;
}

/** Choose a file, look at what it would do, then confirm. */
const ProductImport = ({ currency, onImported }: Props) => {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const run = async (action: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(errorMessage(error));
    }
    running.current = false;
    setBusy(false);
  };

  const check = (file: File | undefined) =>
    file &&
    run(async () => {
      setPreview(null);
      setFileName(file.name);
      if (file.size > MAX_BYTES) {
        setError("The file is larger than 2 MB. Split it into smaller files.");
        return;
      }
      const body = new FormData();
      body.set("file", file);
      setPreview(await request<ImportPreview>("manage/import", "POST", body));
    });

  const confirm = () =>
    run(async () => {
      const { added, updated } = await request<{ added: number; updated: number }>(
        "manage/import/confirm",
        "POST"
      );
      setPreview(null);
      setFileName("");
      onImported(
        [added && `${plural(added, "product")} added`, updated && `${plural(updated, "product")} updated`]
          .filter(Boolean)
          .join(", ")
      );
    });

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    check(event.dataTransfer.files[0]);
  };

  const ready = preview ? preview.to_add + preview.to_update : 0;

  return (
    <div className="flex flex-col gap-6">
      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
        className="flex flex-wrap items-center gap-4 rounded-md border-2 border-dashed border-(--edge) p-5"
      >
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(event) => {
            check(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <Button
          variant={ready ? "secondary" : "primary"}
          busy={busy && !preview}
          onClick={() => input.current?.click()}
        >
          {fileName ? "Choose another file" : "Choose a CSV file"}
        </Button>
        <p className="min-w-0 flex-[1_1_12rem] text-(--muted-ink) [overflow-wrap:anywhere]">
          {fileName || "Or drop it here. Nothing is saved until you've seen a preview."}
        </p>
      </div>

      {error && <Notice tone="error" title="We couldn't use that file.">{error}</Notice>}

      {preview ? (
        <Preview preview={preview} currency={currency} />
      ) : (
        <details>
          <summary className="cursor-pointer py-1 font-semibold">What goes in the file</summary>
          <dl className="mt-3 flex flex-col gap-3">
            {COLUMNS.map(([name, text]) => (
              <div key={name}>
                <dt className="font-semibold">{name}</dt>
                <dd className="text-(--muted-ink)">{text}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {preview && (
          <Button disabled={!ready} busy={busy} onClick={confirm}>
            {ready ? `Save ${plural(ready, "product")}` : "Nothing to save"}
          </Button>
        )}
        <a href="/api/manage/import/sample" download className="btn btn-quiet -ml-3">
          Download a sample file
        </a>
      </div>
    </div>
  );
};

const Preview = ({ preview, currency }: { preview: ImportPreview; currency: string }) => {
  const { to_add, to_update, problem_count, problems, rows } = preview;
  const ready = to_add + to_update;
  return (
    <div className="flex flex-col gap-6" aria-live="polite">
      <p className="text-xl font-semibold">
        {ready
          ? `Ready to save: ${to_add} new, ${to_update} updated.`
          : "None of the lines can be saved yet."}
      </p>

      {problem_count > 0 && (
        <section>
          <Notice tone="warning" title={`${plural(problem_count, "line")} will be left out.`}>
            {ready
              ? "Save the rest now, or fix these in your file and choose it again."
              : "Fix these in your file, then choose it again."}
          </Notice>
          <div className="mt-3 max-h-96 overflow-auto rounded-md border border-(--line)">
            <table className="table">
              <caption className="sr-only">Lines with problems</caption>
              <thead>
                <tr><th scope="col">Line</th><th scope="col">Product</th><th scope="col">What to fix</th></tr>
              </thead>
              <tbody>
                {problems.map((row) => (
                  <tr key={row.line}>
                    <td className="align-top!">{row.line}</td>
                    <td className="align-top! [overflow-wrap:anywhere]">{row.name || row.sku || "No name"}</td>
                    <td className="align-top!">
                      <ul>{row.errors.map((error) => <li key={error}>{error}</li>)}</ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {problem_count > problems.length && (
            <p className="mt-2 text-(--muted-ink)">Showing the first {problems.length}.</p>
          )}
        </section>
      )}

      {rows.length > 0 && (
        <section>
          <div className="max-h-96 overflow-auto rounded-md border border-(--line)">
            <table className="table">
              <caption className="sr-only">Lines that are ready to save</caption>
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col" className="max-sm:hidden">Category</th>
                  <th scope="col" className="num">Price</th>
                  <th scope="col" className="num max-sm:hidden">Stock</th>
                  <th scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.line}>
                    <td className="[overflow-wrap:anywhere]">
                      {row.name}
                      {row.option && <span className="text-(--muted-ink)"> ({row.option})</span>}
                    </td>
                    <td className="max-sm:hidden">{row.category}</td>
                    <td className="num">{money(row.price, currency)}</td>
                    <td className="num max-sm:hidden">{row.stock ?? "As is"}</td>
                    <td><Badge tone={row.is_new ? "good" : "plain"}>{row.is_new ? "New" : "Update"}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {ready > rows.length && (
            <p className="mt-2 text-(--muted-ink)">Showing the first {rows.length} of {ready}.</p>
          )}
        </section>
      )}
    </div>
  );
};

export default ProductImport;
