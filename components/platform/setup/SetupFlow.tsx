"use client";

import type { ShopSettings } from "@/lib/manage-types";
import { readDraft, saveDraft } from "@/lib/platform/draft";
import { suggestAddress } from "@/lib/platform/paths";
import { STEPS, type StepId } from "@/lib/platform/steps";
import { useList, type List } from "@/lib/platform/useList";
import type { Platform, User } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import SessionGuard from "../account/SessionGuard";
import SignOutButton from "../account/SignOutButton";
import LanguagePicker from "../LanguagePicker";
import Logo from "../Logo";
import { ShopProvider } from "../ShopContext";
import Shopfront from "../Shopfront";
import { LoadingRows } from "../ui/States";
import { ToasterProvider } from "../ui/Toaster";
import ListStep from "./ListStep";
import LookStep from "./LookStep";
import OpenStep from "./OpenStep";

/** What the drawn shopfront shows, including choices that aren't saved yet. */
export interface Sketch {
  name: string;
  accent: string;
  logo: string | null;
}

interface Props {
  user: User;
  platform: Platform;
  host: string;
  shop: ShopSettings | null;
  /** From the address; undefined when someone comes back without one. */
  step?: StepId;
  /** The first step that still needs doing. */
  resumeAt: StepId;
}

const SetupFlow = ({ user, platform, host, shop: initial, step, resumeAt }: Props) => {
  const router = useRouter();
  const [shop, setShop] = useState(initial);
  const [sketch, setSketch] = useState<Sketch>({
    name: initial?.name ?? "",
    accent: initial?.accent ?? "#1f6f54",
    logo: initial?.logo ?? null,
  });
  const change = useCallback(
    (changes: Partial<Sketch>) => setSketch((current) => ({ ...current, ...changes })),
    []
  );

  // Before there's a shop, what they typed is kept in the browser.
  const isNew = shop === null;
  const hasRead = useRef(false);
  useEffect(() => {
    if (!isNew) return;
    if (hasRead.current) return saveDraft({ name: sketch.name, accent: sketch.accent });
    hasRead.current = true;
    change(readDraft());
  }, [isNew, sketch.name, sketch.accent, change]);

  const wanted = step ?? resumeAt;
  // Nothing to publish before there is a shop.
  const current = !shop && wanted === "open" ? "look" : wanted;
  const goTo = (next: StepId) => router.push(`/start?step=${next}`);
  // Kept here, so that moving between steps doesn't read it again.
  const list = useList();
  const props = { platform, shop, current, sketch, host, currency: shop?.currency ?? list.draft?.currency ?? undefined };

  return (
    <ToasterProvider>
      <SessionGuard user={user}>
        <Frame {...props}>
          {list.draft === undefined ? (
            <LoadingRows rows={4} />
          ) : (
            <Steps
              {...{ user, platform, shop, setShop, sketch, host, list, goTo, current }}
              onSketch={change}
            />
          )}
        </Frame>
      </SessionGuard>
    </ToasterProvider>
  );
};

interface StepsProps {
  user: User;
  platform: Platform;
  shop: ShopSettings | null;
  setShop: (shop: ShopSettings) => void;
  sketch: Sketch;
  onSketch: (changes: Partial<Sketch>) => void;
  host: string;
  list: List;
  goTo: (step: StepId) => void;
  current: StepId;
}

const Steps = ({ user, platform, shop, setShop, sketch, onSketch, host, list, goTo, current }: StepsProps) => {
  const look = (
    <LookStep
      shop={shop}
      platform={platform}
      host={host}
      list={list}
      sketch={sketch}
      onSketch={onSketch}
      onDone={(saved, listFailed) => {
        saveDraft(null);
        setShop(saved);
        goTo(listFailed ? "list" : "open");
      }}
    />
  );
  if (!shop) {
    return current === "look" ? look : <ListStep list={list} shop={null} onDone={() => goTo("look")} />;
  }
  return (
    <ShopProvider user={user} platform={platform} shop={shop} setShop={setShop}>
      {current === "list" && <ListStep list={list} shop={shop} onDone={() => goTo("look")} />}
      {current === "look" && look}
      {current === "open" && <OpenStep />}
    </ShopProvider>
  );
};

interface FrameProps {
  platform: Platform;
  shop: ShopSettings | null;
  current: StepId;
  sketch: Sketch;
  host: string;
  currency?: string;
  children: ReactNode;
}

const Frame = ({ platform, shop, current, sketch, host, currency, children }: FrameProps) => {
  const t = useTranslations("platform.setup");
  const isOpen = shop?.is_published ?? false;
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(current);

  // Moving to another step: start at its top, and tell screen readers.
  useEffect(() => {
    if (shown.current === current) return;
    shown.current = current;
    window.scrollTo(0, 0);
    heading.current?.focus();
  }, [current]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(22rem,0.8fr)]">
      <div className="px-5 pb-16 sm:px-10">
        <header className="flex flex-wrap items-center justify-between gap-3 py-4">
          <Link href="/" aria-label={t("frontPage", { name: platform.name })}><Logo name={platform.name} /></Link>
          <div className="flex flex-wrap items-center gap-1">
            {shop && <Link href="/dashboard" className="btn btn-quiet max-sm:px-2.5!">{t("dashboard")}</Link>}
            <SignOutButton className="btn btn-quiet max-sm:px-2.5!" />
            <LanguagePicker />
          </div>
        </header>
        <nav aria-label={t("nav")} className="mx-auto mt-4 max-w-2xl">
          <ol className="grid grid-cols-3 gap-1.5">
            {STEPS.map((id, i) => {
              const className = cn(
                "block border-t-4 pt-1.5 leading-tight",
                id === current ? "border-(--aubergine) font-bold" : "border-(--line) text-(--muted-ink)"
              );
              const label = `${i + 1} ${t(`steps.${id}.label`)}`;
              return (
                <li key={id}>
                  {!isOpen && (shop || id !== "open") ? (
                    <Link href={`/start?step=${id}`} aria-current={id === current ? "step" : undefined} className={cn(className, "min-h-11 hover:border-(--edge) hover:text-(--ink)")}>
                      {label}
                    </Link>
                  ) : (
                    <span aria-current={id === current ? "step" : undefined} className={className}>{label}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        <main className="mx-auto max-w-2xl pt-8">
          <h1 ref={heading} tabIndex={-1} className="display mb-7 text-[clamp(1.875rem,6vw,2.5rem)] outline-none!">
            {isOpen ? t("isOpen", { name: shop?.name ?? "" }) : t(`steps.${current}.title`)}
          </h1>
          {children}
        </main>
      </div>
      <aside className="bg-(--lemon) px-7 pt-10 max-lg:hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-end lg:px-10">
        <Shopfront
          {...sketch}
          currency={currency}
          address={shop ? shop.url.replace(/^https?:\/\//, "") : `${suggestAddress(sketch.name) || t("exampleAddress")}.${host}`}
          isOpen={isOpen}
        />
        <div aria-hidden className="-mx-7 h-5 bg-(--ink) lg:-mx-10" />
      </aside>
    </div>
  );
};

export default SetupFlow;
