import type { Overview } from "@/lib/manage-types";

export const STEPS = [
  { id: "name", label: "Name", title: "Name your shop" },
  { id: "look", label: "Look", title: "Make it yours" },
  { id: "products", label: "Products", title: "Fill the shelves" },
  { id: "payments", label: "Payments", title: "How will people pay?" },
  { id: "open", label: "Open", title: "Ready to open?" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];

export function isStep(value: unknown): value is StepId {
  return STEPS.some(({ id }) => id === value);
}

/** Where someone continues who left the setup, judged by what the shop has. */
export function stepToResume(overview: Overview | null): StepId {
  if (!overview) return "name";
  if (overview.setup.products) return overview.setup.payments ? "open" : "payments";
  return overview.setup.logo ? "products" : "look";
}
