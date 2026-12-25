// Turns a shop's one colour into everything the storefront needs. It works in OKLCH,
// where a colour gets lighter or darker without its hue going muddy, and keeps text
// readable (WCAG AA) whatever the owner picked, including white, yellow and black.

type Rgb = [number, number, number];
type Lch = [lightness: number, chroma: number, hue: number];

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const FALLBACK: Rgb = [31, 111, 84];
const TEXT = 4.5; // Smallest contrast for text...
const EDGE = 3; // ...and for borders and icons.
const GREY = 0.025; // With less chroma than this, a colour looks grey.

function parse(hex: string): Rgb {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return FALLBACK;
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

const toHex = (color: Rgb) => `#${color.map((part) => part.toString(16).padStart(2, "0")).join("")}`;

const toLinear = (part: number) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);
const fromLinear = (part: number) => (part <= 0.0031308 ? part * 12.92 : 1.055 * part ** (1 / 2.4) - 0.055);

function toLch(color: Rgb): Lch {
  const [r, g, b] = color.map((part) => toLinear(part / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    Math.hypot(x, y),
    ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
  ];
}

/** Screens can't show every colour, so this takes away chroma until they can. */
function toRgb([lightness, chroma, hue]: Lch): Rgb {
  const x = chroma * Math.cos((hue * Math.PI) / 180);
  const y = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * x + 0.2158037573 * y) ** 3;
  const m = (lightness - 0.1055613458 * x - 0.0638541728 * y) ** 3;
  const s = (lightness - 0.0894841775 * x - 1.291485548 * y) ** 3;
  const parts = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  if (chroma > 0 && parts.some((part) => part < -0.0005 || part > 1.0005)) {
    return toRgb([lightness, Math.max(0, chroma - 0.004), hue]);
  }
  return parts.map((part) => Math.round(fromLinear(Math.min(1, Math.max(0, part))) * 255)) as Rgb;
}

function luminance(color: Rgb) {
  const [r, g, b] = color.map((part) => toLinear(part / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** Darkens a colour just enough to stand out on a light background. */
function darkenFor([lightness, chroma, hue]: Lch, background: Rgb, wanted: number) {
  let l = lightness;
  while (l > 0 && contrast(toRgb([l, chroma, hue]), background) < wanted) l -= 0.01;
  return toRgb([Math.max(l, 0), chroma, hue]);
}

/** Orange and yellow have no dark version: it's brown. */
const turnsBrown = ([, chroma, hue]: Lch) => chroma >= GREY && hue > 40 && hue < 125;

export function shopTheme(accent: string) {
  const picked = parse(accent);
  const color = toLch(picked);
  const [lightness, chroma, hue] = color;
  const isGrey = chroma < GREY;

  // White lettering suits a strong colour. One that just misses it goes a touch deeper.
  const nearly = contrast(picked, WHITE) >= 3.4 && !turnsBrown(color);
  const brand = nearly ? darkenFor(color, WHITE, TEXT) : picked;
  const ink = toRgb([0.21, Math.min(chroma, 0.012), hue]);
  const onBrand = [WHITE, ink].find((text) => contrast(brand, text) >= TEXT) ?? BLACK;
  const [brandLightness] = toLch(brand);
  const shifted = (by: number) => toRgb([brandLightness + by, chroma, hue]);
  // White lettering wants it deeper, and dark lettering lighter, so that it's always easy to read.
  const glow = shifted(onBrand !== WHITE ? 0.05 : brandLightness > 0.2 ? -0.055 : 0.1);
  const deeper = shifted(-0.055);
  const hover = !turnsBrown(color) && brandLightness > 0.2 && contrast(deeper, onBrand) >= TEXT ? deeper : glow;

  const soft = toRgb(turnsBrown(color) ? [0.955, Math.min(chroma * 0.45, 0.06), hue] : [0.945, Math.min(chroma * 0.45, 0.04), hue]);
  const tile = toRgb([0.955, Math.min(chroma * 0.15, 0.012), hue]);
  const darkest = luminance(soft) < luminance(tile) ? soft : tile;
  /** The accent dark enough for `wanted` on every light background, or ink if that isn't pretty. */
  const strong = (wanted: number) => {
    if (contrast(brand, darkest) >= wanted) return brand;
    if (turnsBrown(color)) return ink;
    // Pastels need more chroma when they're dark, or they look like mud.
    return darkenFor([lightness, isGrey ? chroma : Math.max(chroma, 0.16), hue], darkest, wanted);
  };
  const neutral = (l: number) => [l, Math.min(chroma, 0.01), hue] as Lch;

  const colors = {
    brand,
    "on-brand": onBrand,
    "brand-hover": hover,
    // The far end of the gradient on large areas.
    "brand-glow": glow,
    // Around things in the shop's colour, visible only if the page would swallow them.
    "brand-line": contrast(brand, WHITE) < 1.25 ? darkenFor([0.65, 0, 0], WHITE, EDGE) : brand,
    "brand-edge": strong(EDGE),
    "brand-text": strong(TEXT),
    // A light wash of the accent, for panels that stand out.
    "brand-soft": soft,
    ink,
    "ink-soft": darkenFor(neutral(0.53), darkest, TEXT),
    edge: darkenFor(neutral(0.65), darkest, EDGE),
    line: toRgb([0.915, Math.min(chroma, 0.006), hue]),
    // The quiet grounds: under the pointer and in fields, and behind photos.
    wash: toRgb([0.975, Math.min(chroma * 0.1, 0.006), hue]),
    tile,
  };
  return Object.fromEntries(Object.entries(colors).map(([name, value]) => [`--${name}`, toHex(value)]));
}
