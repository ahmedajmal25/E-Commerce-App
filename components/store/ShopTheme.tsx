import type { Theme } from "@/lib/types";
import { shopTheme } from "./theme";

/** What sets the themes apart besides their layouts. */
const LOOKS: Record<Theme, Record<string, string>> = {
  catalogue: {
    "--sign-weight": "650",
    "--sign-spacing": "-0.005em",
    "--shop-radius": "2px",
  },
  // Heavy lettering, like the sign above a door.
  shelf: {
    "--sign-weight": "750",
    "--sign-spacing": "-0.015em",
    "--shop-radius": "5px",
  },
  showcase: {
    "--sign-weight": "500",
    "--sign-spacing": "-0.02em",
    "--shop-radius": "0px",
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
