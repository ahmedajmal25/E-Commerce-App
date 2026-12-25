import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import { useId } from "react";

interface Props<T extends string> {
  label: string;
  options: { value: T; label: string; icon: LucideIcon }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** A few options to choose one of, all in view and each one tap away. */
const Choices = <T extends string>({ label, options, value, onChange, className }: Props<T>) => {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 leading-tight font-semibold">{label}</legend>
      <div className={cn("grid gap-2", className)}>
        {options.map(({ value: option, label, icon: Icon }) => (
          <label
            key={option}
            className="relative flex min-h-12 min-w-0 items-center gap-2.5 rounded-md border-[1.5px] border-(--edge) px-3 py-2 leading-tight font-medium hover:bg-(--ground) has-checked:border-(--ink) has-checked:bg-(--lemon-soft) has-checked:font-semibold has-checked:inset-ring has-checked:inset-ring-(--ink) has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--aubergine)"
          >
            <input
              type="radio"
              name={name}
              className="absolute inset-0 m-0! size-full! cursor-pointer opacity-0"
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <Icon aria-hidden className="size-5 flex-none" />
            <span className="min-w-0 wrap-anywhere hyphens-auto">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};

export default Choices;
