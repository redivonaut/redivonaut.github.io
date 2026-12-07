/**
 * Pure WCAG colour math for the design-token fixture.
 * No DOM or Astro imports: this module must run under plain node --strip-types.
 */
export interface Rgb {
  r: number;
  g: number;
  b: number;
  a: number;
}

const HEX_SHORT = /^#([0-9a-f]{3})$/i;
const HEX_LONG = /^#([0-9a-f]{6})$/i;
const HEX_ALPHA_SHORT = /^#([0-9a-f]{4})$/i;
const HEX_ALPHA_LONG = /^#([0-9a-f]{8})$/i;
const RGB_SPACE = /^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*(?:\/\s*([\d.]+)\s*)?\)$/i;
const RGB_COMMA = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i;

/** Parse a hex or rgb()/rgba() token into channels plus alpha. */
export function parseColor(value: string): Rgb {
  const hex = value.trim();
  const alphaLong = hex.match(HEX_ALPHA_LONG);
  if (alphaLong) {
    const n = alphaLong[1];
    return {
      r: parseInt(n.slice(0, 2), 16),
      g: parseInt(n.slice(2, 4), 16),
      b: parseInt(n.slice(4, 6), 16),
      a: parseInt(n.slice(6, 8), 16) / 255,
    };
  }
  const alphaShort = hex.match(HEX_ALPHA_SHORT);
  if (alphaShort) {
    const n = alphaShort[1];
    return {
      r: parseInt(n[0] + n[0], 16),
      g: parseInt(n[1] + n[1], 16),
      b: parseInt(n[2] + n[2], 16),
      a: parseInt(n[3] + n[3], 16) / 255,
    };
  }
  const long = hex.match(HEX_LONG);
  if (long) {
    const n = long[1];
    return {
      r: parseInt(n.slice(0, 2), 16),
      g: parseInt(n.slice(2, 4), 16),
      b: parseInt(n.slice(4, 6), 16),
      a: 1,
    };
  }
  const short = hex.match(HEX_SHORT);
  if (short) {
    const n = short[1];
    return {
      r: parseInt(n[0] + n[0], 16),
      g: parseInt(n[1] + n[1], 16),
      b: parseInt(n[2] + n[2], 16),
      a: 1,
    };
  }
  const space = hex.match(RGB_SPACE) ?? hex.match(RGB_COMMA);
  if (space) {
    return {
      r: Number(space[1]),
      g: Number(space[2]),
      b: Number(space[3]),
      a: space[4] === undefined ? 1 : Number(space[4]),
    };
  }
  throw new Error(`Unsupported colour value: ${value}`);
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance({ r, g, b }: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
