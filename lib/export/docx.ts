import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import type { RewrittenResume } from '@/lib/ai';
import { toSections, splitSections, splitName, capToTwoPages, type Section, type TemplateSpec } from './templates';

const PT = 2; // docx half-points per pt

/**
 * Render one section (heading + its blocks) to a list of paragraphs, reused by
 * both the single-column body and each cell of the two-column table so neither
 * path duplicates the block/bullet/text markup. `accentColor` (two-column
 * only) tints the heading text and its underline; single-column passes none
 * and gets the plain grey rule.
 */
function sectionToParagraphs(section: Section, t: TemplateSpec, font: string, accentColor?: string): Paragraph[] {
  const out: Paragraph[] = [];
  out.push(
    new Paragraph({
      spacing: { before: t.sectionGap * 20, after: 60 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: accentColor ?? '999999' } },
      children: [
        new TextRun({
          text: t.uppercaseHeadings ? section.heading.toUpperCase() : section.heading,
          bold: true,
          size: t.headingSize * PT,
          font,
          color: accentColor,
        }),
      ],
    })
  );
  for (const block of section.blocks) {
    if (block.title) {
      out.push(
        new Paragraph({
          spacing: { before: 80 },
          children: [
            new TextRun({ text: block.title, bold: true, size: t.bodySize * PT, font }),
            ...(block.subtitle
              ? [new TextRun({ text: `   ${block.subtitle}`, size: (t.bodySize - 0.5) * PT, font, italics: true })]
              : []),
          ],
        })
      );
    }
    for (const bullet of block.bullets ?? []) {
      out.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: t.lineGap * 10 },
          children: [new TextRun({ text: bullet, size: t.bodySize * PT, font })],
        })
      );
    }
    if (block.text) {
      out.push(
        new Paragraph({
          spacing: { after: t.lineGap * 10 },
          children: [new TextRun({ text: block.text, size: t.bodySize * PT, font })],
        })
      );
    }
  }
  return out;
}

/** Header paragraphs (name / headline / contact), shared by both layouts. */
function headerParagraphs(resume: RewrittenResume, t: TemplateSpec, font: string): Paragraph[] {
  const out: Paragraph[] = [];
  if (t.twoColumn) {
    // Deedy-style two-tone name: given names dark, surname in accent.
    const { first, last } = splitName(resume.name);
    out.push(
      new Paragraph({
        children: [
          new TextRun({ text: first, bold: true, size: t.nameSize * PT, font, color: '333333' }),
          ...(last
            ? [new TextRun({ text: first ? ` ${last}` : last, bold: true, size: t.nameSize * PT, font, color: t.accentColor })]
            : []),
        ],
      })
    );
  } else {
    out.push(
      new Paragraph({
        alignment: t.centerName ? AlignmentType.CENTER : AlignmentType.LEFT,
        children: [new TextRun({ text: resume.name, bold: true, size: t.nameSize * PT, font })],
      })
    );
  }
  if (resume.headline) {
    out.push(
      new Paragraph({
        alignment: t.centerName ? AlignmentType.CENTER : AlignmentType.LEFT,
        children: [new TextRun({ text: resume.headline, size: t.bodySize * PT, font, italics: true })],
      })
    );
  }
  if (resume.contact) {
    out.push(
      new Paragraph({
        alignment: t.centerName ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: t.sectionGap * 10 },
        children: [new TextRun({ text: resume.contact, size: (t.bodySize - 0.5) * PT, font })],
      })
    );
  }
  return out;
}

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } as const;

/** A borderless cell holding one column's stacked section paragraphs. */
function columnCell(paras: Paragraph[], widthPct: number): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    verticalAlign: VerticalAlign.TOP,
    margins: { top: 0, bottom: 0, left: 60, right: 60 },
    borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
    children: paras.length ? paras : [new Paragraph({ children: [] })],
  });
}

export async function renderDocx(resumeIn: RewrittenResume, t: TemplateSpec): Promise<Buffer> {
  // Word paginates dynamically — we can't cut off at an exact page boundary,
  // so this is best-effort: content budget calibrated to fit ~2 pages at
  // normal template sizes.
  const resume = capToTwoPages(resumeIn);
  const font = t.serif ? 'Times New Roman' : 'Calibri';
  const sections = toSections(resume);

  const children: (Paragraph | Table)[] = [...headerParagraphs(resume, t, font)];

  if (t.twoColumn) {
    const { left, right } = splitSections(sections);
    // A borderless 2-cell table is the two-column structure. It is also
    // exactly what strict ATS parsers linearize incorrectly (cells read
    // row-major, interleaving the narrow rail with the narrative) — the
    // trade-off the TemplatePicker warning tells users about.
    if (left.length === 0 || right.length === 0) {
      // Degrade to a single flowing column if a whole rail is empty, so no
      // dead empty column is rendered.
      for (const section of left.length ? left : right) {
        children.push(...sectionToParagraphs(section, t, font, t.accentColor));
      }
    } else {
      const leftParas = left.flatMap((s) => sectionToParagraphs(s, t, font, t.accentColor));
      const rightParas = right.flatMap((s) => sectionToParagraphs(s, t, font, t.accentColor));
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
          rows: [new TableRow({ children: [columnCell(leftParas, 33), columnCell(rightParas, 67)] })],
        })
      );
    }
  } else {
    for (const section of sections) {
      children.push(...sectionToParagraphs(section, t, font));
    }
  }

  const doc = new Document({
    // Page margins pinned to the SAME values as the PDF export's page padding
    // (lib/export/pdf.tsx: 42pt top/bottom, 46pt sides; twips = pt × 20) so
    // both artifacts have an identical text area per page. Left implicit, the
    // docx default is 1 inch all round — a different page budget than the PDF,
    // which is how the two exports of the same capped content ended up with
    // different page counts.
    sections: [
      {
        properties: { page: { margin: { top: 840, bottom: 840, left: 920, right: 920 } } },
        children,
      },
    ],
  });
  return Packer.toBuffer(doc);
}
