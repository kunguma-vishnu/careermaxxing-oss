// Explicit React import: see lib/export/pdf.tsx for why this is needed under
// the esbuild-based test runner even though Next.js/SWC don't require it.
import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet, renderToBuffer } from '@react-pdf/renderer';
import type { TeachProject } from '@/lib/ai';
import { resolveTeachSections, type ResolvedTeachSection } from '@/lib/teachSections';
import { renderDiagramPng } from '@/lib/export/diagramPng';
import { logExportFailure } from '@/lib/exportMonitoring';

export interface TeachExportMeta {
  role: string;
  company: string;
}

const styles = StyleSheet.create({
  page: { paddingTop: 42, paddingBottom: 42, paddingHorizontal: 46, fontFamily: 'Helvetica' },
  title: { fontSize: 20, fontFamily: 'Helvetica-Bold', textAlign: 'center' },
  subtitle: { fontSize: 11, fontFamily: 'Helvetica-Oblique', textAlign: 'center', marginTop: 4, marginBottom: 16, color: '#444444' },
  projectHeading: {
    fontSize: 15,
    fontFamily: 'Helvetica-Bold',
    marginTop: 14,
    marginBottom: 8,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  sectionLabel: { fontSize: 10.5, fontFamily: 'Helvetica-Bold', marginTop: 8, marginBottom: 3 },
  bodyLine: { fontSize: 9.5, lineHeight: 1.35 },
  monoLine: { fontSize: 8.5, fontFamily: 'Courier', lineHeight: 1.3 },
  diagramLabel: { fontSize: 9.5, fontFamily: 'Helvetica-BoldOblique', marginTop: 6, marginBottom: 2 },
  diagramCaption: { fontSize: 8.5, fontFamily: 'Helvetica-Oblique', color: '#444444', marginBottom: 6 },
  diagramBlock: { marginTop: 4, marginBottom: 8 },
});

/** Renders multi-line text as one <Text> per line so line breaks are exact regardless of the renderer's whitespace handling — same defensive approach for code/schema fidelity as the resume PDF exporter's per-bullet <Text> elements. */
function Lines({ text, mono }: { text: string; mono: boolean }) {
  const style = mono ? styles.monoLine : styles.bodyLine;
  return (
    <>
      {text.split('\n').map((line, i) => (
        <Text key={i} style={style}>
          {line.length ? line : ' '}
        </Text>
      ))}
    </>
  );
}

/** Page content width in lib/export/teachPdf.tsx's A4 layout (595.28pt - 46pt margins each side), minus a small safety margin so the image never touches the page edge. */
const MAX_DIAGRAM_WIDTH_PT = 460;

interface RenderedDiagram {
  buffer: Buffer;
  widthPt: number;
  heightPt: number;
}

/** Rasterizes every section diagram up front (async), scaled to fit the PDF page width while preserving aspect ratio — @react-pdf/renderer's JSX tree must be built synchronously, so images can't be fetched lazily mid-render. A single diagram failure is logged and skipped (renders the section without its diagram) rather than failing the whole export. */
async function renderSectionDiagrams(projects: TeachProject[]): Promise<Map<string, RenderedDiagram>> {
  const out = new Map<string, RenderedDiagram>();
  for (const project of projects) {
    for (const section of resolveTeachSections(project)) {
      if (!section.diagram) continue;
      try {
        const { buffer, width, height } = await renderDiagramPng(section.diagram);
        const widthPt = Math.min(MAX_DIAGRAM_WIDTH_PT, width);
        const heightPt = widthPt * (height / width);
        out.set(`${project.project}::${section.key}`, { buffer, widthPt, heightPt });
      } catch (err) {
        await logExportFailure('diagram_render', { format: 'pdf', reason: err instanceof Error ? err.message : String(err) });
      }
    }
  }
  return out;
}

function SectionBlock({
  section,
  diagramKey,
  rendered,
}: {
  section: ResolvedTeachSection;
  diagramKey: string;
  rendered: Map<string, RenderedDiagram>;
}) {
  const diagram = section.diagram;
  const png = rendered.get(diagramKey);
  return (
    <View>
      {/* Order: section heading (already rendered by the caller) -> diagram title -> rendered diagram -> short explanation -> full explanation. `wrap={false}` on the diagram block keeps it intact, so react-pdf pushes it to a fresh page rather than splitting it across a page break when it doesn't fit. */}
      {diagram && png && (
        <View style={styles.diagramBlock} wrap={false}>
          <Text style={styles.diagramLabel}>{diagram.title}</Text>
          {diagram.description && <Text style={styles.diagramCaption}>{diagram.description}</Text>}
          <Image src={png.buffer} style={{ width: png.widthPt, height: png.heightPt }} />
        </View>
      )}
      <Text style={styles.sectionLabel}>{section.label}</Text>
      <Lines text={section.value} mono={section.mono} />
    </View>
  );
}

/**
 * PDF export of an already-stored Interview Prep result (teach_runs.content)
 * — no LLM call, no credit spend, pure render, standard fonts only (same
 * build-safety rationale as lib/export/pdf.tsx). One page break before each
 * project (except the first) via the `break` prop. Structured per-section
 * diagrams (2026-07-17+) are rasterized and embedded before their section's
 * explanation; legacy Mermaid-source diagrams (pre-2026-07-17 rows) are
 * exported as readable source text at the end of the project, unchanged.
 */
export async function renderTeachPdf(projects: TeachProject[], meta: TeachExportMeta): Promise<Buffer> {
  const titleLine = [meta.company, meta.role].filter(Boolean).join(' · ');
  const renderedDiagrams = await renderSectionDiagrams(projects);

  const doc = (
    <Document title="Interview Prep">
      <Page size="A4" style={styles.page} wrap>
        <Text style={styles.title}>Interview Prep</Text>
        {titleLine ? <Text style={styles.subtitle}>{titleLine}</Text> : null}
        {projects.map((project, pi) => {
          const sections = resolveTeachSections(project);
          const legacyDiagrams = project.diagrams;
          return (
            <View key={pi} break={pi > 0}>
              <Text style={styles.projectHeading}>{project.project}</Text>
              {sections.map((s) => (
                <SectionBlock key={s.key} section={s} diagramKey={`${project.project}::${s.key}`} rendered={renderedDiagrams} />
              ))}
              {legacyDiagrams ? (
                <View>
                  <Text style={styles.sectionLabel}>Diagrams (Mermaid source, legacy record)</Text>
                  {(
                    [
                      ['Structure', legacyDiagrams.class_diagram],
                      ['Flow', legacyDiagrams.sequence_diagram],
                      ['Lifecycle', legacyDiagrams.state_diagram],
                    ] as [string, string][]
                  ).map(([label, source]) =>
                    source ? (
                      <View key={label}>
                        <Text style={styles.diagramLabel}>{label}</Text>
                        <Lines text={source} mono />
                      </View>
                    ) : null
                  )}
                </View>
              ) : null}
            </View>
          );
        })}
      </Page>
    </Document>
  );

  return renderToBuffer(doc);
}
