"use client";

import { useLoad } from "@/lib/platform/useLoad";
import { useFormat } from "@/lib/platform/useFormat";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import SignOutButton from "../../platform/account/SignOutButton";
import LanguagePicker from "../../platform/LanguagePicker";
import Notice from "../../platform/ui/Notice";
import { ToasterProvider } from "../../platform/ui/Toaster";
import type { AdminStatus } from "../types";

const PAGES = [
  { href: "/admin", id: "overview" },
  { href: "/admin/shops", id: "shops" },
  { href: "/admin/help", id: "help" },
  { href: "/admin/reports", id: "reports" },
  { href: "/admin/log", id: "log" },
] as const;

const AdminShell = ({ children }: { children: ReactNode }) => {
  const t = useTranslations("operations.admin");
  const pathname = usePathname();
  const { dateTime } = useFormat();
  // Read again on every page, so the numbers follow what was just done.
  const { data } = useLoad<AdminStatus>(`admin/status?at=${encodeURIComponent(pathname)}`);
  const waiting = { help: data?.waiting_questions, reports: data?.open_reports, overview: 0, shops: 0, log: 0 };

  return (
    <ToasterProvider>
      <div className="min-h-dvh bg-(--ground)">
        <header className="border-b border-(--line) bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-8">
            <p className="display text-3xl">{t("title", { name: data?.platform ?? "" })}</p>
            <div className="flex flex-wrap items-center gap-2">
              <LanguagePicker />
              <SignOutButton className="btn btn-quiet" />
            </div>
          </div>
          <nav aria-label={t("title", { name: data?.platform ?? "" })} className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 pb-2 sm:px-8">
            {PAGES.map(({ href, id }) => {
              const current = href === "/admin" ? pathname === href : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={cn("flex min-h-11 items-center gap-2 rounded-md px-3 font-medium", current ? "bg-(--lemon) font-bold" : "hover:bg-(--tint)")}
                >
                  {t(id)}
                  {!!waiting[id] && (
                    <span className="rounded-full bg-(--ink) px-2 text-[0.9375rem] leading-6 text-white">{waiting[id]}</span>
                  )}
                </Link>
              );
            })}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-8">
          {data?.jobs.late && (
            <Notice tone="error" className="mb-5" title={t("jobsLate")}>
              {data.jobs.last_success ? t("jobsLast", { when: dateTime(data.jobs.last_success) }) : t("jobsNever")}
              {data.jobs.last_error && ` ${t("jobsError", { error: data.jobs.last_error })}`}
            </Notice>
          )}
          {children}
        </main>
      </div>
    </ToasterProvider>
  );
};

export default AdminShell;
