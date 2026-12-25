import type { ShopSettings } from "@/lib/manage-types";
import type { Platform, User } from "@/lib/types";
import Link from "next/link";
import Logo from "../Logo";
import Shopfront from "../Shopfront";
import ShopSketch from "./ShopSketch";

interface Props {
  platform: Platform;
  visitor: User | null;
  /** The visitor's own shop, if they have one. */
  shop: ShopSettings | null;
  host: string;
}

const STEPS = [
  {
    title: "Name it",
    text: "Type a name, get a web address of your own, and add a logo and a color if you have them.",
  },
  {
    title: "Stock it",
    text: "Upload a spreadsheet of products, or add the first one by hand. We point out any line that needs fixing before anything is saved.",
  },
  {
    title: "Say how people pay",
    text: "Take cards through your own Stripe account, cash on delivery, or both. Set what you charge for shipping.",
  },
  {
    title: "Turn the sign to open",
    text: "Look around the shop as a customer would, then publish. You can close it again whenever you like.",
  },
];

const JOBS = [
  ["Orders", "See what needs sending, print a packing slip, add a tracking number. Customers get an email when it ships."],
  ["Stock", "Every sale counts stock down. You see what's running low before it runs out."],
  ["Sizes and colors", "Sell one product in several options, each with its own price and stock."],
  ["Sales and discount codes", "Mark a price down, or hand out a code with an end date and a limit on uses."],
  ["Reviews", "Reply to what customers write, or hide one that breaks your rules."],
  ["Tax", "Add tax at checkout, or show prices with VAT already in them."],
];

const QUESTIONS = [
  ["Who receives the money?", "You do. Card payments go straight to your own Stripe account, and Stripe pays out to your bank. Stripe charges its own fee per payment. Cash on delivery goes from the customer to you."],
  ["What do I need to start?", "An email address, and a name for the shop. A logo, a list of products and a Stripe account can all come later."],
  ["Can I change the web address later?", "No. Customers will save it and share it, so it stays the same once the shop exists. The name, logo and color can change at any time."],
  ["Can I take my data with me?", "Yes. Products and orders both download as spreadsheets."],
];

const Landing = ({ platform, visitor, shop, host }: Props) => {
  const { name, price, trial_days } = platform;

  return (
    <>
      <div className="bg-(--lemon)">
        <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Logo name={name} />
          <nav aria-label="Account" className="flex items-center gap-1">
            {visitor ? (
              <Link href={shop ? "/dashboard" : "/start"} className="btn btn-primary">
                {shop ? "Go to your dashboard" : "Finish your shop"}
              </Link>
            ) : (
              <>
                <a href="#price" className="btn btn-quiet hover:bg-black/8!">Price</a>
                <Link href="/login" className="btn btn-quiet hover:bg-black/8!">Sign in</Link>
              </>
            )}
          </nav>
        </header>
      </div>

      <main>
        {/* Overlaps by a pixel, so that zooming never shows a seam. */}
        <div className="-mt-px bg-(--lemon)">
          {shop ? (
            <section className="mx-auto grid max-w-6xl items-end gap-x-14 gap-y-12 px-5 pt-10 sm:px-8 lg:grid-cols-2">
              <div className="lg:self-center lg:pb-14">
                <h1 className="display text-[clamp(3.6rem,11vw,7rem)] leading-[0.9]!">
                  Welcome back, {visitor?.first_name || visitor?.display_name}
                </h1>
                <p className="mt-5 max-w-md text-xl">
                  {shop.is_published
                    ? "Your shop is published. Its orders and products are in your dashboard."
                    : "Your shop isn't published yet. Everything you've set up so far is saved."}
                </p>
                <Link href="/dashboard" className="btn btn-primary mt-8 min-h-14 px-7 text-xl">
                  Go to your dashboard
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
            <ShopSketch
              host={host}
              signedIn={visitor !== null}
              terms={`Free for ${trial_days} days, no card needed. Then ${price}.`}
            >
              <h1 className="display text-[clamp(4rem,12vw,7.25rem)] leading-[0.88]!">
                Open your shop today
              </h1>
              <p className="mt-5 max-w-md text-xl leading-snug">
                {name} gives you an online shop with its own web address, checkout and order book.
                Setting it up takes about five minutes.
              </p>
            </ShopSketch>
          )}
        </div>
        {/* The pavement the shop stands on. */}
        <div aria-hidden className="h-5 bg-(--ink)" />

        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8" aria-labelledby="how">
          <h2 id="how" className="display text-6xl">How the five minutes go</h2>
          <ol className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <span aria-hidden className="price-card display inline-block px-4 pb-2 pt-1.5 pr-9 text-4xl">{i + 1}</span>
                <h3 className="mt-4 text-xl font-bold">{step.title}</h3>
                <p className="mt-1.5 text-(--muted-ink)">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-(--ground)" aria-labelledby="jobs">
          <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-8 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_2fr]">
            <h2 id="jobs" className="display text-6xl">What you can do behind the counter</h2>
            <dl className="grid gap-x-12 gap-y-7 sm:grid-cols-2">
              {JOBS.map(([title, text]) => (
                <div key={title}>
                  <dt className="text-xl font-bold">{title}</dt>
                  <dd className="mt-1 text-(--muted-ink)">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="price" className="mx-auto grid max-w-6xl scroll-mt-4 items-center gap-x-16 gap-y-12 px-5 py-20 sm:px-8 lg:grid-cols-2" aria-labelledby="price-title">
          <div className="price-card max-w-md px-8 pb-9 pt-10">
            <h2 id="price-title" className="display text-[clamp(4rem,16vw,6.5rem)] leading-[0.85]!">{price}</h2>
            <p className="mt-5 text-xl leading-snug">
              One plan with everything in it. We don&apos;t take a cut of your sales.
            </p>
            <Link href={shop ? "/dashboard/billing" : visitor ? "/start" : "/register"} className="btn btn-primary mt-7 min-h-13 px-6 text-lg">
              {shop ? "See your plan" : `Start your ${trial_days} free days`}
            </Link>
          </div>
          <dl className="flex max-w-lg flex-col gap-6">
            <Term title={`The first ${trial_days} days`}>
              The whole thing is free. We don&apos;t ask for a card, so nothing can be charged by surprise.
            </Term>
            <Term title="When they end">
              If you haven&apos;t subscribed, your shop stays online and people can look around, but they
              can&apos;t order. Your products, orders and settings stay as they are.
            </Term>
            <Term title="When you subscribe">
              Ordering works again straight away. Cancel whenever you like, and the shop goes back to
              being just for looking.
            </Term>
          </dl>
        </section>

        <section className="bg-(--ground)" aria-labelledby="questions">
          <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-8 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_2fr]">
            <h2 id="questions" className="display text-6xl">Before you open</h2>
            <div className="border-t border-(--line)">
              {QUESTIONS.map(([question, answer]) => (
                <details key={question} className="border-b border-(--line)">
                  <summary className="cursor-pointer py-4 text-xl font-bold">{question}</summary>
                  <p className="max-w-prose pb-5 text-(--muted-ink)">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

      </main>
      <footer className="on-dark bg-(--ink) text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10 sm:px-8">
          <p className="display text-4xl">{name}</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href={visitor ? "/dashboard" : "/login"} className="py-2 underline underline-offset-4">
              {visitor ? "Your dashboard" : "Sign in"}
            </Link>
            {!visitor && (
              <Link href="/register" className="py-2 underline underline-offset-4">Create an account</Link>
            )}
          </nav>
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
