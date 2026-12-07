import { AlignmentType, BorderStyle, Document, ImageRun, Packer, Paragraph, TextRun } from 'docx';
import type { TeachProject } from '@/lib/ai';
import { resolveTeachSections } from '@/lib/teachSections';
import { renderDiagramPng } from '@/lib/export/diagramPng';
import { logExportFailure } from '@/lib/exportMonitoring';

const PT = 2; // docx half-points per pt

export interface TeachExportMeta {
  role: string;
  company: string;
}

/** Default Letter page content width (8.5in page, 1in margins each side) at 96 DPI, minus a small safety margin. */
const MAX_DIAGRAM_WIDTH_PX = 600;

/**
 * DOCX export of an already-stored Interview Prep result (teach_runs.content)
 * — no LLM call, no credit spend, pure render. Mirrors lib/export/docx.ts's
 * conventions (Calibri body, Courier New for mono/code-like sections, a
 * hairline border under headings). One page break before each project
 * (except the first) via `pageBreakBefore`. Structured per-section diagrams
 * (2026-07-17+) are rasterized to PNG (lib/export/diagramPng.ts) and embedded
 * before their section's explanation; legacy Mermaid-source diagrams
 * (pre-2026-07-17 rows) are exported as readable source text, unchanged.
 */
export async function renderTeachDocx(projects: TeachProject[], meta: TeachExportMeta): Promise<Buffer> {
  const children: Paragraph[] = [];
  const titleLine = [meta.company, meta.role].filter(Boolean).join(' · ');

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: 'Interview Prep', bold: true, size: 22 * PT, font: 'Calibri' })],
    })
  );
  if (titleLine) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        children: [new TextRun({ text: titleLine, italics: true, size: 11 * PT, font: 'Calibri' })],
      })
    );
  }

  for (let pi = 0; pi < projects.length; pi++) {
    const project = projects[pi];
    children.push(
      new Paragraph({
        pageBreakBefore: pi > 0,
        spacing: { before: pi === 0 ? 200 : 0, after: 120 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '333333' } },
        children: [new TextRun({ text: project.project, bold: true, size: 16 * PT, font: 'Calibri' })],
      })
    );

    for (const section of resolveTeachSections(project)) {
      // Order: diagram title -> rendered diagram -> short caption -> section
      // heading -> full explanation, so the diagram sits before the detail.
      if (section.diagram) {
        try {
          const { buffer, width, height } = await renderDiagramPng(section.diagram);
          const widthPx = Math.min(MAX_DIAGRAM_WIDTH_PX, width);
          const heightPx = Math.round(widthPx * (height / width));
          children.push(
            new Paragraph({
              spacing: { before: 140, after: 30 },
              children: [new TextRun({ text: section.diagram.title, bold: true, italics: true, size: 10 * PT, font: 'Calibri' })],
            })
          );
          if (section.diagram.description) {
            children.push(
              new Paragraph({
                spacing: { after: 60 },
                children: [new TextRun({ text: section.diagram.description, italics: true, size: 9 * PT, font: 'Calibri', color: '444444' })],
              })
            );
          }
          children.push(
            new Paragraph({
              spacing: { after: 100 },
              children: [
                new ImageRun({
                  type: 'png',
                  data: buffer,
                  transformation: { width: widthPx, height: heightPx },
                }),
              ],
            })
          );
        } catch (err) {
          await logExportFailure('diagram_render', { format: 'docx', reason: err instanceof Error ? err.message : String(err) });
        }
      }

      children.push(
        new Paragraph({
          spacing: { before: 160, after: 60 },
          children: [new TextRun({ text: section.label, bold: true, size: 11.5 * PT, font: 'Calibri' })],
        })
      );
      const font = section.mono ? 'Courier New' : 'Calibri';
      const size = section.mono ? 9.5 * PT : 10.5 * PT;
      for (const line of section.value.split('\n')) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: line.length ? line : ' ', size, font })],
          })
        );
      }
    }

    if (project.diagrams) {
      children.push(
        new Paragraph({
          spacing: { before: 160, after: 60 },
          children: [new TextRun({ text: 'Diagrams (Mermaid source, legacy record)', bold: true, size: 11.5 * PT, font: 'Calibri' })],
        })
      );
      const diagramEntries: [string, string][] = [
        ['Structure', project.diagrams.class_diagram],
        ['Flow', project.diagrams.sequence_diagram],
        ['Lifecycle', project.diagrams.state_diagram],
      ];
      for (const [label, source] of diagramEntries) {
        if (!source) continue;
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 40 },
            children: [new TextRun({ text: label, bold: true, italics: true, size: 10 * PT, font: 'Calibri' })],
          })
        );
        for (const line of source.split('\n')) {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: line.length ? line : ' ', size: 9 * PT, font: 'Courier New' })],
            })
          );
        }
      }
    }
  }

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}
