"use client";

import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import Form from "next/form";
import { useSearchParams } from "next/navigation";

const SearchForm = ({ onSearch, className }: { onSearch?: () => void; className?: string }) => {
  const t = useTranslations("shop.shell");
  const query = useSearchParams().get("query") ?? "";
  return (
    <Form
      action="/products"
      role="search"
      onSubmit={onSearch}
      className={cn(
        "flex h-11 items-center rounded-shop border border-edge bg-white text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-current",
        className
      )}
    >
      <input
        key={query} // Shows the new search after moving between results.
        type="search"
        name="query"
        defaultValue={query}
        maxLength={200}
        placeholder={t("searchProducts")}
        aria-label={t("searchProducts")}
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-ink-soft"
      />
      <button aria-label={t("search")} className="grid h-full w-12 shrink-0 place-items-center">
        <Search className="size-5" aria-hidden />
      </button>
    </Form>
  );
};

export default SearchForm;
