import { buttonStyles } from "@/components/form/buttonStyles";
import SearchForm from "@/components/shell/SearchForm";
import Message from "@/components/store/Message";
import Link from "next/link";
import { Suspense } from "react";

export default function NotFound() {
  return (
    <Message title="We couldn't find that page">
      <title>Page not found</title>
      <p className="max-w-prose text-lg">
        The product may no longer be sold, or the link may be wrong. Search for it, or see everything we have.
      </p>
      <div className="w-full max-w-sm"><Suspense><SearchForm /></Suspense></div>
      <Link href="/products" className={buttonStyles()}>See all products</Link>
    </Message>
  );
}
