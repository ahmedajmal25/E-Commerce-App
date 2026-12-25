import { useTranslations } from "next-intl";
import { useFormat } from "@/lib/platform/useFormat";
import { readableOn } from "@/lib/platform/draft";
import type { CSSProperties } from "react";

interface Props {
  name: string;
  accent: string;
  /** The address painted under the window. */
  address: string;
  isOpen: boolean;
  logo?: string | null;
  /** For the price cards in the window. */
  currency?: string;
}

const STRIPES = 9;

/** A shop seen from the street: lettered sign, awning, window and door. */
const Shopfront = ({ name, accent, address, isOpen, logo, currency = "EUR" }: Props) => {
  const t = useTranslations("platform.front");
  const sign = name.trim() || t("yourName");
  // Heavy letters are about 0.62em wide; long names wrap onto two lines.
  const perLine = Math.max(9, sign.length > 20 ? Math.ceil(sign.length * 0.62) : sign.length);
  const style = { "--paint": accent, "--lettering": readableOn(accent) } as CSSProperties;

  return (
    <div className="shopfront" style={style} role="img" aria-label={t(isOpen ? "labelOpen" : "labelClosed", { name: sign })}>
      <div aria-hidden>
        <div className="fascia">
          <div className="flex max-w-full items-center justify-center gap-3">
            {logo && (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview or a file from Django
              <img src={logo} alt="" className="size-14 flex-none rounded-sm bg-white object-contain p-1" />
            )}
            <span
              className="display"
              style={{ fontSize: `min(${sign.length > 20 ? 2 : 3.4}rem, ${((logo ? 118 : 138) / perLine).toFixed(1)}cqi)` }}
            >
              {sign}
            </span>
          </div>
        </div>
        <svg className="awning" viewBox={`0 0 ${STRIPES * 60} 62`}>
          {Array.from({ length: STRIPES }, (_, i) => (
            <path
              key={i}
              d={`M${i * 60} 0h60v36a30 24 0 0 1-60 0z`}
              fill={i % 2 ? "#ffffff" : "var(--paint)"}
            />
          ))}
        </svg>
        <div className="shop-body">
          <div className="pane px-2 pt-6 sm:px-4">
            <Goods currency={currency} />
          </div>
          <div className="pane relative grid content-start justify-items-center border-b-0 pt-7">
            <div className="absolute top-3 h-4 w-8 border-x-0 border-t-2 border-(--ink)" />
            <div className="door-sign relative h-11 w-[84%] max-w-20" data-open={isOpen}>
              <span className="display bg-white text-[clamp(0.5625rem,3.1cqi,0.9375rem)] text-(--ink)">{t("closed")}</span>
              <span className="display border-(--ink)! bg-(--lemon) text-[clamp(0.5625rem,3.1cqi,0.9375rem)] text-(--ink)">{t("open")}</span>
            </div>
            <div className="absolute right-1.5 top-[58%] h-12 w-1.5 rounded-full bg-(--ink)" />
          </div>
        </div>
        <div
          className="px-4 py-2.5 text-center font-semibold [overflow-wrap:anywhere]"
          style={{ background: "color-mix(in srgb, var(--paint) 82%, #000)", color: "#fff" }}
        >
          {address}
        </div>
      </div>
    </div>
  );
};

/** Two shelves of things a small shop might sell, with price cards on the edge. */
const Goods = ({ currency }: { currency: string }) => {
  const { locale } = useFormat();
  const price = (amount: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  return (
  <svg viewBox="0 0 320 214" className="block w-full">
    <g fill="var(--paint)">
      {/* Teapot */}
      <path d="M28 52c0-14 11-22 26-22s26 8 26 22-6 26-10 26H38c-4 0-10-12-10-26z" />
      <path d="M78 46c10-2 8-12 16-14l3 5c-5 3-5 18-19 22z" />
      <circle cx="54" cy="26" r="5" />
      <path d="M29 44c-14-4-18 20-1 22" fill="none" stroke="var(--paint)" strokeWidth="5" />
      {/* Book stack */}
      <path d="M212 66h78v12h-78zM222 40h62v12h-62z" />
      {/* Tote bag */}
      <path d="M130 134h58l5 58h-68z" />
      <path d="M144 134c0-26 30-26 30 0" fill="none" stroke="var(--paint)" strokeWidth="4" />
    </g>
    <g fill="#2e1538">
      <path d="M216 53h70v12h-70z" />
      {/* Bottle */}
      <path d="M38 122h12v16c8 4 10 9 10 16v38H28v-38c0-7 2-12 10-16z" />
      {/* Plant pot */}
      <path d="M230 160h46l-6 32h-34z" />
    </g>
    <path d="M28 158h32v18H28z" fill="#ffdc2e" />
    <path d="M253 160c-2-22-22-24-26-40 18 0 26 10 27 22 0-20 6-32 22-38 2 20-14 32-18 56z" fill="#1c7444" />
    {/* Candle in a jar */}
    <path d="M134 46h44v32h-44z" fill="#cbbfd2" />
    <path d="M134 56h44v22h-44z" fill="#ffdc2e" />
    <path d="M154.500 46v-7h3v7z" fill="#2e1538" />
    <path d="M156 22c7 8 5 15 0 16-5-1-7-8 0-16z" fill="#e8730c" />
    <path d="M0 78h320v7H0zM0 192h320v7H0z" fill="#8c7d95" />
    <g fill="#ffdc2e" stroke="#2e1538" strokeWidth="1.5">
      <path d="M36 80h36v20H36zM138 80h36v20h-36zM232 80h36v20h-36zM27 194h36v18H27zM141 194h36v18h-36zM235 194h36v18h-36z" />
    </g>
    <g className="display" fill="#2e1538" fontSize="11.5" textAnchor="middle">
      <text x="54" y="96">{price(28)}</text>
      <text x="156" y="96">{price(14)}</text>
      <text x="250" y="96">{price(9)}</text>
      <text x="45" y="209">{price(22)}</text>
      <text x="159" y="209">{price(18)}</text>
      <text x="253" y="209">{price(35)}</text>
    </g>
  </svg>
  );
};

export default Shopfront;
