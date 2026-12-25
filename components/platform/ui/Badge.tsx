import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

const TONES = {
  todo: "bg-(--lemon) text-(--ink)",
  good: "bg-(--leaf-soft) text-[#14552f]",
  bad: "bg-(--tomato-soft) text-(--tomato)",
  plain: "bg-(--tint) text-(--ink)",
};

const Badge = ({ tone = "plain", children }: { tone?: keyof typeof TONES; children: ReactNode }) => (
  <span className={cn("inline-block flex-none whitespace-nowrap rounded-sm px-2 py-0.5 text-[0.9375rem] font-semibold leading-snug", TONES[tone])}>
    {children}
  </span>
);

export default Badge;
