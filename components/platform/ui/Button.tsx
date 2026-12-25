import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

interface Props extends ComponentProps<"button"> {
  variant?: "primary" | "secondary" | "danger" | "quiet";
  busy?: boolean;
}

/** While `busy` it stays focusable, but says so and can't be pressed twice. */
const Button = ({ variant = "primary", busy, className, children, onClick, ...props }: Props) => {
  const t = useTranslations("platform.ui");
  return (
  <button
    type="button"
    {...props}
    className={cn("btn", `btn-${variant}`, className)}
    aria-disabled={busy || undefined}
    onClick={busy ? (event) => event.preventDefault() : onClick}
  >
    {children}
    {busy && <span role="status">…<span className="sr-only">{t("working")}</span></span>}
  </button>
  );
};

export default Button;
