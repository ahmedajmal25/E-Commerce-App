"use client";

import CategoryIcon from "@/components/store/CategoryIcon";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import { api } from "@/lib/client";
import type { Category, Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

type Suggested = Pick<Product, "id" | "name" | "slug" | "price" | "compare_at_price" | "unit_price" | "stock" | "image" | "category" | "group">;

interface Answer {
  /** What was asked for. */
  text: string;
  categories: Category[];
  products: Suggested[];
}

/** The list under the search box, as an ARIA combobox. */
export function useSuggestions() {
  const t = useTranslations("shop");
  const id = useId();
  const route = `${usePathname()}?${useSearchParams()}`;
  // Remembers the page it was opened on, so that moving to another one closes it.
  const [openOn, setOpenOn] = useState("");
  const [typed, setTyped] = useState("");
  const [answer, setAnswer] = useState<Answer>();
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);

  const text = typed.trim().replace(/\s+/g, " ");
  const wanted = openOn === route && text.length >= 2;

  // Until the answer for this text arrives, only the rows whose names have it stay.
  const words = text.toLowerCase().split(" ");
  const current = answer?.text === text;

  useEffect(() => {
    if (!wanted || current) return; // Or the highlight would be lost on reopening.
    let outdated = false;
    const timer = setTimeout(async () => {
      try {
        const found = await api<Omit<Answer, "text">>(`suggestions?${new URLSearchParams({ query: text })}`);
        if (outdated) return;
        setAnswer({ text, ...found });
        setActive(-1);
      } catch {
        // Enter still searches, so there is nothing to report.
      }
    }, 200);
    return () => {
      outdated = true;
      clearTimeout(timer);
    };
  }, [text, wanted, current]);

  const fits = ({ name }: { name: string }) => current || words.every((word) => name.toLowerCase().includes(word));
  const categories = wanted ? (answer?.categories.filter(fits) ?? []) : [];
  const products = wanted ? (answer?.products.filter(fits) ?? []) : [];
  const count = categories.length + products.length;
  const nothing = wanted && current && !count;
  const rows = count ? count + 1 : 0; // The last row leads to all results.
  const open = rows > 0;
  const optionId = (index: number) => `${id}-${index}`;

  // Keeps the list above the on-screen keyboard, which covers the page without resizing it.
  useEffect(() => {
    const view = window.visualViewport;
    if (!open || !view) return;
    const fit = () => {
      const list = box.current;
      if (!list) return;
      const room = view.offsetTop + view.height - list.getBoundingClientRect().top - 8;
      list.style.maxHeight = `${Math.max(room, 132)}px`;
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    window.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
      window.removeEventListener("scroll", fit);
    };
  }, [open, rows]);

  useEffect(() => {
    document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, id]);

  const close = () => {
    setOpenOn("");
    setActive(-1);
  };

  const show = (value: string) => {
    setTyped(value);
    setOpenOn(route);
    setActive(-1);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const { key } = event;
    const step = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
    if (step) {
      event.preventDefault();
      if (!open) return show(event.currentTarget.value);
      // Past either end is the box itself (-1).
      setActive(((active + 1 + step + rows + 1) % (rows + 1)) - 1);
    } else if ((key === "Home" || key === "End") && open && active >= 0) {
      event.preventDefault();
      setActive(key === "Home" ? 0 : rows - 1);
    } else if (key === "Enter" && open && active >= 0) {
      event.preventDefault();
      document.getElementById(optionId(active))?.click();
    } else if (key === "Escape" && (open || nothing)) {
      event.preventDefault(); // Or the browser empties the box as well.
      close();
    }
  };

  /** What every row has, as the nth of them. */
  const option = (index: number, href: string) => ({
    href,
    id: optionId(index),
    role: "option",
    tabIndex: -1,
    "aria-selected": index === active,
    prefetch: false,
    onMouseMove: () => setActive(index),
    onClick: (event: React.MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return; // Opens elsewhere.
      close();
      (document.activeElement as HTMLElement | null)?.blur(); // Puts the keyboard away.
    },
    className: cn(
      "flex min-h-11 items-center gap-3 px-3 py-1.5 outline-none",
      index === active && "bg-wash shadow-[inset_3px_0_0_var(--brand-edge)]"
    ),
  });

  const marked = (name: string) => {
    const found = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    // The parts between the matches come at even places, the matches at odd ones.
    return name.split(new RegExp(`(${found})`, "gi")).map((part, index) =>
      index % 2 ? <mark key={index} className="bg-transparent font-bold text-brand-text">{part}</mark> : part
    );
  };

  const inputProps = {
    role: "combobox",
    autoComplete: "off",
    "aria-autocomplete": "list" as const,
    "aria-expanded": open,
    "aria-controls": `${id}-list`,
    "aria-activedescendant": open && active >= 0 ? optionId(active) : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => show(event.target.value),
    onFocus: (event: React.FocusEvent<HTMLInputElement>) => show(event.target.value),
    onClick: (event: React.MouseEvent<HTMLInputElement>) => {
      if (openOn !== route) show(event.currentTarget.value);
    },
    onBlur: close,
    onKeyDown,
  };

  const list = (
    <>
      <div
        ref={box}
        // The box keeps the focus while the list is clicked or its scrollbar dragged.
        onMouseDown={(event) => event.preventDefault()}
        className={cn(
          "absolute inset-x-0 top-full z-50 mt-1.5 max-h-[60dvh] overflow-y-auto overscroll-contain rounded-shop border border-line bg-white text-left text-base font-normal text-ink shadow-xl lg:min-w-96",
          !open && !nothing && "hidden"
        )}
      >
        {nothing && <p className="px-3 py-3 text-ink-soft wrap-anywhere">{t("search.none", { query: text })}</p>}
        <div role="listbox" id={`${id}-list`} aria-label={t("search.list")}>
          {categories.length > 0 && (
            <div role="group" aria-label={t("search.categories")} className="border-b border-line py-1">
              {categories.map((category, index) => (
                <Link key={category.id} {...option(index, `/categories/${category.slug}`)}>
                  <span className="grid w-11 shrink-0 place-items-center">
                    <CategoryIcon icon={category.icon} className="size-5 text-brand-edge" />
                  </span>
                  <span className="min-w-0 wrap-anywhere">{marked(category.name)}</span>
                </Link>
              ))}
            </div>
          )}
          {products.length > 0 && (
            <div role="group" aria-label={t("search.products")} className="py-1">
              {products.map((product, index) => (
                <Link key={product.id} {...option(categories.length + index, `/products/${product.slug}`)}>
                  <span className="relative size-11 shrink-0 overflow-hidden rounded-shop">
                    <ProductImage src={product.image} alt="" icon={product.category.icon} sizes="44px" />
                  </span>
                  <span className="min-w-0 flex-1 leading-snug wrap-anywhere">
                    {marked(product.name)}
                    {/* A group's other options may still be there. */}
                    {product.stock === 0 && !product.group && <span className="block text-sm text-ink-soft">{t("common.soldOut")}</span>}
                  </span>
                  <span className="shrink-0 text-right text-[0.9375rem] leading-snug [&>span]:justify-end">
                    <ProductPrice product={product} />
                  </span>
                </Link>
              ))}
            </div>
          )}
          {open && (
            <Link {...option(count, `/products?${new URLSearchParams({ query: text })}`)}>
              <span className="min-w-0 py-1 font-semibold text-brand-text wrap-anywhere">{t("search.seeAll", { query: text })}</span>
            </Link>
          )}
        </div>
      </div>
      <p role="status" className="sr-only">
        {nothing ? t("search.none", { query: text }) : open && current ? t("search.count", { count }) : ""}
      </p>
    </>
  );

  return { inputProps, close, list };
}
