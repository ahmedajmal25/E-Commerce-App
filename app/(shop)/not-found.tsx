import { buttonStyles } from "@/components/form/buttonStyles";
import SearchForm from "@/components/shell/SearchForm";
import SwingTag from "@/components/store/SwingTag";
import Link from "next/link";
import { Suspense } from "react";

export default function NotFound() {
  return (
    <SwingTag title="We can’t find that page">
      <title>Page not found</title>
      <p className="max-w-prose text-lg">
        The product may no longer be sold, or the link may be wrong.
      </p>
      <div className="w-full max-w-md"><Suspense><SearchForm /></Suspense></div>
      <Link href="/products" className={buttonStyles()}>See all products</Link>
    </SwingTag>
  );
}
