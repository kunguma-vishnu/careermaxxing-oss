'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RewrittenResume } from '@/lib/ai';
import { getTemplate, toSections, splitSections, splitName, capToTwoPages, type TemplateId, type Section } from '@/lib/export/templates';

/**
 * Fixed print-equivalent geometry — same A4-at-96dpi conversion and page
 * margins (42pt/46pt) as components/RewritePanel.tsx's PagedResumePreview,
 * so this renders pixel-consistent with that canvas and with the actual
 * DOCX/PDF export (lib/export/docx.ts, lib/export/pdf.tsx). Kept as its OWN
 * small copy rather than importing RewritePanel's version: that component
 * also carries flag/mark highlighting, missing-field suggestion chips, and
 * page-turn pagination — all specific to the post-upload Optimize canvas,
 * none of which apply to this plain live preview, and RewritePanel backs the
 * locked Tailor-made Resume Bullet Review workflow, so it's
 * left untouched rather than refactored to share this.
 */
const A4_WIDTH_PT = 595;
const SHEET_WIDTH_PX = 794;
const PT_TO_PX = SHEET_WIDTH_PX / A4_WIDTH_PT;
const PAGE_PAD_Y = 42 * PT_TO_PX;
const PAGE_PAD_X = 46 * PT_TO_PX;
const PRINT_LINE_HEIGHT = 1.15;
const px = (pt: number) => pt * PT_TO_PX;

function PreviewSection({ s, t }: { s: Section; t: ReturnType<typeof getTemplate> }) {
  const headingCls = t.twoColumn
    ? 'border-b border-primary/50 pb-0.5 font-semibold text-primary'
    : 'border-b border-hairline pb-0.5 font-semibold';
  return (
    <div style={{ marginTop: px(t.sectionGap) }}>
      <p className={`${headingCls} ${t.uppercaseHeadings ? 'uppercase tracking-wide' : ''}`} style={{ fontSize: px(t.headingSize) }}>
        {s.heading}
      </p>
      {s.blocks.map((b, i) => (
        <div key={i} style={{ marginTop: px(5) }}>
          {b.title && (
            <p className="font-medium">
              {b.title}{' '}
              {b.subtitle && (
                <span className="italic text-sage" style={{ fontSize: px(t.bodySize - 0.5) }}>
                  ({b.subtitle})
                </span>
              )}
            </p>
          )}
          {(b.bullets ?? []).length > 0 && (
            <ul className="ml-4 list-disc text-sage">
              {(b.bullets ?? []).map((bullet, j) => (
                <li key={j}>{bullet}</li>
              ))}
            </ul>
          )}
          {b.text && <p className="text-sage">{b.text}</p>}
        </div>
      ))}
    </div>
  );
}

/**
 * Read-only, scale-to-fit "sheet" preview of a resume in one export
 * template — no pagination controls, no flags: intended for a continuously
 * updating live preview (e.g. the guided "No Resume" builder,
 * components/ResumeIntakeForm.tsx) rather than the post-generation review
 * canvas. Always capped to two pages, same as what actually exports.
 */
export default function ResumeSheetPreview({
  resume,
  template = 'classic',
  className = '',
}: {
  resume: RewrittenResume;
  template?: TemplateId;
  className?: string;
}) {
  const capped = capToTwoPages(resume);
  const t = getTemplate(template);
  const sections = toSections(capped);
  const { left, right } = splitSections(sections);
  const twoColumn = t.twoColumn === true && left.length > 0 && right.length > 0;
  const name = splitName(capped.name || 'Your Name');

  const outerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  // The sheet's own natural (unscaled) height — `transform: scale()` shrinks
  // it visually but never changes its layout box, so the outer wrapper must
  // be told the SCALED height explicitly or it either clips the sheet (too
  // short) or leaves a tall gap of dead space below it (too tall/unset).
  const [contentHeight, setContentHeight] = useState(0);

  useLayoutEffect(() => {
    const el = outerRef.current;
    if (el) setScale(el.getBoundingClientRect().width / SHEET_WIDTH_PX || 1);
  }, []);
  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setScale(w / SHEET_WIDTH_PX);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Measured synchronously (not via ResizeObserver, which only delivers
  // once an actual paint cycle runs — Safari/backgrounded-tab timing can
  // delay that past this component's needs) so the correct height is known
  // before the FIRST paint, same technique components/RewritePanel.tsx's
  // PagedResumePreview uses for its own pagination measurement.
  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (el) setContentHeight(el.offsetHeight);
  }, [capped, template, scale]);

  return (
    <div
      ref={outerRef}
      // w-full + min-w-0: the inner sheet below has a fixed 794px width, so
      // without both this box would either overflow a flex/grid ancestor or
      // (in a grid) blow the whole track out to 794px minimum — never rely
      // on the caller alone to guard against that.
      className={`w-full min-w-0 overflow-hidden rounded-lg border border-hairline bg-bg ${className}`}
      style={{ height: contentHeight > 0 ? contentHeight * scale : undefined }}
    >
      <div
        ref={sheetRef}
        style={{
          width: SHEET_WIDTH_PX,
          padding: `${PAGE_PAD_Y}px ${PAGE_PAD_X}px`,
          fontSize: px(t.bodySize),
          lineHeight: PRINT_LINE_HEIGHT,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}>
        <div className={t.serif ? 'font-serif' : ''}>
          <div className={t.centerName ? 'text-center' : ''}>
            {t.twoColumn ? (
              <p className="font-semibold" style={{ fontSize: px(t.nameSize) }}>
                {name.first} {name.last && <span className="text-primary">{name.last}</span>}
              </p>
            ) : (
              <p className="font-semibold" style={{ fontSize: px(t.nameSize) }}>
                {capped.name || 'Your Name'}
              </p>
            )}
            {capped.headline && <p className="italic text-sage">{capped.headline}</p>}
            <p className="text-sage" style={{ fontSize: px(t.bodySize - 0.5), marginBottom: px(t.sectionGap * 0.6) }}>
              {capped.contact || 'Email | Phone | City'}
            </p>
          </div>
          {twoColumn ? (
            <div className="flex gap-4">
              <div className="w-1/3 flex-none">
                {left.map((s, i) => (
                  <PreviewSection key={i} s={s} t={t} />
                ))}
              </div>
              <div className="min-w-0 flex-1 border-l border-hairline pl-4">
                {right.map((s, i) => (
                  <PreviewSection key={i} s={s} t={t} />
                ))}
              </div>
            </div>
          ) : (
            sections.map((s, i) => <PreviewSection key={i} s={s} t={t} />)
          )}
        </div>
      </div>
    </div>
  );
}
