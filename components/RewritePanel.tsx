'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { RewrittenResume } from '@/lib/ai';
import {
  getTemplate,
  toSections,
  splitSections,
  splitName,
  capToTwoPages,
  type Section,
  type TemplateSpec,
} from '@/lib/export/templates';
import TemplatePicker, { type TemplateChoice } from '@/components/TemplatePicker';
import ConfirmChangesModal from '@/components/ConfirmChangesModal';
import ConfirmModal from '@/components/ConfirmModal';
import ErrorModal, { type ErrorModalKind } from '@/components/ErrorModal';
import ResumeFlagModal, { type FlagLike } from '@/components/ResumeFlagModal';
import { applyFlagFix, readFlagPath, type ResumeFlag } from '@/lib/resumeFlags';
import { matchPreGenFlags, matchKeywordPlacements, type PreGenFlag } from '@/lib/preGenFlags';
import { findMissingContactFields, type MissingContactField } from '@/lib/missingContactFields';
import { CREDIT_COSTS } from '@/lib/pricing';
import { notifyCreditsChanged } from '@/lib/creditsBus';
import { fmtDateTime } from '@/lib/dateFormat';
import { trackEvent } from '@/lib/analytics/client';
import LoadingBar from '@/components/LoadingBar';
import Spinner from '@/components/Spinner';
import StableButtonLabel from '@/components/StableButtonLabel';
import {
  REWRITE_STAGES,
  REWRITE_STAGE_ICONS,
  TARGET_STATE_STAGES,
  TARGET_STATE_STAGE_ICONS,
} from '@/lib/aiLoadingStages';
import { useMeasuredWidth } from '@/lib/useMeasuredWidth';
import type { PlannedChanges } from '@/lib/matchPlan';

const inputCls =
  'w-full rounded border border-hairline bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-amber';
const taCls = inputCls + ' resize-y';

const EMPTY_PLAN: PlannedChanges = { bullets: [], keywords: [] };

export type Variant = 'standard' | 'target_state';

/** A resume already created for this match/audit — either just generated this session, or loaded from History with its original creation date. */
export interface ExistingResume {
  id: string;
  resume: RewrittenResume;
  /** Resume-canvas problem flags (lib/resumeFlags.ts) — only ever populated for the standard/"Optimized Resume" variant; empty for Tailor-made Resume and older/legacy rows. */
  flags?: ResumeFlag[];
  created_at?: string;
}

/**
 * A rendering-only annotation for one path on the canvas — unifies the two
 * flag sources (post-generation ResumeFlag, pre-generation PreGenFlag) into
 * one shape PreviewSection/ResumePreview/PagedResumePreview render against,
 * so neither the wash styling nor the pagination/template plumbing needs to
 * know which source produced a given spot. `accepted` has no `onClick` —
 * once resolved, a spot is a persistent marker, not an action target.
 */
interface CanvasMark {
  tone: 'critical' | 'warning' | 'accepted';
  title?: string;
  onClick?: () => void;
}

/**
 * Highlighter-marker style: a translucent color wash directly behind the
 * flagged text (like a highlighter pen), never a bordered block. Red/orange
 * = needs attention (critical/warning), green = accepted — and STAYS green
 * after a fix is applied rather than reverting to plain text, as a lasting
 * "improved" marker.
 */
const MARK_CLS: Record<CanvasMark['tone'], string> = {
  critical: 'cursor-pointer rounded px-0.5 -mx-0.5 bg-danger/25 hover:bg-danger/40',
  warning: 'cursor-pointer rounded px-0.5 -mx-0.5 bg-warning/25 hover:bg-warning/40',
  accepted: 'rounded px-0.5 -mx-0.5 bg-success/25',
};

/** The full editable form for a resume draft — shared by whichever variant is currently being edited. */
function ResumeEditor({ draft, setDraft }: { draft: RewrittenResume; setDraft: (r: RewrittenResume) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <input
        className={inputCls + ' text-lg font-semibold'}
        value={draft.name}
        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        placeholder="Name"
      />
      <input
        className={inputCls + ' italic'}
        value={draft.headline}
        onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
        placeholder="Headline"
      />
      <input
        className={inputCls}
        value={draft.contact}
        onChange={(e) => setDraft({ ...draft, contact: e.target.value })}
        placeholder="Contact line"
      />
      <div>
        <p className="readout mb-1 text-sage">Summary</p>
        <textarea
          className={taCls}
          rows={3}
          value={draft.summary}
          onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
        />
      </div>

      {draft.skills?.length > 0 && (
        <div>
          <p className="readout mb-1 text-sage">Skills</p>
          <div className="flex flex-col gap-2">
            {draft.skills.map((s, i) => (
              <div key={i} className="flex flex-wrap gap-2">
                <input
                  className={inputCls + ' sm:w-40 sm:flex-none'}
                  value={s.category}
                  onChange={(e) => {
                    const skills = [...draft.skills];
                    skills[i] = { ...skills[i], category: e.target.value };
                    setDraft({ ...draft, skills });
                  }}
                />
                <input
                  className={inputCls}
                  value={s.items.join(', ')}
                  onChange={(e) => {
                    const skills = [...draft.skills];
                    skills[i] = {
                      ...skills[i],
                      items: e.target.value.split(',').map((x) => x.trim()).filter(Boolean),
                    };
                    setDraft({ ...draft, skills });
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {draft.experience?.map((e, i) => (
        <div key={i} className="rounded border border-hairline p-3">
          <div className="mb-2 flex flex-wrap gap-2 sm:flex-nowrap">
            <input
              className={inputCls}
              value={e.role}
              placeholder="Role"
              onChange={(ev) => {
                const experience = [...draft.experience];
                experience[i] = { ...experience[i], role: ev.target.value };
                setDraft({ ...draft, experience });
              }}
            />
            <input
              className={inputCls}
              value={e.company}
              placeholder="Company"
              onChange={(ev) => {
                const experience = [...draft.experience];
                experience[i] = { ...experience[i], company: ev.target.value };
                setDraft({ ...draft, experience });
              }}
            />
            <input
              className={inputCls + ' sm:w-32 sm:flex-none'}
              value={e.dates}
              placeholder="Dates"
              onChange={(ev) => {
                const experience = [...draft.experience];
                experience[i] = { ...experience[i], dates: ev.target.value };
                setDraft({ ...draft, experience });
              }}
            />
          </div>
          <textarea
            className={taCls}
            rows={Math.max(2, e.bullets.length)}
            value={e.bullets.join('\n')}
            placeholder="One bullet per line"
            onChange={(ev) => {
              const experience = [...draft.experience];
              experience[i] = { ...experience[i], bullets: ev.target.value.split('\n') };
              setDraft({ ...draft, experience });
            }}
          />
        </div>
      ))}

      {draft.projects?.map((p, i) => (
        <div key={i} className="rounded border border-hairline p-3">
          <div className="mb-2 flex flex-wrap gap-2 sm:flex-nowrap">
            <input
              className={inputCls}
              value={p.name}
              placeholder="Project name"
              onChange={(ev) => {
                const projects = [...draft.projects];
                projects[i] = { ...projects[i], name: ev.target.value };
                setDraft({ ...draft, projects });
              }}
            />
            <input
              className={inputCls}
              value={p.tech}
              placeholder="Tech"
              onChange={(ev) => {
                const projects = [...draft.projects];
                projects[i] = { ...projects[i], tech: ev.target.value };
                setDraft({ ...draft, projects });
              }}
            />
          </div>
          <textarea
            className={taCls}
            rows={Math.max(2, p.bullets.length)}
            placeholder="One bullet per line"
            value={p.bullets.join('\n')}
            onChange={(ev) => {
              const projects = [...draft.projects];
              projects[i] = { ...projects[i], bullets: ev.target.value.split('\n') };
              setDraft({ ...draft, projects });
            }}
          />
        </div>
      ))}

      {draft.certifications?.length > 0 && (
        <div>
          <p className="readout mb-1 text-sage">Certifications</p>
          <textarea
            className={taCls}
            rows={Math.max(2, draft.certifications.length)}
            value={draft.certifications.join('\n')}
            onChange={(e) => setDraft({ ...draft, certifications: e.target.value.split('\n') })}
          />
        </div>
      )}

      {draft.achievements?.length > 0 && (
        <div>
          <p className="readout mb-1 text-sage">Achievements</p>
          <textarea
            className={taCls}
            rows={Math.max(2, draft.achievements.length)}
            value={draft.achievements.join('\n')}
            onChange={(e) => setDraft({ ...draft, achievements: e.target.value.split('\n') })}
          />
        </div>
      )}

      {draft.other_sections?.map((sec, i) => (
        <div key={i}>
          <p className="readout mb-1 text-sage">{sec.heading}</p>
          <textarea
            className={taCls}
            rows={Math.max(2, sec.items.length)}
            value={sec.items.join('\n')}
            onChange={(e) => {
              const other_sections = [...draft.other_sections];
              other_sections[i] = { ...other_sections[i], items: e.target.value.split('\n') };
              setDraft({ ...draft, other_sections });
            }}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * Read-only preview of a resume — shared by whichever variant isn't currently
 * being edited. Renders from the SAME section model and template spec as the
 * DOCX/PDF exporters (lib/export/templates.ts), so what the user sees on
 * screen follows the selected template exactly like the downloaded file does:
 * Classic = serif + centered header, Compact = tight sans + uppercase
 * headings, Two-Column = left reference rail / right narrative column with the
 * two-tone name. Export accent hexes stay out of the app UI — the accent maps
 * to the `primary` token here.
 */
/**
 * Print-equivalent preview geometry. The preview sheet is laid out at a FIXED
 * 794 CSS px — an A4 page (210mm) at 96dpi — and every size below is the
 * TemplateSpec's pt value converted at that ratio, with the page padding
 * mirroring lib/export/pdf.tsx's (42pt / 46pt) and the 1.15 line height both
 * exporters use. Page breaks are therefore computed on the SAME proportions
 * as the printed page no matter how wide the panel is; the whole sheet is
 * then uniformly scale()d to fit the panel for display. This is what keeps
 * the preview's "Page N of M" equal to the exported artifact's page count.
 */
const A4_WIDTH_PT = 595;
const SHEET_WIDTH_PX = 794;
const PT_TO_PX = SHEET_WIDTH_PX / A4_WIDTH_PT;
const SHEET_HEIGHT_PX = SHEET_WIDTH_PX * (297 / 210);
const PAGE_PAD_Y = 42 * PT_TO_PX;
const PAGE_PAD_X = 46 * PT_TO_PX;
const px = (pt: number) => pt * PT_TO_PX;
const PRINT_LINE_HEIGHT = 1.15;

function PreviewSection({
  s,
  t,
  measure = true,
  marksByPath,
}: {
  s: Section;
  t: TemplateSpec;
  measure?: boolean;
  /** Canvas marks keyed by their `path` (see CanvasMark) — undefined outside the canvas context (e.g. plain export preview with nothing to highlight). */
  marksByPath?: Map<string, CanvasMark>;
}) {
  const headingCls = t.twoColumn
    ? 'border-b border-primary/50 pb-0.5 font-semibold text-primary'
    : 'border-b border-hairline pb-0.5 font-semibold';
  // `measure`-tagged blocks are what PagedResumePreview below paginates on —
  // an atomic unit (a section heading, or one experience/project entry) never
  // splits across a page break, mirroring lib/export/pdf.tsx's per-block
  // `wrap={false}`. Two-column left-rail sections pass measure={false} since
  // pagination is driven by the right (narrative) column — see that
  // component's doc comment.
  const blockProps = measure ? { 'data-pblock': true } : {};
  return (
    <div style={{ marginTop: px(t.sectionGap) }}>
      <p
        {...blockProps}
        className={`${headingCls} ${t.uppercaseHeadings ? 'uppercase tracking-wide' : ''}`}
        style={{ fontSize: px(t.headingSize) }}
      >
        {s.heading}
      </p>
      {s.blocks.map((b, i) => {
        const textMark = b.textPath ? marksByPath?.get(b.textPath) : undefined;
        return (
          <div key={i} {...blockProps} style={{ marginTop: px(5) }}>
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
                {(b.bullets ?? []).map((bullet, j) => {
                  const path = b.bulletPaths?.[j];
                  const mark = path ? marksByPath?.get(path) : undefined;
                  return (
                    <li key={j} className={mark ? MARK_CLS[mark.tone] : undefined} title={mark?.title} onClick={mark?.onClick}>
                      {bullet}
                    </li>
                  );
                })}
              </ul>
            )}
            {b.text && (
              <p className={`text-sage ${textMark ? MARK_CLS[textMark.tone] : ''}`} title={textMark?.title} onClick={textMark?.onClick}>
                {b.text}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Inline missing-contact-field placeholders — see lib/missingContactFields.ts. Rendered directly in the header, next to the real contact line, at the position that field would actually occupy once added. */
interface MissingFieldInline {
  fields: MissingContactField[];
  accepted: Map<string, string>;
  onOpen: (f: MissingContactField) => void;
}

/** Inline "add to Skills" placeholders — grouped by the resume's own matched category (see lib/preGenFlags.ts's matchKeywordPlacements) so each suggestion renders inside the exact category line it would be added to; `ungrouped` covers anything with no confident category match. */
interface SkillSuggestionsInline {
  byCategory: Map<string, string[]>;
  ungrouped: string[];
  accepted: Set<string>;
  dismissed: Set<string>;
  onAccept: (k: string) => void;
  onDismiss: (k: string) => void;
}

/**
 * Renders one skill category exactly like PreviewSection would (same
 * `"Category: item, item"` inline text, same data-pblock pagination unit),
 * but built directly off `skills` instead of toSections()'s pre-joined text
 * block — the only way to append per-category suggestion chips in place.
 * With `suggestions` omitted (every non-canvas/post-generation call site)
 * this looks pixel-identical to the plain toSections() rendering.
 */
function SkillsCanvasSection({
  skills,
  t,
  measure = true,
  suggestions,
}: {
  skills: RewrittenResume['skills'];
  t: TemplateSpec;
  measure?: boolean;
  suggestions?: SkillSuggestionsInline;
}) {
  const headingCls = t.twoColumn
    ? 'border-b border-primary/50 pb-0.5 font-semibold text-primary'
    : 'border-b border-hairline pb-0.5 font-semibold';
  const blockProps = measure ? { 'data-pblock': true } : {};
  const ungroupedVisible = suggestions ? suggestions.ungrouped.filter((k) => !suggestions.dismissed.has(k)) : [];
  return (
    <div style={{ marginTop: px(t.sectionGap) }}>
      <p
        {...blockProps}
        className={`${headingCls} ${t.uppercaseHeadings ? 'uppercase tracking-wide' : ''}`}
        style={{ fontSize: px(t.headingSize) }}
      >
        Skills
      </p>
      {skills.map((s, i) => {
        const suggested = suggestions
          ? (suggestions.byCategory.get(s.category) ?? []).filter((k) => !suggestions.dismissed.has(k))
          : [];
        return (
          <div key={i} {...blockProps} style={{ marginTop: px(5) }}>
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-sage">
              <span>
                {s.category}: {s.items.join(', ')}
              </span>
              {suggested.length > 0 && (
                <KeywordChipRow
                  keywords={suggested}
                  accepted={suggestions!.accepted}
                  onAccept={suggestions!.onAccept}
                  onDismiss={suggestions!.onDismiss}
                />
              )}
            </div>
          </div>
        );
      })}
      {ungroupedVisible.length > 0 && (
        <div {...blockProps} style={{ marginTop: px(5) }}>
          <p className="mb-1 text-[0.85em] text-mist">Other suggested skills</p>
          <KeywordChipRow
            keywords={ungroupedVisible}
            accepted={suggestions!.accepted}
            onAccept={suggestions!.onAccept}
            onDismiss={suggestions!.onDismiss}
          />
        </div>
      )}
    </div>
  );
}

function ResumePreview({
  r,
  template,
  marksByPath,
  missingFields,
  skillSuggestions,
}: {
  r: RewrittenResume;
  template: TemplateChoice;
  marksByPath?: Map<string, CanvasMark>;
  missingFields?: MissingFieldInline;
  skillSuggestions?: SkillSuggestionsInline;
}) {
  const t = getTemplate(template);
  const sections = toSections(r);
  const { left, right } = splitSections(sections);
  // Mirror the exporters: degrade to a single column when either rail is empty.
  const twoColumn = t.twoColumn === true && left.length > 0 && right.length > 0;
  const name = splitName(r.name);
  const headlineMark = marksByPath?.get('headline');

  // Skills is the one section rendered specially (chips can't come from
  // toSections()'s pre-joined text) — everything else still goes through
  // the generic PreviewSection/marksByPath path unchanged.
  const renderSection = (s: Section, i: number, measure: boolean) =>
    s.heading === 'Skills' ? (
      <SkillsCanvasSection key={i} skills={r.skills} t={t} measure={measure} suggestions={skillSuggestions} />
    ) : (
      <PreviewSection key={i} s={s} t={t} measure={measure} marksByPath={marksByPath} />
    );

  return (
    <div className={t.serif ? 'font-serif' : ''}>
      <div data-pblock className={t.centerName ? 'text-center' : ''}>
        {t.twoColumn ? (
          <p className="font-semibold" style={{ fontSize: px(t.nameSize) }}>
            {name.first} {name.last && <span className="text-primary">{name.last}</span>}
          </p>
        ) : (
          <p className="font-semibold" style={{ fontSize: px(t.nameSize) }}>
            {r.name}
          </p>
        )}
        <p
          className={`italic text-sage ${headlineMark ? MARK_CLS[headlineMark.tone] : ''}`}
          title={headlineMark?.title}
          onClick={headlineMark?.onClick}
        >
          {r.headline}
        </p>
        <div
          className={`flex flex-wrap items-center gap-1.5 text-sage ${t.centerName ? 'justify-center' : ''}`}
          style={{ fontSize: px(t.bodySize - 0.5), marginBottom: px(t.sectionGap * 0.6) }}
        >
          <span>{r.contact}</span>
          {missingFields?.fields.map((f) => {
            const value = missingFields.accepted.get(f.field);
            return (
              <span
                key={f.field}
                onClick={!value ? () => missingFields.onOpen(f) : undefined}
                title={value ? undefined : f.severity === 'critical' ? 'Missing. Recruiters expect this' : 'Missing. Optional, but worth adding'}
                className={`rounded-full border px-2 py-0.5 text-[0.85em] ${
                  value ? 'border-success/30 bg-success/15 text-success' : `border-dashed ${MISSING_FIELD_CLS[f.severity]}`
                }`}
              >
                {value ? `✓ ${f.label}: ${value}` : `+ Add ${f.label}`}
              </span>
            );
          })}
        </div>
      </div>
      {twoColumn ? (
        <div className="flex gap-4">
          <div className="w-1/3 flex-none">{left.map((s, i) => renderSection(s, i, false))}</div>
          <div className="min-w-0 flex-1 border-l border-hairline pl-4">
            {right.map((s, i) => renderSection(s, i, true))}
          </div>
        </div>
      ) : (
        sections.map((s, i) => renderSection(s, i, true))
      )}
    </div>
  );
}

/**
 * Wraps ResumePreview with print-style pagination instead of one long scroll
 * or silent truncation: applies the SAME capToTwoPages cap the DOCX/PDF
 * exporters use (so the preview's page count matches what actually gets
 * downloaded), then measures the rendered `[data-pblock]` units after layout
 * and slices them into pages that never split a block, showing one page at a
 * time with Page N of M controls.
 */
function PagedResumePreview({
  r,
  template,
  marksByPath,
  missingFields,
  skillSuggestions,
  uncapped,
}: {
  r: RewrittenResume;
  template: TemplateChoice;
  marksByPath?: Map<string, CanvasMark>;
  missingFields?: MissingFieldInline;
  skillSuggestions?: SkillSuggestionsInline;
  /**
   * Skips capToTwoPages entirely — for the PRE-generation canvas, whose
   * whole premise is showing the real, complete original resume. Applying
   * the export page-budget caps there silently truncated real content (a
   * confirmed bug: a resume's 5th bullet in one entry vanished from the
   * canvas because MAX_BULLETS_PER_ENTRY=4, even though the structuring
   * model had returned it correctly). Post-generation (ResumeCard) never
   * sets this — capping stays correct there, matching what actually exports.
   */
  uncapped?: boolean;
}) {
  const capped = useMemo(() => (uncapped ? r : capToTwoPages(r)), [r, uncapped]);
  const t = getTemplate(template);
  const outerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [panelWidth, setPanelWidth] = useState(0);
  // Break offsets are TEXT-relative layout px on the fixed-width sheet (0 =
  // just below the top page margin), so they are device-independent — the
  // same content always paginates identically, matching the exported file.
  const [breaks, setBreaks] = useState<number[]>([0]);
  const [totalHeight, setTotalHeight] = useState(0);
  const [page, setPage] = useState(0);

  useLayoutEffect(() => {
    const el = outerRef.current;
    if (el) setPanelWidth(el.getBoundingClientRect().width);
  }, []);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setPanelWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) {
      setBreaks([0]);
      setTotalHeight(0);
      return;
    }
    const sheetRect = sheet.getBoundingClientRect();
    // getBoundingClientRect values are post-scale(); dividing deltas by the
    // current scale recovers the un-scaled layout offsets.
    const scaleNow = sheetRect.width / SHEET_WIDTH_PX || 1;
    const textCapacity = SHEET_HEIGHT_PX - 2 * PAGE_PAD_Y;
    const blocks = Array.from(sheet.querySelectorAll<HTMLElement>('[data-pblock]'));
    const next: number[] = [0];
    let pageStart = 0;
    for (const el of blocks) {
      const rect = el.getBoundingClientRect();
      const top = (rect.top - sheetRect.top) / scaleNow - PAGE_PAD_Y;
      const bottom = (rect.bottom - sheetRect.top) / scaleNow - PAGE_PAD_Y;
      // Start a new page at this block if it wouldn't fit on the current one
      // — `top > pageStart` guards a single block taller than a whole page
      // from looping forever re-breaking on itself.
      if (bottom - pageStart > textCapacity && top > pageStart) {
        pageStart = top;
        next.push(pageStart);
      }
    }
    setBreaks(next);
    setTotalHeight(sheet.offsetHeight);
    setPage(0);
  }, [capped, template]);

  const scale = panelWidth > 0 ? panelWidth / SHEET_WIDTH_PX : 1;
  const pageCount = breaks.length;
  const safePage = Math.min(page, pageCount - 1);
  const isLast = safePage === pageCount - 1;
  // A page's VISIBLE height is the top page margin plus the actual span to
  // its next break (or to the sheet's true end, bottom margin included, on
  // the last page) — never the constant nominal page height used to decide
  // where breaks go. Clipping to the nominal height instead would show a
  // sliver of the next page's first block (it may start before that nominal
  // boundary) and then render it again in full at the top of the next page.
  const layoutSpan =
    totalHeight > 0
      ? isLast
        ? totalHeight - breaks[safePage]
        : PAGE_PAD_Y + (breaks[safePage + 1] - breaks[safePage])
      : SHEET_HEIGHT_PX;

  return (
    <div>
      <div
        ref={outerRef}
        className="overflow-hidden rounded border border-hairline bg-bg"
        style={{ height: layoutSpan * scale }}
      >
        <div
          ref={sheetRef}
          style={{
            width: SHEET_WIDTH_PX,
            padding: `${PAGE_PAD_Y}px ${PAGE_PAD_X}px`,
            fontSize: px(t.bodySize),
            lineHeight: PRINT_LINE_HEIGHT,
            transform: `scale(${scale}) translateY(-${breaks[safePage] ?? 0}px)`,
            transformOrigin: 'top left',
          }}
        >
          <ResumePreview
            r={capped}
            template={template}
            marksByPath={marksByPath}
            missingFields={missingFields}
            skillSuggestions={skillSuggestions}
          />
        </div>
      </div>
      {pageCount > 1 && (
        <div className="mt-2 flex items-center justify-center gap-3 text-xs text-sage">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={safePage === 0}
            className="rounded border border-hairline px-2.5 py-1 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>
          <span>
            Page {safePage + 1} of {pageCount}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            disabled={safePage === pageCount - 1}
            className="rounded border border-hairline px-2.5 py-1 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Mobile-only fallback for the resume canvas's highlighted spots: at
 * shrunk-to-375px scale, a scaled-down A4 sheet's inline highlights are too
 * small to reliably tap. Rather than a literal shrunk document being the
 * only way in, this flat tappable list (same visual language as the
 * sidebar's "Issues found" card) is the primary mobile path to the same
 * click-to-fix modal — the canvas itself still renders on mobile too
 * (PagedResumePreview already scales to its container), this is additive.
 */
function FlagList({ flags, onFlagClick }: { flags: ResumeFlag[]; onFlagClick: (flag: ResumeFlag) => void }) {
  if (flags.length === 0) return null;
  return (
    <div className="mt-4 lg:hidden">
      <p className="readout mb-2 text-mist">Problems on this resume</p>
      <div className="flex flex-col gap-2">
        {flags.map((f, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onFlagClick(f)}
            className="flex items-start gap-2 rounded-lg border border-hairline px-3 py-2 text-left hover:border-primary"
          >
            <span
              className={`mt-1 h-2 w-2 flex-none rounded-full ${f.severity === 'critical' ? 'bg-danger' : 'bg-warning'}`}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-ink">{f.issue}</span>
              <span className="block truncate text-xs text-mist">{f.suggested}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Mobile-only fallback for the PRE-generation canvas's highlighted spots —
 * same rationale as FlagList above (a scaled-down A4 sheet's inline
 * highlights are too small to reliably tap at 375px), same visual language.
 * Only lists still-pending flags; accepted ones already show as a
 * persistent green mark on the canvas itself and don't need a tap target.
 */
function PreGenFlagList({
  flags,
  accepted,
  onFlagClick,
}: {
  flags: PreGenFlag[];
  accepted: Map<string, { path: string; text: string }>;
  onFlagClick: (flag: PreGenFlag) => void;
}) {
  const pending = flags.filter((f) => !accepted.has(f.original));
  if (pending.length === 0) return null;
  return (
    <div className="mt-4 lg:hidden">
      <p className="readout mb-2 text-mist">Suggested fixes for this resume</p>
      <div className="flex flex-col gap-2">
        {pending.map((f, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onFlagClick(f)}
            className="flex items-start gap-2 rounded-lg border border-hairline px-3 py-2 text-left hover:border-primary"
          >
            <span className="mt-1 h-2 w-2 flex-none rounded-full bg-danger" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium text-ink">{f.current}</span>
              <span className="block truncate text-xs text-success">{f.suggested}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Mobile-only fallback for the inline missing-contact-field placeholders now
 * embedded in the canvas header (ResumePreview) — same tap-ability rationale
 * as FlagList/PreGenFlagList above. Only lists still-pending (not yet typed
 * in) fields; an accepted one already shows as a green chip right in the
 * header and doesn't need a second tap target.
 */
function MissingFieldMobileList({
  fields,
  accepted,
  onOpen,
}: {
  fields: MissingContactField[];
  accepted: Map<string, string>;
  onOpen: (f: MissingContactField) => void;
}) {
  const pending = fields.filter((f) => !accepted.has(f.field));
  if (pending.length === 0) return null;
  return (
    <div className="mt-4 lg:hidden">
      <p className="readout mb-2 text-mist">Missing from your resume</p>
      <div className="flex flex-wrap gap-2">
        {pending.map((f) => (
          <button
            key={f.field}
            type="button"
            onClick={() => onOpen(f)}
            className={`rounded-full border px-2.5 py-1 text-xs ${MISSING_FIELD_CLS[f.severity]}`}
          >
            + Add {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Mobile-only fallback for the inline "add to Skills" suggestion chips now
 * embedded per-category in the canvas — same rationale as the other mobile
 * fallbacks above. Flattens the grouping (the category context is visible
 * right there on the canvas; a flat list is simplest for a tap target) and
 * excludes anything already accepted, same convention as PreGenFlagList.
 */
function SkillSuggestionMobileList({
  byCategory,
  ungrouped,
  accepted,
  dismissed,
  onAccept,
  onDismiss,
}: {
  byCategory: Map<string, string[]>;
  ungrouped: string[];
  accepted: Set<string>;
  dismissed: Set<string>;
  onAccept: (k: string) => void;
  onDismiss: (k: string) => void;
}) {
  const all = [...Array.from(byCategory.values()).flat(), ...ungrouped].filter(
    (k) => !dismissed.has(k) && !accepted.has(k),
  );
  if (all.length === 0) return null;
  return (
    <div className="mt-4 lg:hidden">
      <p className="readout mb-2 text-mist">Suggested keywords to add</p>
      <KeywordChipRow keywords={all} accepted={accepted} onAccept={onAccept} onDismiss={onDismiss} />
    </div>
  );
}

/** One row of keyword chips — used inline within a Skills category (SkillsCanvasSection) and by the mobile fallback list above. */
function KeywordChipRow({
  keywords,
  accepted,
  onAccept,
  onDismiss,
}: {
  keywords: string[];
  accepted: Set<string>;
  onAccept: (k: string) => void;
  onDismiss: (k: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {keywords.map((k) => {
        const isAccepted = accepted.has(k);
        return (
          <span
            key={k}
            onClick={!isAccepted ? () => onAccept(k) : undefined}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs ${
              isAccepted
                ? 'border-success/30 bg-success/15 text-success'
                : 'cursor-pointer border-danger/30 bg-danger/15 text-danger hover:bg-danger/25'
            }`}
          >
            {isAccepted ? '✓' : '+'} {k}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss(k);
              }}
              title="Dismiss this suggestion"
              className="text-mist hover:text-danger"
            >
              ✕
            </button>
          </span>
        );
      })}
    </div>
  );
}

// Fully static class strings, keyed by severity — Tailwind's JIT compiler
// scans source for literal class names, so these must never be assembled
// via template-literal interpolation (a `border-${tone}/30` string is
// invisible to that scan and would silently ship with no styling). Shared by
// the inline header placeholder (ResumePreview) and the mobile fallback list
// below.
const MISSING_FIELD_CLS: Record<MissingContactField['severity'], string> = {
  critical: 'cursor-pointer border-danger/30 bg-danger/15 text-danger hover:bg-danger/25',
  warning: 'cursor-pointer border-warning/30 bg-warning/15 text-warning hover:bg-warning/25',
};

/**
 * One of the two create actions. Both variants ALWAYS render as a real,
 * visibly button-styled element (border, background, padding) — never a
 * plain text/underline link — with its own title, a one-line supporting
 * description, and an explicit "N credit(s)" badge so cost is never hidden.
 * `primary` only changes fill-vs-outline styling, never which one is
 * clickable/enabled — the current-evidence option must stay clearly
 * discoverable even when the Target-State action is visually emphasized.
 */
function CreateActionButton({
  title,
  supporting,
  primary,
  busy,
  disabled,
  onClick,
}: {
  title: string;
  supporting?: string;
  primary: boolean;
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex-1 rounded-lg border px-3.5 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        primary
          ? 'border-primary bg-primary text-on-primary hover:bg-primary-dark'
          : 'border-hairline bg-surface text-ink hover:border-primary'
      }`}
    >
      <span className="flex items-center gap-1.5 text-[13px] font-bold leading-tight">
        {busy ? 'Creating…' : title}
        <span
          className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none ${
            primary ? 'bg-white/20 text-white' : 'bg-primary/[0.08] text-primary'
          }`}
        >
          {CREDIT_COSTS.resume_create} CREDIT
        </span>
      </span>
      {supporting && (
        <span className={`mt-0.5 block text-[11px] leading-snug ${primary ? 'text-white/85' : 'text-mist'}`}>
          {supporting}
        </span>
      )}
    </button>
  );
}

/**
 * One created resume's action row + preview/editor — reused for both the
 * standard and target_state variants so neither duplicates the other's
 * markup. `heading`/`banner` let the caller label a Target-State Resume
 * distinctly from a standard one; `primary` controls button styling only
 * (filled vs outlined) — never two equally-prominent primary actions at once.
 */
function ResumeCard({
  heading,
  banner,
  createdAt,
  primary,
  rewrite,
  editing,
  draft,
  setDraft,
  busy,
  saving,
  template,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onRegenerate,
  onFlagClick,
  acceptedPaths,
}: {
  heading?: string;
  banner?: string;
  createdAt?: string;
  primary: boolean;
  rewrite: ExistingResume;
  editing: boolean;
  draft: RewrittenResume | null;
  setDraft: (r: RewrittenResume) => void;
  busy: boolean;
  saving: boolean;
  template: TemplateChoice;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onRegenerate: () => void;
  /** Omitted for the free-text editor — flags only ever apply to the read-only canvas view. */
  onFlagClick?: (flag: ResumeFlag) => void;
  /** Paths already accepted this session — rendered as a persistent green mark instead of being removed outright. */
  acceptedPaths?: Set<string>;
}) {
  const r = editing ? draft : rewrite.resume;
  const marksByPath = useMemo(() => {
    const map = new Map<string, CanvasMark>();
    // No onFlagClick means this is a plain final preview (match-based
    // creation) — render no highlight washes at all, not even inert ones.
    if (!onFlagClick) return map;
    for (const f of rewrite.flags ?? []) {
      map.set(f.path, { tone: f.severity, title: f.issue, onClick: onFlagClick ? () => onFlagClick(f) : undefined });
    }
    (acceptedPaths ?? new Set<string>()).forEach((p) => map.set(p, { tone: 'accepted' }));
    return map;
  }, [rewrite.flags, acceptedPaths, onFlagClick]);
  if (!r) return null;

  return (
    <div className="mt-4">
      {heading && <p className="readout mb-1 text-amber">{heading}</p>}
      {createdAt && <p className="mb-2 text-[11px] text-mist">Created {fmtDateTime(createdAt)}</p>}
      {banner && (
        <p className="mb-3 rounded border border-amber/40 bg-amber/5 px-3 py-2 text-xs font-medium text-amber">{banner}</p>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {editing ? (
          <>
            <button
              onClick={onSaveEdit}
              disabled={saving}
              className={`rounded px-4 py-2 text-sm font-medium disabled:opacity-40 ${
                primary ? 'bg-amber text-bg hover:brightness-110' : 'border border-amber text-amber hover:bg-amber hover:text-bg'
              }`}
            >
              <StableButtonLabel current={saving ? 'Saving…' : 'Save changes'} variants={['Saving…', 'Save changes']} />
            </button>
            <button onClick={onCancelEdit} disabled={saving} className="text-sm text-sage hover:text-ink">
              Cancel
            </button>
          </>
        ) : (
          <>
            <a
              href={`/api/rewrite/export?id=${rewrite.id}&template=${template}&format=docx`}
              className={`rounded px-4 py-2 text-sm font-medium ${
                primary ? 'bg-amber text-bg hover:brightness-110' : 'border border-hairline text-sage hover:border-amber hover:text-amber'
              }`}
            >
              Download DOCX
            </a>
            <a
              href={`/api/rewrite/export?id=${rewrite.id}&template=${template}&format=pdf`}
              className={`rounded px-4 py-2 text-sm font-medium ${
                primary ? 'border border-amber text-amber hover:bg-amber hover:text-bg' : 'border border-hairline text-sage hover:border-amber hover:text-amber'
              }`}
            >
              Download PDF
            </a>
            <button onClick={onStartEdit} className="text-sm text-sage hover:text-amber">
              Edit text
            </button>
            <button
              onClick={onRegenerate}
              disabled={busy}
              title={`Regenerating creates a fresh resume and uses ${CREDIT_COSTS.resume_create} credit`}
              className="flex items-center gap-1.5 text-sm text-sage hover:text-ink disabled:opacity-40"
            >
              <StableButtonLabel current={busy ? 'Creating…' : 'Regenerate'} variants={['Creating…', 'Regenerate']} />
              <span className="rounded bg-amber/10 px-1.5 py-0.5 text-[11px] font-medium text-amber">
                {CREDIT_COSTS.resume_create} credit
              </span>
            </button>
          </>
        )}
      </div>

      {editing && draft ? (
        <div className="rounded border border-hairline bg-bg p-5 text-sm">
          <ResumeEditor draft={draft} setDraft={setDraft} />
        </div>
      ) : (
        <>
          <PagedResumePreview r={r} template={template} marksByPath={marksByPath} />
          {rewrite.flags && onFlagClick && <FlagList flags={rewrite.flags} onFlagClick={onFlagClick} />}
        </>
      )}
    </div>
  );
}

const TARGET_STATE_LABEL = 'Tailor-made Resume: use it after you finish and validate the recommended work';

/**
 * Create-resume panel. Works from either source:
 *  - matchRunId: tailored to a matched job (Job Matching / History)
 *  - auditRunId: general ATS optimization (Profile → Optimize)
 * `planned` feeds the confirm-changes modal shown BEFORE the model call.
 * Both variants reuse the same modal and styling: Optimized Resume reviews
 * only real-experience rewrites, while Tailor-made Resume also reviews
 * proposed POCs in the modal's existing separate group.
 *
 * `targetStateEligible` (band >= 50% AND at least one validated work-bullet
 * improvement or proposed POC exists — computed server-side)
 * changes the layout: when eligible AND neither variant is generated yet,
 * BOTH create actions render as real, clearly-labelled buttons side by side
 * — Tailor-made Resume visually emphasized (filled) as the primary action,
 * Optimized Resume as a clearly discoverable secondary (outlined)
 * button, each showing its own "1 credit" cost. Neither is ever a plain text
 * link. When ineligible (or absent — e.g. legacy match rows / audit-based
 * creation), only the single Optimized Resume action shows.
 *
 * Naming note: "Tailor-made Resume"/"Optimized Resume" are DISPLAY names only
 * (renamed 2026-07-25 from "Target-State Resume"/"Create Resume From Current
 * Evidence"). The underlying `variant` values ('target_state'/'standard')
 * are unchanged — they're a live DB CHECK CONSTRAINT
 * (resume_rewrites_variant_check) and existing stored rows use them; renaming
 * the wire/DB values is a separate, larger change requiring a migration and
 * is out of scope here.
 *
 * `existing` (optional) pre-populates already-generated resumes — passed by
 * HistoryClient.tsx so a past match's stored resume(s) render immediately
 * (0 credits, 0 requests) instead of showing the create button again.
 *
 * Every piece of per-variant state (busy, out-of-credits, error) is tracked
 * INDEPENDENTLY per variant — generating one never disables, blocks, or
 * conflates the other's loading/error/result state.
 */
export default function RewritePanel({
  matchRunId,
  auditRunId,
  planned,
  keywordPlacements,
  rawText,
  profileDomain,
  profileTopRoles,
  targetStateEligible,
  existing,
  hideHeading,
  onProfileUpdated,
  hasPortfolio,
  onGoToPortfolio,
}: {
  matchRunId?: string;
  auditRunId?: string;
  planned?: PlannedChanges;
  /** Anchors a suggested keyword to a specific Skills-section category on the pre-generation canvas — see AuditResult.keyword_placements. Absent on older audits or when the model couldn't confidently place a keyword. */
  keywordPlacements?: { keyword: string; category: string }[];
  /** Feeds the pre-generation canvas's missing-contact-field check (lib/missingContactFields.ts) — Optimize-tab (auditRunId) only. */
  rawText?: string;
  profileDomain?: string;
  profileTopRoles?: string[];
  targetStateEligible?: boolean;
  existing?: { standard?: ExistingResume; target_state?: ExistingResume };
  /** Set by callers that already render their own "Create resume & export" heading/description around this panel (see JobMatching.tsx's accordion card) — suppresses this component's own copy of that heading so it isn't shown twice. Every other call site (HistoryClient.tsx, ProfileDashboard.tsx) omits it and gets the original self-contained heading. */
  hideHeading?: boolean;
  /** Called after "update profile with this resume" succeeds (a new `resumes` row was inserted — a pure data copy, no AI call). The Profile page uses this to make the new row the selected/pending resume; other call sites omit it. */
  onProfileUpdated?: (row: { id: string; filename: string }) => void;
  /** Server-derived: true if the user already has a `portfolios` row. Optimize-tab (ProfileDashboard) only — other call sites omit it, which simply never shows the nudge below. Not paid-gated (portfolios are available free-tier too), so this is deliberately separate from any credit/entitlement check. */
  hasPortfolio?: boolean;
  /** Switches the parent's tab state to the Portfolio tab — the nudge modal's CTA. Omitted call sites just never show the nudge (hasPortfolio is also always omitted there). */
  onGoToPortfolio?: () => void;
}) {
  const [template, setTemplate] = useState<TemplateChoice>('classic');
  const [results, setResults] = useState<Record<Variant, ExistingResume | null>>(() => ({
    standard: existing?.standard ?? null,
    target_state: existing?.target_state ?? null,
  }));
  const [busy, setBusy] = useState<Record<Variant, boolean>>({ standard: false, target_state: false });
  // Pins the "Create Optimized Resume" w-fit column to the button's own
  // measured width — see useMeasuredWidth.
  const [createOptimizedBtnRef, createOptimizedBtnWidth] = useMeasuredWidth<HTMLButtonElement>();
  // Per-run completion for LoadingBar's `complete` prop — reset at the start
  // of every run(). Deliberately NOT `!!results[variant]`: on a force
  // REGENERATE the old result still exists, which would flash the bar to
  // 100% instantly (and clear busy via onDone) while the real call was
  // still in flight.
  const [runComplete, setRunComplete] = useState<Record<Variant, boolean>>({ standard: false, target_state: false });
  const [outOfCredits, setOutOfCredits] = useState<Record<Variant, boolean>>({ standard: false, target_state: false });
  const [modal, setModal] = useState<Record<Variant, { kind: ErrorModalKind; detail?: string | null } | null>>({
    standard: null,
    target_state: null,
  });
  const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
  const [draft, setDraft] = useState<RewrittenResume | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeFlag, setActiveFlag] = useState<{ variant: Variant; flag: ResumeFlag } | null>(null);
  const [flagSaving, setFlagSaving] = useState(false);
  // Paths accepted THIS session, per variant — kept even after the flag is
  // removed from the persisted `flags` array, so the spot stays visibly
  // green (a lasting "improved" marker) instead of reverting to plain text.
  const [acceptedPaths, setAcceptedPaths] = useState<Record<Variant, Set<string>>>({
    standard: new Set(),
    target_state: new Set(),
  });

  // ---- Pre-generation canvas (Optimize tab only: auditRunId, no matchRunId) ----
  // Shows the ORIGINAL resume (structure-only parse, no editorial changes —
  // see lib/ai.ts's runStructureResume) before any credit is spent, with
  // spots matched from the audit's already-generated bullet improvements
  // highlighted for accept/edit — banked locally and folded into the
  // existing bulk confirm modal when "Create Resume" is clicked, never an
  // immediate AI call.
  const [structured, setStructured] = useState<RewrittenResume | null>(null);
  const [structuredLoading, setStructuredLoading] = useState(false);
  const [structuredError, setStructuredError] = useState(false);
  // Keyed by the bullet's `original` text (the same key PlannedChanges.bullets
  // uses) rather than by path, since that's what's needed to fold an accepted
  // fix back into the confirm modal's planned list.
  const [preGenAccepted, setPreGenAccepted] = useState<Map<string, { path: string; text: string }>>(new Map());
  // Rejected bullet suggestions — keyed by `original`, same as preGenAccepted.
  // Filtered out of both the canvas marks AND the final planned list, same
  // "gone for good this session" semantics as a dismissed keyword.
  const [preGenRejected, setPreGenRejected] = useState<Set<string>>(new Set());
  const [preGenDismissedKeywords, setPreGenDismissedKeywords] = useState<Set<string>>(new Set());
  const [preGenAcceptedKeywords, setPreGenAcceptedKeywords] = useState<Set<string>>(new Set());
  const [activePreGenFlag, setActivePreGenFlag] = useState<PreGenFlag | null>(null);
  // Missing contact fields (email/phone/LinkedIn/etc.) — keyed by field name
  // rather than `original` text, since there's no source bullet to key on.
  // Accepted holds the real value the candidate typed in; there is no
  // AI-generatable substitute for a missing phone number.
  const [preGenContactAccepted, setPreGenContactAccepted] = useState<Map<string, string>>(new Map());
  const [preGenContactRejected, setPreGenContactRejected] = useState<Set<string>>(new Set());
  const [activeMissingField, setActiveMissingField] = useState<MissingContactField | null>(null);
  const [confirmVariant, setConfirmVariant] = useState<Variant | null>(null);
  // When true the pending create is a regenerate (spends a credit even if a
  // stored copy exists); a first-time create reuses/creates for one credit.
  // Used by either variant's review-modal flow.
  const [regenMode, setRegenMode] = useState(false);
  // After a FRESH generation (not a reused reopen), offer to copy the result
  // into the user's profile resume list — a pure data copy via
  // /api/resume/from-rewrite, zero AI calls, zero credits.
  const [offerProfileUpdate, setOfferProfileUpdate] = useState<{ variant: Variant; rewriteId: string } | null>(null);
  const [profileUpdatedAs, setProfileUpdatedAs] = useState<string | null>(null);
  // Chained after offerProfileUpdate closes (either confirmed or dismissed) —
  // or shown directly when offerProfileUpdate never applied (a reused, not
  // fresh, generation). Only ever set true once per mount, so re-generating
  // in the same session doesn't nag again after the user has already seen
  // and dismissed it once.
  const [offerPortfolioNudge, setOfferPortfolioNudge] = useState(false);
  const [portfolioNudgeShown, setPortfolioNudgeShown] = useState(false);

  // Optimize-tab re-analysis staleness fix: this component never remounts
  // when the user re-analyzes (no `key` ties it to auditRunId), so without
  // this, `results` (the post-generation canvas) keeps showing whatever was
  // generated under the PREVIOUS audit indefinitely — and since
  // `showsPreGenCanvas` below is gated on `!hasAnyResult`, that also
  // permanently hides the pre-generation canvas for the new audit once any
  // resume has ever been generated in this session. Skips the very first
  // render (previousAuditRunId already matches) so mount-time `existing`
  // seeding (HistoryClient.tsx) is never wiped — this only fires on a
  // GENUINE auditRunId change post-mount. Scoped to auditRunId only: the
  // matchRunId-based Job Matching usage of this component never changes
  // auditRunId (always undefined there), so this never fires for that flow.
  const previousAuditRunId = useRef(auditRunId);
  useEffect(() => {
    if (previousAuditRunId.current === auditRunId) return;
    previousAuditRunId.current = auditRunId;
    setResults({ standard: null, target_state: null });
    setRunComplete({ standard: false, target_state: false });
    setOutOfCredits({ standard: false, target_state: false });
    setModal({ standard: null, target_state: null });
    setEditingVariant(null);
    setDraft(null);
    setAcceptedPaths({ standard: new Set(), target_state: new Set() });
    setOfferProfileUpdate(null);
    setProfileUpdatedAs(null);
    setOfferPortfolioNudge(false);
    setPortfolioNudgeShown(false);
    setBusy({ standard: false, target_state: false });
  }, [auditRunId]);

  const plan = planned ?? EMPTY_PLAN;
  // Optimized Resume reviews only rewrites of existing experience. Proposed
  // POCs belong exclusively to the Tailor-made Resume review.
  const standardPlan = useMemo<PlannedChanges>(
    () => ({
      bullets: plan.bullets.filter((bullet) => bullet.kind === 'real_experience'),
      keywords: plan.keywords,
      current_score: plan.current_score,
      projected_score: plan.projected_score,
      target_score: plan.target_score,
    }),
    [plan],
  );
  // Historical match rows can contain useful legacy rewrites without the
  // evidence IDs introduced by Tailor-Made validation. Keep them available
  // to Optimized Resume, but never present them as verified employment
  // evidence in Tailor-Made Resume.
  const targetStatePlan = useMemo<PlannedChanges>(
    () => ({
      ...plan,
      bullets: plan.bullets.filter(
        (bullet) => bullet.kind === 'proposed_poc' || !!bullet.source_bullet_id,
      ),
    }),
    [plan],
  );
  const eligible = targetStateEligible === true;
  const hasAnyResult = !!results.standard || !!results.target_state;
  // Pre-generation canvas only applies to the Optimize tab's audit-based
  // flow — Job Matching's RewritePanel usage (matchRunId set) is unaffected.
  const showsPreGenCanvas = !hasAnyResult && !matchRunId && !!auditRunId;
  // Post-generation flag review (highlight washes + click-to-fix modal) is
  // an Optimize-tab pre-generation-only feature. Once "Create Optimized
  // Resume" has produced a result, the preview is always plain — no
  // highlights, no click-to-edit — regardless of which flow (matchRunId or
  // auditRunId) created it. The server still stores any flags it produces
  // for the standard variant; they're just never surfaced here.
  const postGenFlagsActive = false;

  useEffect(() => {
    if (!showsPreGenCanvas) return;
    // Always resets and re-fetches on every genuine dependency change —
    // deliberately NOT guarded on `structured`/`structuredLoading` being
    // already set (the previous guard let a re-analysis silently keep
    // showing the PREVIOUS audit's structured resume, since this effect
    // still re-fires on a real auditRunId change but the guard made it
    // return before ever re-fetching — see the reset effect above's
    // comment for the full staleness bug this closes). `cancelled` guards
    // against a slow in-flight fetch from an older auditRunId clobbering
    // state after a newer one has already started.
    let cancelled = false;
    setStructured(null);
    setStructuredError(false);
    setStructuredLoading(true);
    fetch('/api/resume/structure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audit_run_id: auditRunId }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.resume) setStructured(data.resume);
        else setStructuredError(true);
      })
      .catch(() => {
        if (!cancelled) setStructuredError(true);
      })
      .finally(() => {
        if (!cancelled) setStructuredLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showsPreGenCanvas, auditRunId]);

  const preGenFlagsAll = useMemo(
    () => (structured ? matchPreGenFlags(structured, plan.bullets) : []),
    [structured, plan.bullets],
  );
  // Rejected ones drop out entirely — no mark, no mobile list entry, and
  // (via effectivePlan below) no place in the final confirm modal either.
  const preGenFlags = useMemo(
    () => preGenFlagsAll.filter((f) => !preGenRejected.has(f.original)),
    [preGenFlagsAll, preGenRejected],
  );
  const preGenMarksByPath = useMemo(() => {
    const map = new Map<string, CanvasMark>();
    for (const f of preGenFlags) {
      const accepted = preGenAccepted.get(f.original);
      map.set(f.path, accepted ? { tone: 'accepted' } : { tone: 'critical', onClick: () => setActivePreGenFlag(f) });
    }
    return map;
  }, [preGenFlags, preGenAccepted]);
  // What the canvas actually DISPLAYS: `structured` itself stays the pure,
  // untouched original parse (matchPreGenFlags above must keep matching
  // against the real original wording — mutating structured would make an
  // already-accepted bullet's ORIGINAL text disappear from it, breaking that
  // match and losing the flag/mark entirely). This derived copy is what the
  // canvas renders instead: each accepted spot gets its suggested text
  // spliced in via the same applyFlagFix() the post-generation ResumeCard
  // already uses, so accepting actually replaces the visible wording (not
  // just its highlight color) — same fix mechanism, reused, not reinvented.
  const displayedStructured = useMemo(() => {
    if (!structured) return structured;
    let r = structured;
    preGenAccepted.forEach(({ path, text }) => {
      r = applyFlagFix(r, path, text);
    });
    return r;
  }, [structured, preGenAccepted]);

  const missingFieldsAll = useMemo(
    () => (showsPreGenCanvas ? findMissingContactFields(rawText, profileDomain, profileTopRoles) : []),
    [showsPreGenCanvas, rawText, profileDomain, profileTopRoles],
  );
  const keywordPlacementMatches = useMemo(
    () => (structured ? matchKeywordPlacements(structured, keywordPlacements) : []),
    [structured, keywordPlacements],
  );
  // Grouped once here so both the inline canvas rendering (ResumePreview)
  // and the mobile fallback list read the exact same grouping — a keyword
  // only ever appears in ONE of byCategory/ungrouped, never both.
  const skillSuggestionGroups = useMemo(() => {
    const categoryByKeyword = new Map(keywordPlacementMatches.map((p) => [p.keyword, p.matchedCategory]));
    const byCategory = new Map<string, string[]>();
    const ungrouped: string[] = [];
    for (const k of plan.keywords) {
      const category = categoryByKeyword.get(k);
      if (category) {
        if (!byCategory.has(category)) byCategory.set(category, []);
        byCategory.get(category)!.push(k);
      } else {
        ungrouped.push(k);
      }
    }
    return { byCategory, ungrouped };
  }, [plan.keywords, keywordPlacementMatches]);
  const missingFields = useMemo(
    () => missingFieldsAll.filter((f) => !preGenContactRejected.has(f.field)),
    [missingFieldsAll, preGenContactRejected],
  );

  function acceptMissingField(value: string) {
    if (!activeMissingField) return;
    const trimmed = value.trim();
    if (!trimmed) return;
    setPreGenContactAccepted((prev) => new Map(prev).set(activeMissingField.field, trimmed));
    setActiveMissingField(null);
  }
  function rejectMissingField() {
    if (!activeMissingField) return;
    setPreGenContactRejected((prev) => new Set(prev).add(activeMissingField.field));
    setActiveMissingField(null);
  }

  function acceptPreGenFlag(text: string) {
    if (!activePreGenFlag) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    setPreGenAccepted((prev) => new Map(prev).set(activePreGenFlag.original, { path: activePreGenFlag.path, text: trimmed }));
    setActivePreGenFlag(null);
  }

  function rejectPreGenFlag() {
    if (!activePreGenFlag) return;
    setPreGenRejected((prev) => new Set(prev).add(activePreGenFlag.original));
    setActivePreGenFlag(null);
  }

  function acceptPreGenKeyword(k: string) {
    setPreGenAcceptedKeywords((prev) => new Set(prev).add(k));
  }
  function dismissPreGenKeyword(k: string) {
    setPreGenDismissedKeywords((prev) => new Set(prev).add(k));
  }

  // Still-undecided bullets/keywords — the ONLY thing the bulk confirm modal
  // shows. Anything already accepted or rejected on the canvas is never
  // re-asked about here; see bankedPlan below for how an accepted item still
  // reaches generation without being shown again.
  const pendingPlan = useMemo<PlannedChanges>(
    () => ({
      bullets: standardPlan.bullets.filter(
        (b) => !preGenRejected.has(b.original) && !preGenAccepted.has(b.original),
      ),
      keywords: standardPlan.keywords.filter(
        (k) => !preGenDismissedKeywords.has(k) && !preGenAcceptedKeywords.has(k),
      ),
    }),
    [standardPlan, preGenAccepted, preGenRejected, preGenDismissedKeywords, preGenAcceptedKeywords],
  );
  // Already decided on the canvas — folded into the actual generation call
  // silently after the shared confirm modal opens.
  const bankedPlan = useMemo<PlannedChanges>(
    () => ({
      bullets: standardPlan.bullets
        .filter((b) => preGenAccepted.has(b.original))
        .map((b) => ({ ...b, proposed: preGenAccepted.get(b.original)!.text })),
      keywords: standardPlan.keywords.filter((k) => preGenAcceptedKeywords.has(k)),
    }),
    [standardPlan, preGenAccepted, preGenAcceptedKeywords],
  );
  const standardConfirmPlan = showsPreGenCanvas ? pendingPlan : standardPlan;
  const confirmPlan = confirmVariant === 'target_state' ? targetStatePlan : standardConfirmPlan;

  async function run(variant: Variant, confirmed?: PlannedChanges, force = false) {
    trackEvent('rewrite_clicked', { force, variant });
    setBusy((prev) => ({ ...prev, [variant]: true }));
    setRunComplete((prev) => ({ ...prev, [variant]: false }));
    setOutOfCredits((prev) => ({ ...prev, [variant]: false }));
    setEditingVariant(null);
    // 'completed' leaves busy[variant] set on purpose — LoadingBar's success
    // flash (complete={!!results[variant]}) clears it via onDone. Every
    // other outcome clears busy[variant] immediately below (an error/credits
    // modal already showed, nothing to flash).
    let outcome: 'completed' | 'error' = 'error';
    // Pre-generation canvas fixes are banked independently of the confirm
    // modal (bullets/keywords already flow through `confirmed` there) — a
    // typed-in contact detail applies whenever it exists, even if the user
    // never saw the confirm modal at all (nothing else was pending).
    const contactAdditions =
      variant === 'standard' && preGenContactAccepted.size > 0
        ? Array.from(preGenContactAccepted.entries()).map(([field, value]) => ({ field, value }))
        : undefined;
    const changes =
      confirmed || contactAdditions
        ? { bullets: confirmed?.bullets, keywords: confirmed?.keywords, contactAdditions }
        : undefined;
    try {
      const res = await fetch('/api/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          match_run_id: matchRunId,
          audit_run_id: auditRunId,
          force,
          target_state: variant === 'target_state',
          changes,
        }),
      });
      // Never let a non-JSON response (killed function, network drop) throw
      // uncaught here — that would skip clearing busy[variant] below and
      // leave "Creating…" stuck forever.
      const data = await res.json().catch(() => null);
      setConfirmVariant(null);
      if (res.status === 402) {
        setOutOfCredits((prev) => ({ ...prev, [variant]: true }));
        setModal((prev) => ({ ...prev, [variant]: { kind: 'credits' } }));
      } else if (!res.ok || !data) {
        const msg = data?.error ?? 'Creating the resume failed. Check your connection and try again.';
        setModal((prev) => ({ ...prev, [variant]: { kind: 'server', detail: msg } }));
        // A credit may have been spent-then-refunded server-side even on
        // failure; this component owns no NavBar, so broadcast for whichever
        // ancestor does.
        notifyCreditsChanged();
      } else {
        // Only THIS variant's slot is updated — generating one never marks
        // the other as already generated.
        setResults((prev) => ({ ...prev, [variant]: { id: data.id, resume: data.resume, flags: data.flags ?? [] } }));
        // Offer the profile update only for a FRESH generation — reopening a
        // stored resume (reused: true) already showed this offer when it was
        // first created. When it doesn't apply (reused), the portfolio nudge
        // (gated on hasPortfolio) shows directly instead of being skipped
        // entirely — see closeOfferProfileUpdate for the chained case.
        if (!data.reused) setOfferProfileUpdate({ variant, rewriteId: data.id });
        else maybeOfferPortfolioNudge();
        notifyCreditsChanged();
        setRunComplete((prev) => ({ ...prev, [variant]: true }));
        outcome = 'completed';
      }
    } catch {
      setConfirmVariant(null);
      setModal((prev) => ({ ...prev, [variant]: { kind: 'server' } }));
      notifyCreditsChanged();
    }
    if (outcome !== 'completed') setBusy((prev) => ({ ...prev, [variant]: false }));
  }

  function requestCreate(variant: Variant, force = false) {
    setRegenMode(force);
    setConfirmVariant(variant);
  }

  function startEdit(variant: Variant) {
    const rewrite = results[variant];
    if (!rewrite) return;
    setDraft(JSON.parse(JSON.stringify(rewrite.resume)));
    setEditingVariant(variant);
  }

  function cancelEdit() {
    setDraft(null);
    setEditingVariant(null);
  }

  async function saveEdit() {
    if (!editingVariant) return;
    const variant = editingVariant;
    const rewrite = results[variant];
    if (!rewrite || !draft) return;
    setSaving(true);
    try {
      const res = await fetch('/api/rewrite', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rewrite.id, content: draft }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setModal((prev) => ({ ...prev, [variant]: { kind: 'server', detail: data?.error ?? 'Your edits were not saved.' } }));
        return;
      }
      setResults((prev) => ({ ...prev, [variant]: { ...rewrite, id: rewrite.id, resume: data.resume, flags: data.flags ?? [] } }));
      setEditingVariant(null);
      setDraft(null);
    } catch {
      setModal((prev) => ({ ...prev, [variant]: { kind: 'server', detail: 'Your edits were not saved.' } }));
    } finally {
      setSaving(false);
    }
  }

  function openFlag(variant: Variant, flag: ResumeFlag) {
    setActiveFlag({ variant, flag });
  }

  async function acceptFlag(text: string) {
    if (!activeFlag) return;
    const { variant, flag } = activeFlag;
    const rewrite = results[variant];
    if (!rewrite) return;
    const nextResume = applyFlagFix(rewrite.resume, flag.path, text);
    const nextFlags = (rewrite.flags ?? []).filter((f) => f.path !== flag.path);
    setFlagSaving(true);
    try {
      const res = await fetch('/api/rewrite', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rewrite.id, content: nextResume, flags: nextFlags }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setModal((prev) => ({ ...prev, [variant]: { kind: 'server', detail: data?.error ?? 'Could not save this fix.' } }));
        return;
      }
      setResults((prev) => ({ ...prev, [variant]: { ...rewrite, resume: data.resume, flags: data.flags ?? [] } }));
      setAcceptedPaths((prev) => ({ ...prev, [variant]: new Set(prev[variant]).add(flag.path) }));
      setActiveFlag(null);
    } catch {
      setModal((prev) => ({ ...prev, [variant]: { kind: 'server', detail: 'Could not save this fix.' } }));
    } finally {
      setFlagSaving(false);
    }
  }

  /** Explicit dismiss — the flag is removed server-side same as an accept, but the resume text is untouched and no green "improved" mark is left behind (nothing was fixed, so nothing to celebrate). */
  async function rejectFlag() {
    if (!activeFlag) return;
    const { variant, flag } = activeFlag;
    const rewrite = results[variant];
    if (!rewrite) return;
    const nextFlags = (rewrite.flags ?? []).filter((f) => f.path !== flag.path);
    setFlagSaving(true);
    try {
      const res = await fetch('/api/rewrite', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rewrite.id, content: rewrite.resume, flags: nextFlags }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setModal((prev) => ({ ...prev, [variant]: { kind: 'server', detail: data?.error ?? 'Could not dismiss this.' } }));
        return;
      }
      setResults((prev) => ({ ...prev, [variant]: { ...rewrite, resume: data.resume, flags: data.flags ?? [] } }));
      setActiveFlag(null);
    } catch {
      setModal((prev) => ({ ...prev, [variant]: { kind: 'server', detail: 'Could not dismiss this.' } }));
    } finally {
      setFlagSaving(false);
    }
  }

  // Shows the portfolio-redirect nudge at most once per mount, and only when
  // the caller actually wired hasPortfolio (Optimize tab) and it's false.
  function maybeOfferPortfolioNudge() {
    if (hasPortfolio === false && !portfolioNudgeShown) {
      setPortfolioNudgeShown(true);
      setOfferPortfolioNudge(true);
    }
  }

  // Closes the "update your profile" offer and, if applicable, chains
  // straight into the portfolio nudge — the two never show stacked at once.
  function closeOfferProfileUpdate() {
    setOfferProfileUpdate(null);
    maybeOfferPortfolioNudge();
  }

  async function updateProfileFromRewrite() {
    const offer = offerProfileUpdate;
    closeOfferProfileUpdate();
    if (!offer) return;
    trackEvent('profile_update_from_rewrite_clicked', { variant: offer.variant });
    try {
      const res = await fetch('/api/resume/from-rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rewrite_id: offer.rewriteId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setModal((prev) => ({
          ...prev,
          [offer.variant]: { kind: 'server', detail: data?.error ?? 'Could not update your profile.' },
        }));
        return;
      }
      setProfileUpdatedAs(data.filename);
      onProfileUpdated?.({ id: data.id, filename: data.filename });
    } catch {
      setModal((prev) => ({ ...prev, [offer.variant]: { kind: 'server', detail: 'Could not update your profile.' } }));
    }
  }

  const needsTargetState = eligible && !results.target_state;
  const needsStandard = !results.standard;

  return (
    <div className={hideHeading ? '' : 'mt-6 border-t border-hairline pt-5'}>
      <ErrorModal
        open={!!modal.standard}
        kind={modal.standard?.kind ?? 'server'}
        detail={modal.standard?.detail}
        onClose={() => setModal((prev) => ({ ...prev, standard: null }))}
      />
      <ErrorModal
        open={!!modal.target_state}
        kind={modal.target_state?.kind ?? 'server'}
        detail={modal.target_state?.detail}
        onClose={() => setModal((prev) => ({ ...prev, target_state: null }))}
      />
      <ConfirmModal
        open={!!offerProfileUpdate}
        title="Update your profile with this resume?"
        body="Your profile gets this generated resume as its current resume: a direct copy of the content that was just created. No AI call, no credit."
        confirmLabel="Update profile"
        cancelLabel="Not now"
        onConfirm={updateProfileFromRewrite}
        onCancel={closeOfferProfileUpdate}
      />
      <ConfirmModal
        open={offerPortfolioNudge}
        title="You don't have a portfolio yet"
        body="Turn this resume into a shareable portfolio site. Free plans get a hosted page with a small Careermaxxing footer."
        confirmLabel="Go to Portfolio"
        cancelLabel="Not now"
        onConfirm={() => {
          setOfferPortfolioNudge(false);
          onGoToPortfolio?.();
        }}
        onCancel={() => setOfferPortfolioNudge(false)}
      />
      {profileUpdatedAs && (
        <p className="mb-3 rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm text-success">
          Profile updated and saved as &ldquo;{profileUpdatedAs}&rdquo;. Analyzing it later is free: the stored
          improvement plan is shown without a new AI call.
        </p>
      )}
      {/* Full-section gate (2026-07-29): while the pre-gen canvas is
          fetching, NOTHING else in this panel renders — no heading,
          template picker, or create-action buttons partially visible
          alongside the loader. Once structuredLoading clears, everything
          below appears together.
          Spinner (components/Spinner.tsx), not LoadingBar — this is the
          SAME generic circular loader /myroadmap's RoadmapClient.tsx uses
          for its own initial data fetch (confirmed live, 2026-07-29:
          RoadmapClient's real generation flow actually uses LoadingBar/
          ROADMAP_STAGES, not a ring — the ring the reference screenshot
          showed is this indeterminate Spinner). This fetch has no
          meaningful stage list of its own (a single ~3s structure-only
          parse), so a plain "loading" spinner is the honest signal here,
          not a percentage this call can't back up. */}
      {showsPreGenCanvas && structuredLoading ? (
        <div className="flex items-center justify-center rounded-lg border border-hairline px-4 py-10">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <>
          {/* Pre-generation canvas — MOVED above the "Create resume & export"
              heading (2026-07-29). Shows the ORIGINAL resume (structure-only
              parse, no editorial changes), before any credit is spent. Spots
              matched from the audit's already-generated bullet improvements
              are highlighted; accepting one banks it locally (no AI call)
              and folds it into the confirm modal below when "Create Resume"
              is clicked. */}
          {showsPreGenCanvas && (
            <div className="mb-6">
              {structured ? (
                <>
                  <p className="mb-2 text-[11px] text-mist">
                    Your current resume. Highlighted spots have a suggested fix, dashed chips show what&apos;s
                    missing. Click one to review it, or just create your optimized resume when you&apos;re ready.
                  </p>
                  <PagedResumePreview
                    r={displayedStructured ?? structured}
                    template={template}
                    marksByPath={preGenMarksByPath}
                    uncapped
                    missingFields={{ fields: missingFields, accepted: preGenContactAccepted, onOpen: setActiveMissingField }}
                    skillSuggestions={{
                      byCategory: skillSuggestionGroups.byCategory,
                      ungrouped: skillSuggestionGroups.ungrouped,
                      accepted: preGenAcceptedKeywords,
                      dismissed: preGenDismissedKeywords,
                      onAccept: acceptPreGenKeyword,
                      onDismiss: dismissPreGenKeyword,
                    }}
                  />
                  <PreGenFlagList flags={preGenFlags} accepted={preGenAccepted} onFlagClick={setActivePreGenFlag} />
                  <MissingFieldMobileList fields={missingFields} accepted={preGenContactAccepted} onOpen={setActiveMissingField} />
                  <SkillSuggestionMobileList
                    byCategory={skillSuggestionGroups.byCategory}
                    ungrouped={skillSuggestionGroups.ungrouped}
                    accepted={preGenAcceptedKeywords}
                    dismissed={preGenDismissedKeywords}
                    onAccept={acceptPreGenKeyword}
                    onDismiss={dismissPreGenKeyword}
                  />
                </>
              ) : structuredError ? (
                <p className="rounded-lg border border-hairline px-4 py-3 text-xs text-mist">
                  Couldn&apos;t load a preview of your current resume. You can still create your optimized resume
                  below.
                </p>
              ) : null}
            </div>
          )}

          {!hideHeading && (
            <>
              <p className="mb-1 text-[15px] font-bold text-ink">Create resume &amp; export</p>
              <p className="mb-4 text-[12.5px] leading-relaxed text-mist">
                Build your full resume from these findings. It's ATS-friendly and based only on what you
                actually did. You&apos;ll confirm every change before it&apos;s created, and you can still edit
                any line before exporting.
              </p>
            </>
          )}

          {/* Template picker: shown up top before anything exists (there's
              nothing to preview yet); once a resume is generated it moves BELOW
              the canvas instead — the live preview above already re-renders in
              the newly picked template with no regeneration/API call, `template`
              state drives both. */}
          {!hasAnyResult && (
            <div className="mb-4">
              <TemplatePicker value={template} onChange={setTemplate} />
            </div>
          )}

      {eligible ? (
        <>
          {(needsTargetState || needsStandard) && (
            <div className="flex flex-col gap-3 sm:flex-row">
              {needsTargetState && (
                <CreateActionButton
                  title="Create Tailor-made Resume"
                  supporting="Use after completing and validating the recommended work"
                  primary
                  busy={busy.target_state}
                  disabled={busy.target_state}
                  onClick={() => requestCreate('target_state', false)}
                />
              )}
              {needsStandard && (
                <CreateActionButton
                  title="Create Optimized Resume"
                  supporting="Based only on what your profile currently proves"
                  primary={!needsTargetState}
                  busy={busy.standard}
                  disabled={busy.standard}
                  onClick={() => requestCreate('standard', false)}
                />
              )}
            </div>
          )}
          {/* Small bars directly UNDER the action row (2026-07-25 sizing
              fix) — fixed button-like width, since the two flex-1 buttons
              above make an exact wrapper-match impractical here. */}
          {busy.target_state && (
            <LoadingBar
              stages={TARGET_STATE_STAGES}
              icons={TARGET_STATE_STAGE_ICONS}
              complete={runComplete.target_state}
              onDone={() => setBusy((prev) => ({ ...prev, target_state: false }))}
              className="mt-3 w-72 max-w-full"
            />
          )}
          {busy.standard && (
            <LoadingBar
              stages={REWRITE_STAGES}
              icons={REWRITE_STAGE_ICONS}
              complete={runComplete.standard}
              onDone={() => setBusy((prev) => ({ ...prev, standard: false }))}
              className="mt-3 w-72 max-w-full"
            />
          )}
          {outOfCredits.target_state && (
            <div className="mt-2 flex items-center gap-3 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-sm">
              <span className="text-danger">You&apos;re out of credits for the Tailor-made Resume.</span>
              <Link href="/pricing" className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-on-primary">
                Upgrade or top up
              </Link>
            </div>
          )}
          {outOfCredits.standard && (
            <div className="mt-2 flex items-center gap-3 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-sm">
              <span className="text-danger">You&apos;re out of credits for the Optimized Resume.</span>
              <Link href="/pricing" className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-on-primary">
                Upgrade or top up
              </Link>
            </div>
          )}

          {hasAnyResult && <p className="readout mb-1 mt-5 text-primary">Generated Resumes</p>}

          {results.target_state && (
            <ResumeCard
              heading="Tailor-made Resume"
              banner={TARGET_STATE_LABEL}
              createdAt={results.target_state.created_at}
              primary
              rewrite={results.target_state}
              editing={editingVariant === 'target_state'}
              draft={draft}
              setDraft={setDraft}
              busy={busy.target_state}
              saving={saving}
              template={template}
              onStartEdit={() => startEdit('target_state')}
              onCancelEdit={cancelEdit}
              onSaveEdit={saveEdit}
              onRegenerate={() => requestCreate('target_state', true)}
              onFlagClick={(flag) => openFlag('target_state', flag)}
              acceptedPaths={acceptedPaths.target_state}
            />
          )}

          {results.standard && (
            <ResumeCard
              heading="Optimized Resume"
              createdAt={results.standard.created_at}
              primary={false}
              rewrite={results.standard}
              editing={editingVariant === 'standard'}
              draft={draft}
              setDraft={setDraft}
              busy={busy.standard}
              saving={saving}
              template={template}
              onStartEdit={() => startEdit('standard')}
              onCancelEdit={cancelEdit}
              onSaveEdit={saveEdit}
              onRegenerate={() => requestCreate('standard', true)}
              onFlagClick={postGenFlagsActive ? (flag) => openFlag('standard', flag) : undefined}
              acceptedPaths={acceptedPaths.standard}
            />
          )}

          {hasAnyResult && (
            <div className="mt-6">
              <TemplatePicker value={template} onChange={setTemplate} />
            </div>
          )}
        </>
      ) : (
        <>
          {needsStandard && (
            <div
              className="flex w-fit max-w-full flex-col gap-2"
              style={createOptimizedBtnWidth ? { width: createOptimizedBtnWidth } : undefined}
            >
              {/* w-fit column: LoadingBar sizes to exactly the button's
                  width — small bar directly under the trigger (2026-07-25
                  sizing fix). Pinned to createOptimizedBtnWidth (2026-07-26
                  width-stability fix): without an explicit width this
                  column's w-fit sizing is the max of ALL its children's
                  natural width, button included — a REWRITE_STAGES message
                  longer than the button (align-items: stretch, the default
                  here) would stretch the button along with it. A
                  ref-measured width tracks the button's actual content
                  instead of a number that could go stale. */}
              <button
                ref={createOptimizedBtnRef}
                onClick={() => requestCreate('standard', false)}
                disabled={busy.standard}
                className="flex items-center gap-2 self-start rounded-[11px] border border-primary bg-primary px-5 py-3 text-sm font-bold text-on-primary hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40"
              >
                <StableButtonLabel
                  current={busy.standard ? 'Creating…' : 'Create Optimized Resume'}
                  variants={['Creating…', 'Create Optimized Resume']}
                />
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white">
                  {CREDIT_COSTS.resume_create} CREDIT
                </span>
              </button>
              {busy.standard && (
                <LoadingBar
                  stages={REWRITE_STAGES}
                  icons={REWRITE_STAGE_ICONS}
                  complete={runComplete.standard}
                  onDone={() => setBusy((prev) => ({ ...prev, standard: false }))}
                />
              )}
            </div>
          )}
          {/* Regenerate case: `needsStandard` is false (a result already
              exists), so the wrapped bar above never renders — show a
              button-like-width bar here instead. */}
          {!needsStandard && busy.standard && (
            <LoadingBar
              stages={REWRITE_STAGES}
              icons={REWRITE_STAGE_ICONS}
              complete={runComplete.standard}
              onDone={() => setBusy((prev) => ({ ...prev, standard: false }))}
              className="mb-3 w-72 max-w-full"
            />
          )}
          {outOfCredits.standard && (
            <div className="mt-2 flex items-center gap-3 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-sm">
              <span className="text-danger">You&apos;re out of credits.</span>
              <Link href="/pricing" className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-on-primary">
                Upgrade or top up
              </Link>
            </div>
          )}
          {results.standard && (
            <ResumeCard
              createdAt={results.standard.created_at}
              primary
              rewrite={results.standard}
              editing={editingVariant === 'standard'}
              draft={draft}
              setDraft={setDraft}
              busy={busy.standard}
              saving={saving}
              template={template}
              onStartEdit={() => startEdit('standard')}
              onCancelEdit={cancelEdit}
              onSaveEdit={saveEdit}
              onRegenerate={() => requestCreate('standard', true)}
              onFlagClick={postGenFlagsActive ? (flag) => openFlag('standard', flag) : undefined}
              acceptedPaths={acceptedPaths.standard}
            />
          )}

          {hasAnyResult && (
            <div className="mt-6">
              <TemplatePicker value={template} onChange={setTemplate} />
            </div>
          )}
        </>
      )}
        </>
      )}

      <ConfirmChangesModal
        open={confirmVariant !== null}
        planned={confirmPlan}
        busy={confirmVariant ? busy[confirmVariant] : false}
        onCancel={() => setConfirmVariant(null)}
        onConfirm={(confirmed) => {
          if (confirmVariant === 'standard') {
            run(
              'standard',
              {
                bullets: [...bankedPlan.bullets, ...confirmed.bullets],
                keywords: [...bankedPlan.keywords, ...confirmed.keywords],
              },
              regenMode,
            );
            return;
          }
          if (confirmVariant) run(confirmVariant, confirmed, regenMode);
        }}
      />

      <ResumeFlagModal
        open={!!activeFlag}
        flag={activeFlag?.flag ?? null}
        currentText={
          activeFlag && results[activeFlag.variant]
            ? readFlagPath(results[activeFlag.variant]!.resume, activeFlag.flag.path)
            : null
        }
        busy={flagSaving}
        onCancel={() => setActiveFlag(null)}
        onAccept={acceptFlag}
        onReject={rejectFlag}
      />

      <ResumeFlagModal
        open={!!activePreGenFlag}
        flag={activePreGenFlag ? { path: activePreGenFlag.path, suggested: activePreGenFlag.suggested } : null}
        currentText={activePreGenFlag?.current}
        onCancel={() => setActivePreGenFlag(null)}
        onAccept={acceptPreGenFlag}
        onReject={rejectPreGenFlag}
      />

      <ResumeFlagModal
        open={!!activeMissingField}
        flag={
          activeMissingField
            ? {
                path: activeMissingField.field,
                suggested: '',
                placeholder: activeMissingField.placeholder,
                missingFieldLabel: activeMissingField.label,
              }
            : null
        }
        onCancel={() => setActiveMissingField(null)}
        onAccept={acceptMissingField}
        onReject={rejectMissingField}
      />
    </div>
  );
}
