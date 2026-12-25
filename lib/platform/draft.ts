// The shop a visitor sketched on the landing page, kept until it's created.

export const ACCENTS: { id: "green" | "red" | "blue" | "plum" | "marigold" | "coal"; value: string }[] = [
  { id: "green", value: "#1f6f54" },
  { id: "red", value: "#b3261e" },
  { id: "blue", value: "#1d5a8c" },
  { id: "plum", value: "#7a2e5d" },
  { id: "marigold", value: "#e09a12" },
  { id: "coal", value: "#2b2d33" },
];

export interface ShopDraft {
  name: string;
  accent: string;
}

const KEY = "shop-draft";
const EMPTY: ShopDraft = { name: "", accent: ACCENTS[0].value };

export function readDraft(): ShopDraft {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return {
      name: typeof saved.name === "string" ? saved.name.slice(0, 60) : EMPTY.name,
      accent: /^#[0-9a-f]{6}$/i.test(saved.accent) ? saved.accent : EMPTY.accent,
    };
  } catch {
    return EMPTY; // Storage can be blocked or hold something odd.
  }
}

export function saveDraft(draft: ShopDraft | null) {
  try {
    if (draft) localStorage.setItem(KEY, JSON.stringify(draft));
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage the sketch is simply not carried over.
  }
}

/** Black or white, whichever is easier to read on `color`. */
export function readableOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#1c1022" : "#ffffff";
}
