import type { Theme } from "@/lib/types";
import { Archivo, Hedvig_Letters_Serif } from "next/font/google";
import { shopTheme } from "./theme";

const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"] });
// Only the showcase theme needs this one, so the others don't fetch it.
const hedvig = Hedvig_Letters_Serif({ subsets: ["latin", "latin-ext"], weight: "400", preload: false });

/** What sets the themes apart besides their layouts. */
const LOOKS: Record<Theme, Record<string, string>> = {
  // Narrow lettering, like the spine of a parts catalogue: long names need the room.
  catalogue: {
    "--sign-font": archivo.style.fontFamily,
    "--sign-width": "86%",
    "--sign-weight": "700",
    "--sign-spacing": "-0.005em",
    "--shop-radius": "2px",
  },
  // Wide lettering, like the sign above a door.
  shelf: {
    "--sign-font": archivo.style.fontFamily,
    "--sign-width": "118%",
    "--sign-weight": "650",
    "--sign-spacing": "-0.02em",
    "--shop-radius": "5px",
  },
  showcase: {
    "--sign-font": hedvig.style.fontFamily,
    "--sign-width": "100%",
    "--sign-weight": "400",
    "--sign-spacing": "-0.025em",
    "--shop-radius": "0px",
  },
};

interface Props {
  accent?: string;
  theme?: Theme;
}

/** Dresses the page in a shop's colour and theme. Without them, the neutral look is used. */
const ShopTheme = ({ accent = "#262626", theme = "shelf" }: Props) => {
  const variables = { ...shopTheme(accent), "--shop-font": archivo.style.fontFamily, ...LOOKS[theme] };
  const css = Object.entries(variables).map(([name, value]) => `${name}:${value}`).join(";");
  return <style>{`:root{${css}}`}</style>;
};

export default ShopTheme;
