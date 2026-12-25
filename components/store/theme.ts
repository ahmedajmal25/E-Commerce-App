// Turns a shop's one colour into everything the storefront needs, keeping text
// readable (WCAG AA) whatever the owner picked, including white, yellow and black.

type Color = [number, number, number];

const WHITE: Color = [255, 255, 255];
const BLACK: Color = [0, 0, 0];
const FALLBACK: Color = [31, 111, 84];
const TEXT = 4.5; // Smallest contrast for text...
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

export function shopTheme(accent: string) {
  const brand = parse(accent);
  // One of the two always passes: black does wherever white doesn't.
  const onBrand = contrast(brand, WHITE) >= TEXT ? WHITE : BLACK;
  const ink = mix(BLACK, brand, 0.12);
  // A little ink keeps these visible on white even when the accent is white.
  const wash = mix(mix(WHITE, brand, 0.05), ink, 0.02);
  const tile = mix(mix(WHITE, brand, 0.12), ink, 0.04);

  const colors = {
    brand,
    "on-brand": onBrand,
    "brand-hover": mix(brand, onBrand === WHITE ? BLACK : WHITE, 0.18),
    "brand-edge": darkenFor(brand, tile, EDGE),
    "brand-text": darkenFor(brand, tile, TEXT),
    ink,
    "ink-soft": darkenFor(mix(ink, WHITE, 0.4), tile, TEXT),
    edge: darkenFor(mix(ink, WHITE, 0.5), wash, EDGE),
    line: mix(WHITE, ink, 0.16),
    wash,
    tile,
  };
  return Object.fromEntries(
    Object.entries(colors).map(([name, color]) => [`--${name}`, toHex(color)])
  );
}
