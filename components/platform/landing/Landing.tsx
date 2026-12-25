import type { ShopSettings } from "@/lib/manage-types";
import type { Platform, User } from "@/lib/types";
import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import OperatorLinks from "../legal/OperatorLinks";
import Link from "next/link";
import Logo from "../Logo";
import Shopfront from "../Shopfront";
import LanguagePicker from "../LanguagePicker";
import ListHero from "./ListHero";

interface Props {
  platform: Platform;
  visitor: User | null;
  /** The visitor's own shop, if they have one. */
  shop: ShopSettings | null;
  host: string;
}

const STEPS = ["list", "look", "publish"] as const;
const JOBS = ["orders", "update", "options", "codes", "delivery", "tax"] as const;
const QUESTIONS = ["list", "none", "money", "address", "data"] as const;

const Landing = ({ platform, visitor, shop, host }: Props) => {
  const t = useTranslations("platform.landing");
  const { planPrice } = useFormat();
  const { name, trial_days: days } = platform;
  const price = planPrice(platform);

  return (
    <>
      <div className="bg-(--lemon)">
        <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Logo name={name} />
          <nav aria-label={t("account")} className="flex flex-wrap items-center gap-1">
            {visitor ? (
              <Link href={shop ? "/dashboard" : "/start"} className="btn btn-primary">
                {shop ? t("dashboard") : t("finish")}
              </Link>
            ) : (
              <>
                <a href="#price" className="btn btn-quiet hover:bg-black/8!">{t("price")}</a>
                <Link href="/login" className="btn btn-quiet hover:bg-black/8!">{t("signIn")}</Link>
              </>
            )}
            <LanguagePicker className="ml-1" />
          </nav>
        </header>
      </div>

      <main>
        {/* Overlaps by a pixel, so that zooming never shows a seam. */}
        <div className="-mt-px bg-(--lemon)">
          {shop ? (
            <section className="mx-auto grid max-w-6xl items-end gap-x-14 gap-y-12 px-5 pt-10 sm:px-8 lg:grid-cols-2">
              <div className="lg:self-center lg:pb-14">
                <h1 className="display text-[clamp(2.2rem,7vw,4.25rem)] leading-[1.02]!">
                  {t("welcome", { name: visitor?.first_name || visitor?.display_name || "" })}
                </h1>
                <p className="mt-5 max-w-md text-xl">
                  {shop.is_published ? t("published") : t("unpublished")}
                </p>
                <Link href="/dashboard" className="btn btn-primary mt-8 min-h-14 px-7 text-xl">
                  {t("dashboard")}
                </Link>
              </div>
              <Shopfront
                name={shop.name}
                accent={shop.accent}
                logo={shop.logo}
                address={shop.url.replace(/^https?:\/\//, "")}
                isOpen={shop.is_published}
              />
            </section>
          ) : (
            <ListHero platform={platform} host={host} signedIn={visitor !== null} />
          )}
        </div>
        {/* The pavement the shop stands on. */}
        <div aria-hidden className="h-5 bg-(--ink)" />

        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8" aria-labelledby="how">
          <h2 id="how" className="display text-6xl">{t("howTitle")}</h2>
          <ol className="mt-10 grid gap-x-10 gap-y-9 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step}>
                <span aria-hidden className="price-card display inline-block px-4 pb-2 pt-1.5 pr-9 text-4xl">{i + 1}</span>
                <h3 className="mt-4 text-xl font-bold">{t(`steps.${step}.title`)}</h3>
                <p className="mt-1.5 text-(--muted-ink)">{t(`steps.${step}.text`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-(--ground)" aria-labelledby="jobs">
          <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-8 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_2fr]">
            <h2 id="jobs" className="display text-6xl">{t("jobsTitle")}</h2>
            <dl className="grid gap-x-12 gap-y-7 sm:grid-cols-2">
              {JOBS.map((job) => (
                <div key={job}>
                  <dt className="text-xl font-bold">{t(`jobs.${job}.title`)}</dt>
                  <dd className="mt-1 text-(--muted-ink)">{t(`jobs.${job}.text`)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="price" className="mx-auto grid max-w-6xl scroll-mt-4 items-center gap-x-16 gap-y-12 px-5 py-20 sm:px-8 lg:grid-cols-2" aria-labelledby="price-title">
          <div className="price-card max-w-md px-8 pb-9 pt-10">
            <h2 id="price-title" className="display text-[clamp(2.2rem,8vw,3.5rem)] leading-[1.02]!">{t("onePrice", { price })}</h2>
            <p className="mt-5 text-xl leading-snug">{t("onePriceText")}</p>
            <Link href={shop ? "/dashboard/billing" : visitor ? "/start" : "/register"} className="btn btn-primary mt-7 min-h-13 px-6 text-lg">
              {shop ? t("seePlan") : t("start", { days })}
            </Link>
          </div>
          <dl className="flex max-w-lg flex-col gap-6">
            <Term title={t("firstDays", { days })}>{t("firstDaysText")}</Term>
            <Term title={t("after")}>{t("afterText")}</Term>
            <Term title={t("subscribed")}>{t("subscribedText")}</Term>
          </dl>
        </section>

        <section className="bg-(--ground)" aria-labelledby="questions">
          <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-8 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_2fr]">
            <h2 id="questions" className="display text-6xl">{t("questionsTitle")}</h2>
            <div className="border-t border-(--line)">
              {QUESTIONS.map((id) => (
                <details key={id} className="border-b border-(--line)">
                  <summary className="cursor-pointer py-4 text-xl font-bold">{t(`questions.${id}.q`)}</summary>
                  <p className="max-w-prose pb-5 text-(--muted-ink)">{t(`questions.${id}.a`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

      </main>
      <footer className="on-dark bg-(--ink) text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10 sm:px-8">
          <p className="display text-4xl">{name}</p>
          <nav aria-label={t("footer")} className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href={visitor ? "/dashboard" : "/login"} className="py-2 underline underline-offset-4">
              {visitor ? t("yourDashboard") : t("signIn")}
            </Link>
            {!visitor && (
              <Link href="/register" className="py-2 underline underline-offset-4">{t("create")}</Link>
            )}
          </nav>
          <OperatorLinks className="w-full" />
        </div>
      </footer>
    </>
  );
};

const Term = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-xl font-bold">{title}</dt>
    <dd className="mt-1 text-(--muted-ink)">{children}</dd>
  </div>
);

export default Landing;
