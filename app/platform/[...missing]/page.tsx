import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Page not found" };

// Any address without a page of its own gets the platform's "not found".
export default function MissingPage() {
  notFound();
}
