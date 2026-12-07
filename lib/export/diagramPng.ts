import type { StructuredDiagram } from '@/lib/ai';
import { buildDiagramSvg } from '@/lib/export/diagramSvg';

export interface RenderedDiagramPng {
  buffer: Buffer;
  width: number;
  height: number;
}

/**
 * Rasterizes a StructuredDiagram to a PNG buffer via `sharp`, for DOCX
 * embedding (the `docx` package needs raster bytes for ImageRun; it has no
 * native vector-SVG embed usable without a fallback raster anyway). Entirely
 * local/offline — sharp is libvips-based, no headless browser, no network
 * call, no private resume/interview data leaves the process. `scale`
 * upsamples the SVG before rasterizing for a crisper embed at typical DOCX
 * image widths.
 */
export async function renderDiagramPng(diagram: StructuredDiagram, scale = 2): Promise<RenderedDiagramPng> {
  const { svg, width, height } = buildDiagramSvg(diagram);
  const { default: sharp } = await import('sharp');
  const buffer = await sharp(Buffer.from(svg), { density: 96 * scale })
    .resize(Math.round(width * scale), Math.round(height * scale))
    .png()
    .toBuffer();
  return { buffer, width, height };
}
