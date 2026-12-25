import { cva } from "class-variance-authority";

/** Also used for links that look like buttons. */
export const buttonStyles = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[4px] border px-5 py-2 text-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55",
  {
    variants: {
      look: {
        main: "border-brand-edge bg-brand text-on-brand enabled:hover:bg-brand-hover [a&]:hover:bg-brand-hover",
        plain: "border-edge bg-white text-ink enabled:hover:bg-wash [a&]:hover:bg-wash",
      },
    },
    defaultVariants: { look: "main" },
  }
);
