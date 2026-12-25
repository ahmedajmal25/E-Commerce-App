import { cva } from "class-variance-authority";

/** Also used for links that look like buttons. */
export const buttonStyles = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-button border px-5 py-2 text-center leading-tight font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55",
  {
    variants: {
      look: {
        main: "border-brand-line bg-brand text-on-brand enabled:hover:bg-brand-hover [a&]:hover:bg-brand-hover",
        plain: "border-edge bg-white text-ink enabled:hover:border-ink enabled:hover:bg-wash [a&]:hover:border-ink [a&]:hover:bg-wash",
        // On a panel in the shop's colour, the other way round.
        inverted: "border-transparent bg-on-brand text-brand hover:opacity-90",
      },
    },
    defaultVariants: { look: "main" },
  }
);
