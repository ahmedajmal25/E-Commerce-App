"use client";

import { mayAs, type ManagedShopRef, type Role } from "@/lib/business";
import { request } from "@/lib/platform/request";
import type { ShopSettings } from "@/lib/manage-types";
import { openPreview } from "@/lib/platform/shop";
import type { Platform, User } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ExternalLink, Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import EmailReminder from "../account/EmailReminder";
import SessionGuard from "../account/SessionGuard";
import SignOutButton from "../account/SignOutButton";
import { ShopProvider, useShop } from "../ShopContext";
import LanguagePicker from "../LanguagePicker";
import Badge from "../ui/Badge";
import Dialog from "../ui/Dialog";
import { ToasterProvider, useToaster } from "../ui/Toaster";
import { isCurrent, MAIN_NAV, MORE_GROUPS, type NavItem } from "./nav";
import { CrossBorderNotice, PlanNotice } from "./Notices";
import SuspensionNotice from "../../operations/help/SuspensionNotice";

interface Props {
  user: User;
  platform: Platform;
  shop: ShopSettings;
  shops: ManagedShopRef[];
  role: Role;
  children: ReactNode;
}

const Shell = ({ user, platform, shop: initial, shops, role, children }: Props) => {
  const [shop, setShop] = useState(initial);
  const pathname = usePathname();

  return (
    <ToasterProvider>
      <SessionGuard user={user}>
        <ShopProvider user={user} platform={platform} shop={shop} setShop={setShop} shops={shops} role={role}>
          <div className="min-h-dvh bg-(--ground) lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] print:block! print:bg-white">
            <Sidebar />
            <PhoneBar />
            <main className="mx-auto w-full max-w-5xl px-4 pb-32 pt-6 sm:px-8 lg:pb-16 lg:pt-9 print:max-w-none print:p-0">
              {/* The overview puts it under its heading; the billing page says it itself. */}
              <SuspensionNotice />
              <EmailReminder className="no-print mb-5" />
              {pathname !== "/dashboard" && pathname !== "/dashboard/billing" && <PlanNotice />}
              <CrossBorderNotice />
              {children}
            </main>
            <PhoneTabs />
          </div>
        </ShopProvider>
      </SessionGuard>
    </ToasterProvider>
  );
};

/** For people who work in more than one shop. */
const ShopSwitcher = () => {
  const { shops } = useShop();
  const { sayError } = useToaster();
  const t = useTranslations("business.nav");
  if (shops.length < 2) return null;
  const change = async (id: string) => {
    try {
      await request("manage/shops", "POST", { shop: id });
      // A full load, so that nothing of the other shop stays on screen.
      window.location.assign("/dashboard");
    } catch (error) {
      sayError(error);
    }
  };
  return (
    <select
      aria-label={t("switch")}
      className="control"
      value={shops.find(({ current }) => current)?.id}
      onChange={(event) => void change(event.target.value)}
    >
      {shops.map((shop) => (
        <option key={shop.id} value={shop.id}>{`${shop.name} (${shop.role_label})`}</option>
      ))}
    </select>
  );
};

/** Visits a published shop; before that, opens the owner's preview. */
const ViewShop = ({ className }: { className?: string }) => {
  const { shop, may } = useShop();
  const { sayError } = useToaster();
  const t = useTranslations("platform.nav");
  // Only owners and managers can preview a shop that isn't open yet.
  if (!shop.is_published && !may("manager")) return null;
  const content = (
    <>
      <ExternalLink aria-hidden className="size-5 flex-none" />
      {shop.is_published ? t("view") : t("preview")}
    </>
  );
  return shop.is_published ? (
    <a href={shop.url} target="_blank" rel="noreferrer" className={className}>{content}</a>
  ) : (
    <button type="button" className={cn(className, "cursor-pointer")} onClick={() => openPreview().catch(sayError)}>
      {content}
    </button>
  );
};

const NavLink = ({ item: { href, id, Icon } }: { item: NavItem }) => {
  const t = useTranslations("platform.nav");
  const current = isCurrent(href, usePathname());
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-md px-3 font-medium",
        current ? "bg-(--lemon) font-bold" : "hover:bg-(--tint)"
      )}
    >
      <Icon aria-hidden className="size-5 flex-none" />
      {t(`items.${id}`)}
    </Link>
  );
};

/** Also the way back to the overview. */
const ShopName = ({ className }: { className?: string }) => {
  const { shop } = useShop();
  const t = useTranslations("platform.nav");
  return (
    <div className={cn("min-w-0", className)}>
      <Link href="/dashboard" className="display mb-1 line-clamp-2 text-3xl [overflow-wrap:anywhere] hover:underline" title={shop.name}>
        {shop.name}
      </Link>
      <Badge tone={shop.is_published ? "good" : "plain"}>
        {shop.is_published ? t("published") : t("unpublished")}
      </Badge>
    </div>
  );
};

function useNav() {
  const { role } = useShop();
  const allowed = (items: NavItem[]) => items.filter(({ needs = "helper" }) => mayAs(role, needs));
  return {
    main: allowed(MAIN_NAV),
    more: MORE_GROUPS.map((group) => ({ ...group, items: allowed(group.items) })).filter(({ items }) => items.length),
  };
}

/** The pages beyond the three main ones, under their headings. */
const MoreLinks = () => {
  const t = useTranslations("platform.nav");
  return useNav().more.map((group) => (
    <div key={group.id} role="group" aria-label={t(`groups.${group.id}`)} className="flex flex-col gap-1">
      <p aria-hidden className="px-3 pt-3 text-[0.9375rem] text-(--muted-ink)">{t(`groups.${group.id}`)}</p>
      {group.items.map((item) => <NavLink key={item.href} item={item} />)}
    </div>
  ));
};

const row = "flex min-h-11 w-full items-center gap-3 rounded-md px-3 font-medium hover:bg-(--tint)";

const Sidebar = () => {
  const t = useTranslations("platform.nav");
  const { main } = useNav();
  return (
    <div className="no-print sticky top-0 flex h-dvh flex-col gap-4 overflow-y-auto border-r border-(--line) bg-white px-3 py-6 max-lg:hidden">
      <ShopName className="px-3" />
      <ShopSwitcher />
      <nav aria-label={t("label")} className="flex flex-col gap-1">
        {main.map((item) => <NavLink key={item.href} item={item} />)}
        <MoreLinks />
      </nav>
      <div className="mt-auto flex flex-col gap-1 border-t border-(--line) pt-3">
        <ViewShop className={row} />
        <SignOutButton className={cn(row, "cursor-pointer")} />
        <LanguagePicker />
      </div>
    </div>
  );
};

const PhoneBar = () => (
  <header className="no-print flex items-center justify-between gap-4 border-b border-(--line) bg-white px-4 py-3 lg:hidden">
    <ShopName />
    <ViewShop className="btn btn-secondary flex-none" />
  </header>
);

const PhoneTabs = () => {
  const t = useTranslations("platform.nav");
  const pathname = usePathname();
  const { main } = useNav();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const tab = (current: boolean) =>
    cn(
      "flex min-h-15 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md text-[0.9375rem] font-medium",
      current && "bg-(--lemon) font-bold"
    );

  return (
    <nav aria-label={t("label")} className="no-print fixed inset-x-0 bottom-0 z-30 flex gap-1 border-t border-(--line) bg-white p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:hidden">
      {main.map(({ href, id, Icon }) => {
        const current = isCurrent(href, pathname);
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined} className={tab(current)}>
            <Icon aria-hidden className="size-5" />
            {t(`items.${id}`)}
          </Link>
        );
      })}
      <button
        type="button"
        aria-haspopup="dialog"
        className={tab(!main.some(({ href }) => isCurrent(href, pathname)))}
        onClick={() => setOpen(true)}
      >
        <Menu aria-hidden className="size-5" />
        {t("more")}
      </button>
      <Dialog sheet open={open} onClose={() => setOpen(false)} title={t("more")}>
        <div className="flex flex-col gap-1">
          <ShopSwitcher />
          <MoreLinks />
          <div className="mt-2 flex flex-col gap-2 border-t border-(--line) pt-2">
            <LanguagePicker />
            <SignOutButton className={cn(row, "cursor-pointer")} />
          </div>
        </div>
      </Dialog>
    </nav>
  );
};

export default Shell;
