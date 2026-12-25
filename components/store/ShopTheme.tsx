import { Archivo } from "next/font/google";
import { shopTheme } from "./theme";

const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"] });

/** Dresses the page in a shop's colour. Without one, the neutral look is used. */
const ShopTheme = ({ accent = "#262626" }: { accent?: string }) => {
  const variables = { ...shopTheme(accent), "--shop-font": archivo.style.fontFamily };
  const css = Object.entries(variables).map(([name, value]) => `${name}:${value}`).join(";");
  return <style>{`:root{${css}}`}</style>;
};

export default ShopTheme;
