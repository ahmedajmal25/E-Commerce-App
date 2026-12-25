import EditProductPage from "@/components/platform/products/EditProductPage";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Product" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  // The key starts a fresh form when going from one option to the next.
  return <EditProductPage key={id} id={id} />;
}
