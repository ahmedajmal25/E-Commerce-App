import type { Overview } from "@/lib/manage-types";
import { Check } from "lucide-react";
import Link from "next/link";

const TASKS = [
  { key: "products", label: "Add your products", href: "/dashboard/products/import", action: "Add products" },
  { key: "payments", label: "Choose how customers pay", href: "/dashboard/payments", action: "Set up payments" },
  { key: "logo", label: "Add a logo", href: "/dashboard/settings#look", action: "Add a logo" },
  { key: "published", label: "Publish your shop", href: "", action: "" },
] as const;

/** Gone once everything is done. */
const SetupChecklist = ({ setup }: { setup: Overview["setup"] }) => {
  const done = TASKS.filter(({ key }) => setup[key]).length;
  if (done === TASKS.length) return null;
  return (
    <section className="panel px-5 py-5">
      <h2 className="display text-3xl">Getting your shop ready</h2>
      <p className="mt-1 text-(--muted-ink)">{done} of {TASKS.length} done</p>
      <ul className="mt-3 divide-y divide-(--line)">
        {TASKS.map(({ key, label, href, action }) => (
          <li key={key} className="flex min-h-12 items-center gap-3 py-1.5">
            <span
              aria-hidden
              className={`grid size-6 flex-none place-items-center rounded-full ${setup[key] ? "bg-(--leaf) text-white" : "border-2 border-(--edge)"}`}
            >
              {setup[key] && <Check className="size-4" />}
            </span>
            <span className={setup[key] ? "flex-1 text-(--muted-ink)" : "flex-1 font-semibold"}>
              {label}
              <span className="sr-only">{setup[key] ? ", done" : ", not done"}</span>
            </span>
            {!setup[key] && href && <Link href={href} className="link py-2">{action}</Link>}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default SetupChecklist;
