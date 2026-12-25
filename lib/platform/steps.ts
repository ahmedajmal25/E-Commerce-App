import type { Overview } from "@/lib/manage-types";

export const STEPS = ["list", "look", "open"] as const;

export type StepId = (typeof STEPS)[number];

export function isStep(value: unknown): value is StepId {
  return STEPS.includes(value as StepId);
}

/** Where someone continues who left the setup, judged by what the shop has. */
export function stepToResume(overview: Overview | null): StepId {
  return overview?.setup.products ? "open" : "list";
}
