"use client";

import type { ManagedProduct } from "@/lib/manage-types";
import { fullName, money, plural } from "@/lib/platform/format";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { useState } from "react";
import ProductForm from "../products/ProductForm";
import ProductImport from "../products/ProductImport";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

const WAYS = [
  { value: "file", label: "Upload a spreadsheet (CSV)" },
  { value: "hand", label: "Add one by hand" },
] as const;

const ProductsStep = ({ onDone }: { onDone: () => void }) => {
  const { shop } = useShop();
  const { say } = useToaster();
  const { data, error, reload } = useLoad<Page<ManagedProduct>>("manage/products");
  const [way, setWay] = useState<(typeof WAYS)[number]["value"]>("file");
  const [formKey, setFormKey] = useState(0); // A new key empties the form.

  if (error && !data) return <LoadFailed error={error} onRetry={reload} />;
  if (!data) return <LoadingRows rows={4} />;

  return (
    <div className="flex flex-col gap-7">
      {data.count > 0 && (
        <section className="rounded-md bg-(--leaf-soft) p-5">
          <h2 className="text-xl font-bold">
            {plural(data.count, "product")} on the shelf
          </h2>
          <ul className="mt-2">
            {data.results.slice(0, 5).map((product) => (
              <li key={product.id} className="flex justify-between gap-4 py-0.5">
                <span className="[overflow-wrap:anywhere]">
                  {fullName(product)}
                </span>
                <span className="tabular-nums">{money(product.price, shop.currency)}</span>
              </li>
            ))}
          </ul>
          {data.count > 5 && <p className="mt-1 text-(--muted-ink)">and {data.count - 5} more</p>}
          <Button className="mt-4" onClick={onDone}>Continue</Button>
        </section>
      )}

      <fieldset>
        <legend className="mb-2 font-semibold">
          {data.count ? "Add more" : "How do you want to add them?"}
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {WAYS.map(({ value, label }) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-3 rounded-md border-[1.5px] border-(--edge) px-4 py-3 font-semibold has-checked:border-(--ink) has-checked:bg-(--lemon-soft)"
            >
              <input type="radio" name="way" className="mt-0!" checked={way === value} onChange={() => setWay(value)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {way === "file" ? (
        <ProductImport
          currency={shop.currency}
          onImported={(summary) => {
            say(summary);
            void reload();
          }}
        />
      ) : (
        <ProductForm
          key={formKey}
          simple
          currency={shop.currency}
          submitLabel="Add product"
          onSaved={(product) => {
            say(`${product.name} added`);
            setFormKey((key) => key + 1);
            void reload();
          }}
        />
      )}

      {data.count === 0 && (
        <div className="border-t border-(--line) pt-5">
          <Button variant="quiet" className="-ml-2" onClick={onDone}>Skip for now</Button>
          <p className="mt-1 text-[0.9375rem] text-(--muted-ink)">
            You&apos;ll need at least one product before you can publish.
          </p>
        </div>
      )}
    </div>
  );
};

export default ProductsStep;
