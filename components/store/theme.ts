// Turns a shop's one colour into everything the storefront needs, keeping text
// readable (WCAG AA) whatever the owner picked, including white, yellow and black.

type Color = [number, number, number];

const WHITE: Color = [255, 255, 255];
const BLACK: Color = [0, 0, 0];
const FALLBACK: Color = [31, 111, 84];
const TEXT = 4.5; // Smallest contrast for text...
const TINTED = 5; // ...a little more, so that it holds on every tint...
const EDGE = 3; // ...and for borders and icons.

function parse(hex: string): Color {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return FALLBACK;
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Color;
}

const toHex = (color: Color) =>
  `#${color.map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;

/** `amount` is how much of `b` to stir into `a`, from 0 to 1. */
const mix = (a: Color, b: Color, amount: number) =>
  a.map((part, index) => part + (b[index] - part) * amount) as Color;

function luminance(color: Color) {
  const [r, g, b] = color.map((part) => {
    const value = part / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Color, b: Color) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** Darkens a colour just enough to stand out on a light background. */
function darkenFor(color: Color, background: Color, wanted: number) {
  let result = color;
  for (let step = 1; contrast(result, background) < wanted && step <= 50; step++) {
    result = mix(color, BLACK, step / 50);
  }
  return result;
}

/** Where the colour sits on the wheel, in degrees, or null for greys. */
function hue([r, g, b]: Color) {
  const most = Math.max(r, g, b);
  const spread = most - Math.min(r, g, b);
  if (spread < 24) return null;
  const sector = most === r ? (g - b) / spread : most === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  return (sector * 60 + 360) % 360;
}

/** A bright second colour that suits the first: for the shop window, sale labels and highlights. */
function companion(brand: Color): Color {
  const at = hue(brand);
  if (at !== null && at >= 22 && at < 100) return [148, 224, 214]; // Aqua, beside orange and yellow.
  if (at !== null && (at >= 325 || at < 22)) return [255, 203, 138]; // Apricot, beside red.
  return [255, 217, 77]; // Lemon.
}

export function shopTheme(accent: string) {
  const brand = parse(accent);
  // One of the two always passes: black does wherever white doesn't.
  const onBrand = contrast(brand, WHITE) >= TEXT ? WHITE : BLACK;
  const ink = mix(BLACK, brand, 0.12);
  // A little ink keeps these visible on white even when the accent is white.
  const ground = mix(mix(WHITE, brand, 0.045), ink, 0.012);
  const wash = mix(mix(WHITE, brand, 0.1), ink, 0.02);
  const tile = mix(mix(WHITE, brand, 0.17), ink, 0.035);
  const pop = companion(brand);

  const colors = {
    brand,
    "on-brand": onBrand,
    "brand-hover": mix(brand, onBrand === WHITE ? BLACK : WHITE, 0.18),
    "brand-edge": darkenFor(brand, tile, EDGE),
    "brand-text": darkenFor(brand, tile, TINTED),
    // Nearly black, for the darkest areas. White text goes on it.
    deep: darkenFor(mix(brand, BLACK, 0.3), WHITE, 12),
    // Ink goes on both of these.
    pop,
    "pop-soft": mix(WHITE, pop, 0.38),
    ink,
    "ink-soft": darkenFor(mix(ink, WHITE, 0.4), tile, TINTED),
    edge: darkenFor(mix(ink, WHITE, 0.5), wash, EDGE),
    line: mix(WHITE, ink, 0.16),
    ground,
    wash,
    tile,
  };
  return Object.fromEntries(
    Object.entries(colors).map(([name, color]) => [`--${name}`, toHex(color)])
  );
}
