"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import { useSearchParams } from "next/navigation";

const SearchForm = ({ onSearch }: { onSearch?: () => void }) => {
  const query = useSearchParams().get("query") ?? "";
  return (
    <Form
      action="/products"
      role="search"
      onSubmit={onSearch}
      className="flex h-11 items-center rounded-[4px] border border-edge bg-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink"
    >
      <input
        key={query} // Shows the new search after moving between results.
        type="search"
        name="query"
        defaultValue={query}
        maxLength={200}
        placeholder="Search products"
        aria-label="Search products"
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-ink-soft"
      />
      <button aria-label="Search" className="grid size-11 place-items-center">
        <Search className="size-5" aria-hidden />
      </button>
    </Form>
  );
};

export default SearchForm;
