// Checks that every text/background colour pair the design uses is readable:
// at least 4.5:1, the WCAG AA level for normal text (Req 6.7).
// The colours are read from app/globals.css, so changing a token there
// re-runs this check automatically.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("app/globals.css", "utf8");

// Collects "--color-name: #rrggbb;" pairs from the CSS file.
const tokens: Record<string, string> = { white: "#ffffff" };
for (const [, name, hex] of css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})/gi)) {
  tokens[name] = hex.toLowerCase();
}

// WCAG 2 relative luminance and contrast ratio.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [text colour, background colour] as used in the design.
const PAIRS: [string, string][] = [
  ["ink", "cream"],
  ["ink", "card"],
  ["ink", "chip"],
  ["ink", "coral-tint"],
  ["ink-soft", "cream"],
  ["ink-soft", "card"],
  ["ink-soft", "chip"],
  ["white", "coral-strong"],
  ["coral-text", "cream"],
  ["coral-text", "card"],
  ["coral-text", "chip"],
  ["coral-text", "coral-tint"],
  ["white", "library"],
  ["white", "agency"],
  ["white", "faith"],
  ["library", "library-tint"],
  ["agency", "agency-tint"],
  ["faith", "faith-tint"],
];

describe("colour contrast (WCAG AA, 4.5:1)", () => {
  it("finds every token used by the pairs", () => {
    for (const [text, background] of PAIRS) {
      expect(tokens[text], `--color-${text}`).toMatch(/^#[0-9a-f]{6}$/);
      expect(tokens[background], `--color-${background}`).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("matches a known reference value", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });

  it.each(PAIRS)("%s on %s is at least 4.5:1", (text, background) => {
    expect(contrastRatio(tokens[text], tokens[background])).toBeGreaterThanOrEqual(4.5);
  });
});
