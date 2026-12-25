import { cn } from "@/lib/utils";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

const TONES = {
  info: { Icon: Info, className: "bg-(--tint)", icon: "text-(--aubergine)" },
  warning: { Icon: TriangleAlert, className: "bg-(--lemon-soft)", icon: "text-(--ink)" },
  error: { Icon: CircleAlert, className: "bg-(--tomato-soft)", icon: "text-(--tomato)" },
  success: { Icon: CircleCheck, className: "bg-(--leaf-soft)", icon: "text-(--leaf)" },
};

interface Props {
  tone?: keyof typeof TONES;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

const Notice = ({ tone = "info", title, children, action, className }: Props) => {
  const { Icon, className: colors, icon } = TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={cn("flex flex-wrap items-center gap-x-6 gap-y-3 rounded-md px-4 py-3", colors, className)}
    >
      <div className="flex min-w-0 flex-[1_1_16rem] gap-3">
        <Icon aria-hidden className={cn("mt-0.5 size-5 flex-none", icon)} />
        <div className="min-w-0">
          {title && <p className="font-semibold">{title}</p>}
          {children && <div className="leading-snug">{children}</div>}
        </div>
      </div>
      {action}
    </div>
  );
};

export default Notice;
