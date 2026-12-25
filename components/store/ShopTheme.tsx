import type { Theme } from "@/lib/types";
import { shopTheme } from "./theme";

/** What sets the themes apart besides their layouts. */
const LOOKS: Record<Theme, Record<string, string>> = {
  // Crisp and compact, like a tool.
  catalogue: {
    "--sign-weight": "650",
    "--sign-spacing": "-0.02em",
    "--shop-radius": "0.5rem",
    "--card-radius": "0.75rem",
    "--button-radius": "0.5rem",
  },
  // Round and friendly.
  shelf: {
    "--sign-weight": "700",
    "--sign-spacing": "-0.025em",
    "--shop-radius": "0.75rem",
    "--card-radius": "1.25rem",
    "--button-radius": "1.5rem",
  },
  // Large and light, with square photos like prints on a wall.
  showcase: {
    "--sign-weight": "500",
    "--sign-spacing": "-0.04em",
    "--shop-radius": "2px",
    "--card-radius": "2px",
    "--button-radius": "1.5rem",
  },
};

interface Props {
  accent?: string;
  theme?: Theme;
}

/** Dresses the page in a shop's colour and theme. Without them, the neutral look is used. */
const ShopTheme = ({ accent = "#262626", theme = "shelf" }: Props) => {
  const variables = { ...shopTheme(accent), ...LOOKS[theme] };
  const css = Object.entries(variables).map(([name, value]) => `${name}:${value}`).join(";");
  return <style>{`:root{${css}}`}</style>;
};

export default ShopTheme;
