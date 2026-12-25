import AdminShell from "@/components/operations/admin/AdminShell";
import { getAdminStatus } from "@/lib/platform/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

// The API decides who is staff; to everyone else there is nothing here.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await getAdminStatus())) notFound();
  return <AdminShell>{children}</AdminShell>;
}
