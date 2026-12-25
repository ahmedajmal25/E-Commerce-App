"use client";

import { useTranslations } from "next-intl";
import type { ManagedProduct } from "@/lib/manage-types";
import { fullName } from "@/lib/platform/format";
import { request } from "@/lib/platform/request";
import { cn } from "@/lib/utils";
import { useRef, useState } from "react";
import { useToaster } from "../ui/Toaster";

interface Props {
  product: ManagedProduct;
  onSaved: (product: ManagedProduct) => void;
}

/** Change the number in the list; it's saved on Enter or when you move on. */
const StockInput = ({ product, onSaved }: Props) => {
  const t = useTranslations("platform.products");
  const { say, sayError } = useToaster();
  const [text, setText] = useState(String(product.stock));
  const [stored, setStored] = useState(product.stock);
  const [invalid, setInvalid] = useState(false);
  const running = useRef(false);
  const label = fullName(product);

  if (stored !== product.stock) {
    setStored(product.stock);
    setText(String(product.stock));
  }

  const save = async () => {
    const stock = text.trim();
    if (stock === String(product.stock)) return setInvalid(false);
    if (!/^\d{1,9}$/.test(stock)) {
      setInvalid(true);
      return sayError(t("stockInvalid"));
    }
    if (running.current) return;
    running.current = true;
    setInvalid(false);
    try {
      onSaved(await request<ManagedProduct>(`manage/products/${product.id}`, "PATCH", { stock: Number(stock) }));
      say(t("stockSaved", { name: label, stock: Number(stock) }));
    } catch (error) {
      setInvalid(true);
      sayError(error);
    }
    running.current = false;
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={t("stockOf", { name: label })}
      aria-invalid={invalid}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === "Enter") void save();
        if (event.key === "Escape") {
          setText(String(product.stock));
          setInvalid(false);
        }
      }}
      className={cn("control w-18! text-right tabular-nums", product.stock === 0 && "bg-(--tomato-soft)")}
    />
  );
};

export default StockInput;
