import { join } from 'path';
import { loadSync, type Font } from 'opentype.js';

/**
 * Converts diagram label text to SVG <path> outline data using the vendored
 * DejaVu Sans TTFs (lib/export/fonts/, Bitstream Vera license), so exported
 * diagram text is pure vector geometry — exactly like the boxes and arrows —
 * with NO font resolution at raster time.
 *
 * Why paths instead of <text> + a font: sharp rasterizes the diagram SVG via
 * librsvg, which resolves <text> font-family names through the host's
 * fontconfig. Vercel's serverless runtime ships no fonts and no fontconfig
 * configuration, so every label rendered as missing-glyph "tofu" boxes in
 * production (layout/colors were fine — shapes need no font). An embedded
 * base64 @font-face was tried first and is silently IGNORED by librsvg
 * (verified: byte-identical output with and without the embed), so the only
 * robust option is to remove text shaping from the raster step entirely.
 *
 * DejaVu Sans covers Latin/Greek/Cyrillic and most European scripts; a
 * character it lacks (e.g. CJK) draws as .notdef — no worse than the
 * font-family approach ever was. Fonts are loaded lazily once per process.
 */

let cachedFonts: { regular: Font; bold: Font } | null = null;
function fonts(): { regular: Font; bold: Font } {
  if (!cachedFonts) {
    cachedFonts = {
      regular: loadSync(join(process.cwd(), 'lib/export/fonts/DejaVuSans.ttf')),
      bold: loadSync(join(process.cwd(), 'lib/export/fonts/DejaVuSans-Bold.ttf')),
    };
  }
  return cachedFonts;
}

export interface TextPathOptions {
  /** Horizontal center of the text (same semantics as text-anchor="middle"). */
  x: number;
  /** Baseline y, matching what a <text y=...> element would use. */
  y: number;
  /** Font size in SVG user units (px). */
  size: number;
  bold?: boolean;
}

/** Returns SVG path data ("d" attribute value) for `text`, horizontally centered on `x` with its baseline at `y`. */
export function textToPathData(text: string, { x, y, size, bold }: TextPathOptions): string {
  const font = bold ? fonts().bold : fonts().regular;
  const width = font.getAdvanceWidth(text, size, { kerning: true });
  return font.getPath(text, x - width / 2, y, size, { kerning: true }).toPathData(2);
}
