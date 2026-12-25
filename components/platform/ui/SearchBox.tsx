"use client";

import { Search } from "lucide-react";
import { useEffect, useState } from "react";

interface Props {
  label: string;
  value: string;
  onSearch: (value: string) => void;
}

/** Searches once typing pauses. */
const SearchBox = ({ label, value, onSearch }: Props) => {
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);

  // The address changed some other way, such as the Back button.
  if (value !== shown) {
    setShown(value);
    if (value !== text.trim()) setText(value);
  }

  useEffect(() => {
    if (text.trim() === value) return;
    const timer = setTimeout(() => onSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text, value, onSearch]);

  return (
    <div className="relative min-w-0 flex-[1_1_15rem] max-sm:basis-full">
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-(--muted-ink)" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="control pl-10"
      />
    </div>
  );
};

export default SearchBox;
