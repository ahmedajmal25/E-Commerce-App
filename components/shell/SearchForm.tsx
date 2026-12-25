"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import Form from "next/form";
import { useSearchParams } from "next/navigation";
import { useSuggestions } from "./useSuggestions";

const SearchForm = () => {
  const t = useTranslations("shop.shell");
  const query = useSearchParams().get("query") ?? "";
  const { inputProps, close, list } = useSuggestions();
  return (
    <div className="relative">
      <Form
        action="/products"
        role="search"
        onSubmit={close}
        className="flex h-11 items-center rounded-button border border-line bg-wash pr-1 text-ink transition-colors focus-within:border-ink focus-within:bg-white focus-within:outline-1 focus-within:outline-ink hover:border-edge"
      >
        <input
          key={query} // Shows the new search after moving between results.
          type="search"
          name="query"
          defaultValue={query}
          maxLength={200}
          placeholder={t("searchProducts")}
          aria-label={t("searchProducts")}
          className="h-full min-w-0 flex-1 bg-transparent pl-4 text-base outline-none placeholder:text-ink-soft"
          {...inputProps}
        />
        <button aria-label={t("search")} className="grid h-9 w-11 shrink-0 place-items-center rounded-button border border-brand-line bg-brand text-on-brand hover:bg-brand-hover">
          <Search className="size-4.5" aria-hidden />
        </button>
      </Form>
      {list}
    </div>
  );
};

export default SearchForm;
