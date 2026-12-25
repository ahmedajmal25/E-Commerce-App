"use client";

import type { ShopSettings } from "@/lib/manage-types";
import { readDraft, saveDraft } from "@/lib/platform/draft";
import { suggestAddress } from "@/lib/platform/paths";
import { isStep, STEPS, type StepId } from "@/lib/platform/steps";
import type { Platform, User } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import SessionGuard from "../account/SessionGuard";
import SignOutButton from "../account/SignOutButton";
import Logo from "../Logo";
import { ShopProvider } from "../ShopContext";
import Shopfront from "../Shopfront";
import { ToasterProvider } from "../ui/Toaster";
import LookStep from "./LookStep";
import NameStep from "./NameStep";
import OpenStep from "./OpenStep";
import PaymentsStep from "./PaymentsStep";
import ProductsStep from "./ProductsStep";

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

  const goTo = (next: StepId) => router.push(`/start?step=${next}`);
  const current = shop ? (step ?? resumeAt) : "name";

  // Skipped steps leave no trace in the shop, so the browser remembers the last one.
  const slug = shop?.slug;
  useEffect(() => {
    if (!slug) return;
    try {
      if (step) return localStorage.setItem(`setup-step:${slug}`, step);
      const last = localStorage.getItem(`setup-step:${slug}`);
      if (isStep(last)) router.replace(`/start?step=${last}`);
    } catch {
      // Without storage they continue at `resumeAt`.
    }
  }, [slug, step, router]);

  const nameStep = (
    <NameStep
      shop={shop}
      host={host}
      sketch={sketch}
      onSketch={change}
      onDone={(saved) => {
        saveDraft(null);
        setShop(saved);
        change({ name: saved.name, accent: saved.accent });
        goTo("look");
      }}
    />
  );

  return (
    <ToasterProvider>
      <SessionGuard user={user}>
        {shop ? (
          <ShopProvider user={user} platform={platform} shop={shop} setShop={setShop}>
            <Frame platform={platform} shop={shop} current={current} sketch={sketch} host={host}>
              {current === "name" && nameStep}
              {current === "look" && <LookStep sketch={sketch} onSketch={change} onDone={() => goTo("products")} />}
              {current === "products" && <ProductsStep onDone={() => goTo("payments")} />}
              {current === "payments" && <PaymentsStep onDone={() => goTo("open")} />}
              {current === "open" && <OpenStep />}
            </Frame>
          </ShopProvider>
        ) : (
          <Frame platform={platform} shop={null} current="name" sketch={sketch} host={host}>
            {nameStep}
          </Frame>
        )}
      </SessionGuard>
    </ToasterProvider>
  );
};

interface FrameProps {
  platform: Platform;
  shop: ShopSettings | null;
  current: StepId;
  sketch: Sketch;
  host: string;
  children: ReactNode;
}

const Frame = ({ platform, shop, current, sketch, host, children }: FrameProps) => {
  const isOpen = shop?.is_published ?? false;
  const step = STEPS.find(({ id }) => id === current) ?? STEPS[0];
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
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(24rem,0.8fr)]">
      <div className="px-5 pb-16 sm:px-10">
        <header className="flex flex-wrap items-center justify-between gap-3 py-4">
          <Link href="/" aria-label={`${platform.name} front page`}><Logo name={platform.name} /></Link>
          <div className="flex items-center">
            {shop && <Link href="/dashboard" className="btn btn-quiet max-sm:px-2.5!">Dashboard</Link>}
            <SignOutButton className="btn btn-quiet max-sm:px-2.5!" />
          </div>
        </header>
        <nav aria-label="Setup steps" className="mx-auto mt-4 max-w-xl">
          <ol className="grid grid-cols-5 gap-1.5">
            {STEPS.map(({ id, label }, i) => {
              const className = cn(
                "block border-t-4 pt-1.5 text-[0.9375rem] leading-tight max-sm:text-[0.8125rem]",
                id === current ? "border-(--aubergine) font-bold" : "border-(--line) text-(--muted-ink)"
              );
              return (
                <li key={id}>
                  {shop && !isOpen ? (
                    <Link href={`/start?step=${id}`} aria-current={id === current ? "step" : undefined} className={cn(className, "min-h-11 hover:border-(--edge) hover:text-(--ink)")}>
                      <span className="max-sm:sr-only">{i + 1} </span>{label}
                    </Link>
                  ) : (
                    <span aria-current={id === current ? "step" : undefined} className={className}>
                      <span className="max-sm:sr-only">{i + 1} </span>{label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        <main className="mx-auto max-w-xl pt-8">
          <h1 ref={heading} tabIndex={-1} className="display mb-7 text-[clamp(2.9rem,9vw,4rem)] outline-none!">
            {isOpen ? `${shop?.name} is open` : step.title}
          </h1>
          {children}
        </main>
      </div>
      <aside
        className={cn(
          "bg-(--lemon) px-7 pt-10 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-end lg:px-10",
          (current === "products" || current === "payments") && "max-lg:hidden"
        )}
      >
        <Shopfront
          {...sketch}
          address={shop ? shop.url.replace(/^https?:\/\//, "") : `${suggestAddress(sketch.name) || "your-shop"}.${host}`}
          isOpen={isOpen}
        />
        <div aria-hidden className="-mx-7 h-5 bg-(--ink) lg:-mx-10" />
      </aside>
    </div>
  );
};

export default SetupFlow;
