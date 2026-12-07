// Explicit React import: Next.js/SWC use the automatic JSX runtime (doesn't
// need this), but the esbuild-based `tsx` loader that runs this repo's tests
// (see tests/pdf-export.test.ts) uses the classic runtime by default, which
// compiles JSX below to React.createElement(...) calls that need React in
// scope. Harmless either way — an explicit import never breaks the automatic
// runtime.
import React from 'react';
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from '@react-pdf/renderer';
import type { RewrittenResume } from '@/lib/ai';
import { toSections, splitSections, splitName, capToTwoPages, type TemplateSpec, type Section } from './templates';

/**
 * PDF export using @react-pdf/renderer (Node-only, no LLM, no credits — pure
 * render of the already-saved resume JSON, same content/template contract as
 * lib/export/docx.ts). Uses ONLY the 14 standard PDF fonts (Helvetica/
 * Times-Roman families) by referencing their names as strings — no
 * Font.register(), no external font/asset files read at request time. This
 * matters on Vercel: an earlier PDF export attempt (pdf-lib, removed pre-MVP —
 * see docs/PROJECT_STATE.md "Known bugs or risks") broke the Next.js build;
 * @react-pdf/renderer's standard-font path avoids the runtime-file-resolution
 * failure mode entirely, so this is safe to bundle as a normal server-only
 * dependency (see next.config.mjs serverComponentsExternalPackages).
 */

function fontFamily(t: TemplateSpec, opts: { bold?: boolean; italic?: boolean } = {}): string {
  if (t.serif) {
    if (opts.bold && opts.italic) return 'Times-BoldItalic';
    if (opts.bold) return 'Times-Bold';
    if (opts.italic) return 'Times-Italic';
    return 'Times-Roman';
  }
  if (opts.bold && opts.italic) return 'Helvetica-BoldOblique';
  if (opts.bold) return 'Helvetica-Bold';
  if (opts.italic) return 'Helvetica-Oblique';
  return 'Helvetica';
}

export async function renderPdf(resumeIn: RewrittenResume, t: TemplateSpec): Promise<Buffer> {
  // Same content budget as the DOCX export, so PDF/DOCX stay consistent
  // artifacts of the same "create resume" result — see templates.ts.
  const resume = capToTwoPages(resumeIn);
  const sections = toSections(resume);

  const accent = t.accentColor ?? '#000000';

  const styles = StyleSheet.create({
    page: {
      paddingTop: 42,
      paddingBottom: 42,
      paddingHorizontal: 46,
      fontFamily: fontFamily(t),
    },
    name: {
      fontSize: t.nameSize,
      fontFamily: fontFamily(t, { bold: true }),
      textAlign: t.centerName ? 'center' : 'left',
    },
    headline: {
      fontSize: t.bodySize,
      fontFamily: fontFamily(t, { italic: true }),
      textAlign: t.centerName ? 'center' : 'left',
      marginTop: 2,
    },
    contact: {
      fontSize: Math.max(6, t.bodySize - 0.5),
      textAlign: t.centerName ? 'center' : 'left',
      marginTop: 2,
      marginBottom: t.sectionGap * 0.6,
      color: '#444444',
    },
    heading: {
      fontSize: t.headingSize,
      fontFamily: fontFamily(t, { bold: true }),
      marginTop: t.sectionGap,
      marginBottom: 4,
      paddingBottom: 2,
      borderBottomWidth: 0.75,
      borderBottomColor: '#999999',
      // react-pdf's Style type doesn't include CSS's literal union for this
      // prop; the runtime accepts the standard string values.
      textTransform: t.uppercaseHeadings ? 'uppercase' : undefined,
    },
    block: { marginTop: 5 },
    blockTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
    blockTitle: { fontSize: t.bodySize, fontFamily: fontFamily(t, { bold: true }) },
    blockSubtitle: {
      fontSize: Math.max(6, t.bodySize - 0.5),
      fontFamily: fontFamily(t, { italic: true }),
      marginLeft: 6,
      color: '#444444',
    },
    bulletRow: { flexDirection: 'row', marginTop: t.lineGap * 0.6 },
    bulletDot: { fontSize: t.bodySize, width: 10 },
    // 1.15 = Word's effective single spacing. The DOCX export sets no line
    // spacing (inheriting that default), so the PDF must match it or the same
    // capped content paginates differently across the two artifacts — at 1.35
    // a full classic resume ran ~17% taller and spilled onto a second page
    // that the DOCX (and the on-screen preview) didn't have.
    bulletText: { fontSize: t.bodySize, flex: 1, lineHeight: 1.15 },
    text: { fontSize: t.bodySize, marginTop: t.lineGap * 0.6, lineHeight: 1.15 },

    // Two-column ("Deedy") extras — only used when t.twoColumn is set.
    nameFirst: { color: '#333333' },
    nameLast: { color: accent },
    columns: { flexDirection: 'row', marginTop: t.sectionGap * 0.4 },
    leftCol: { width: '33%', paddingRight: 12 },
    rightCol: { flex: 1, paddingLeft: 14, borderLeftWidth: 0.75, borderLeftColor: '#dddddd' },
    accentHeading: {
      fontSize: t.headingSize,
      fontFamily: fontFamily(t, { bold: true }),
      color: accent,
      marginTop: t.sectionGap,
      marginBottom: 4,
      paddingBottom: 2,
      borderBottomWidth: 0.75,
      borderBottomColor: accent,
      textTransform: t.uppercaseHeadings ? 'uppercase' : undefined,
    },
  });

  const heading = (text: string) => (t.uppercaseHeadings ? text.toUpperCase() : text);

  // Shared section renderer, reused by the single-column body and by each
  // column of the two-column layout. `headingStyle` differs (accent vs plain)
  // but the block/bullet/text markup is identical.
  const renderSection = (section: Section, si: number, headingStyle: typeof styles.heading) => (
    <View key={si}>
      <Text style={headingStyle}>{heading(section.heading)}</Text>
      {section.blocks.map((block, bi) => (
        // wrap={false}: keep one experience/project entry (title + bullets)
        // together rather than splitting it across a page boundary — "no
        // sections cut across pages where reasonably avoidable". The section
        // itself still flows/paginates normally.
        <View key={bi} style={styles.block} wrap={false}>
          {block.title ? (
            <View style={styles.blockTitleRow}>
              <Text style={styles.blockTitle}>{block.title}</Text>
              {block.subtitle ? <Text style={styles.blockSubtitle}>{block.subtitle}</Text> : null}
            </View>
          ) : null}
          {(block.bullets ?? []).map((bullet, li) => (
            <View key={li} style={styles.bulletRow}>
              <Text style={styles.bulletDot}>{'•'}</Text>
              <Text style={styles.bulletText}>{bullet}</Text>
            </View>
          ))}
          {block.text ? <Text style={styles.text}>{block.text}</Text> : null}
        </View>
      ))}
    </View>
  );

  const header = (() => {
    if (!t.twoColumn) return <Text style={styles.name}>{resume.name}</Text>;
    // Deedy-style two-tone name: given names in dark grey, surname in accent.
    const { first, last } = splitName(resume.name);
    return (
      <Text style={styles.name}>
        <Text style={styles.nameFirst}>{first}</Text>
        {last ? <Text style={styles.nameLast}>{first ? ` ${last}` : last}</Text> : null}
      </Text>
    );
  })();

  let body: React.ReactNode;
  if (t.twoColumn) {
    const { left, right } = splitSections(sections);
    // Degrade to a single flowing column if either rail is empty, so a resume
    // missing all reference sections (or all narrative ones) never renders a
    // dead, empty column.
    if (left.length === 0 || right.length === 0) {
      body = (left.length ? left : right).map((s, si) => renderSection(s, si, styles.accentHeading));
    } else {
      body = (
        <View style={styles.columns}>
          <View style={styles.leftCol}>{left.map((s, si) => renderSection(s, si, styles.accentHeading))}</View>
          <View style={styles.rightCol}>{right.map((s, si) => renderSection(s, si, styles.accentHeading))}</View>
        </View>
      );
    }
  } else {
    body = sections.map((s, si) => renderSection(s, si, styles.heading));
  }

  const doc = (
    <Document title={resume.name || 'Resume'}>
      <Page size="A4" style={styles.page} wrap>
        {header}
        {resume.headline ? <Text style={styles.headline}>{resume.headline}</Text> : null}
        {resume.contact ? <Text style={styles.contact}>{resume.contact}</Text> : null}
        {body}
      </Page>
    </Document>
  );

  return renderToBuffer(doc);
}
