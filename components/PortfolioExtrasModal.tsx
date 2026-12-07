'use client';

/**
 * The extra-details form for the portfolio site.
 *
 * Everything collected here is USER-AUTHORED and never AI-generated — that is
 * the whole point of the modal existing rather than these fields being added
 * to runPortfolioContent's prompt. See lib/portfolio/extras.ts for the storage
 * contract and lib/portfolio/extrasFields.ts for the per-role field labels and
 * quick-add suggestions (which vary by role, e.g. a designer is offered
 * different skill/tool hints than a marketer — but the values themselves are
 * always typed by the candidate).
 *
 * Saves via PATCH /api/portfolio/extras: no credits, no AI call, and it only
 * ever writes the `extras` column, so the AI-generated core content is
 * untouched.
 */
import { useEffect, useState } from 'react';
import Modal from '@/components/Modal';
import { TrashIcon, CheckIcon } from '@/components/icons';
import {
  EXTRAS_LIMITS,
  RATING_MAX,
  sanitizePortfolioExtras,
  type PortfolioExtras,
  type PortfolioRating,
  type PortfolioReference,
  type PortfolioLanguage,
} from '@/lib/portfolio/extras';
import { extrasFieldsForRole, EXTRAS_ROLE_OPTIONS } from '@/lib/portfolio/extrasFields';

/* ---------------- small building blocks ---------------- */

function SectionHead({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="mb-2">
      <h4 className="text-sm font-semibold text-ink">{title}</h4>
      <p className="text-xs text-mist">{hint}</p>
    </div>
  );
}

const inputCls =
  'w-full rounded-lg border border-hairline bg-surface-2 px-3 py-2 text-sm text-ink outline-none placeholder:text-mist focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary';

function RowDelete({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="pressable grid h-9 w-9 flex-none place-items-center rounded-lg text-mist hover:bg-hairline/40 hover:text-danger focus-visible:ring-2 focus-visible:ring-primary"
    >
      <TrashIcon className="h-4 w-4" />
    </button>
  );
}

function AddButton({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="pressable mt-2 rounded-lg border border-dashed border-hairline px-3 py-1.5 text-xs font-medium text-slate hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** 1-5 selector drawn as dots, matching how the themes render a rating. */
function RatingPicker({ value, onChange, name }: { value: number; onChange: (v: number) => void; name: string }) {
  return (
    <div className="flex flex-none items-center gap-1.5" role="group" aria-label={`Rating for ${name || 'this item'}`}>
      {Array.from({ length: RATING_MAX }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-label={`${n} out of ${RATING_MAX}`}
          aria-pressed={value === n}
          className={`h-4 w-4 rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
            n <= value ? 'bg-primary' : 'bg-hairline hover:bg-mist'
          }`}
        />
      ))}
    </div>
  );
}

/** Shared editor for the two rating groups (skills, tools). */
function RatingRows({
  label,
  hint,
  rows,
  suggestions,
  max,
  onChange,
}: {
  label: string;
  hint: string;
  rows: PortfolioRating[];
  suggestions: string[];
  max: number;
  onChange: (rows: PortfolioRating[]) => void;
}) {
  const unused = suggestions.filter((s) => !rows.some((r) => r.name.toLowerCase() === s.toLowerCase()));
  return (
    <section>
      <SectionHead title={label} hint={hint} />
      <div className="flex flex-col gap-2">
        {rows.map((row, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              className={inputCls}
              value={row.name}
              maxLength={EXTRAS_LIMITS.skill_ratings.nameLength}
              placeholder="e.g. Interaction design"
              onChange={(e) => {
                const next = [...rows];
                next[i] = { ...row, name: e.target.value };
                onChange(next);
              }}
            />
            <RatingPicker
              name={row.name}
              value={row.rating}
              onChange={(v) => {
                const next = [...rows];
                next[i] = { ...row, rating: v };
                onChange(next);
              }}
            />
            <RowDelete label={`Remove ${row.name || 'row'}`} onClick={() => onChange(rows.filter((_, j) => j !== i))} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <AddButton disabled={rows.length >= max} onClick={() => onChange([...rows, { name: '', rating: 3 }])}>
          + Add
        </AddButton>
        {/* Suggestions fill the NAME only — the rating is always the user's. */}
        {unused.slice(0, 4).map((s) => (
          <button
            key={s}
            type="button"
            disabled={rows.length >= max}
            onClick={() => onChange([...rows, { name: s, rating: 3 }])}
            className="pressable mt-2 rounded-full border border-hairline px-3 py-1 text-xs text-slate hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            {s}
          </button>
        ))}
      </div>
    </section>
  );
}

/* ---------------- the modal ---------------- */

export default function PortfolioExtrasModal({
  open,
  onClose,
  initialExtras,
  detectedRoleId,
  hasPortfolio,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initialExtras: PortfolioExtras;
  /** From the user's roadmap when they have one; null otherwise. */
  detectedRoleId: string | null;
  /**
   * False before the user's first-ever portfolio generation. PATCH
   * /api/portfolio/extras UPDATEs an existing `portfolios` row and can't
   * create one (NOT NULL content/slug), so with no portfolio yet, save()
   * holds the sanitized draft in local state instead of calling that route —
   * ProfileExtras.tsx threads it into the POST /api/portfolio call that
   * creates the row.
   */
  hasPortfolio: boolean;
  onSaved: (extras: PortfolioExtras) => void;
}) {
  const [roleId, setRoleId] = useState<string>(detectedRoleId ?? 'generic');
  const [hobbies, setHobbies] = useState<string[]>([]);
  const [languages, setLanguages] = useState<PortfolioLanguage[]>([]);
  const [refs, setRefs] = useState<PortfolioReference[]>([]);
  const [skills, setSkills] = useState<PortfolioRating[]>([]);
  const [tools, setTools] = useState<PortfolioRating[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Re-seed from props each time the modal opens, so cancelling discards edits
  // rather than leaving them staged for the next open.
  useEffect(() => {
    if (!open) return;
    setRoleId(detectedRoleId ?? 'generic');
    setHobbies(initialExtras.hobbies ?? []);
    setLanguages(initialExtras.languages ?? []);
    setRefs(initialExtras.references ?? []);
    setSkills(initialExtras.skill_ratings ?? []);
    setTools(initialExtras.tool_ratings ?? []);
    setError(null);
  }, [open, initialExtras, detectedRoleId]);

  const fields = extrasFieldsForRole(roleId === 'generic' ? null : roleId);

  async function save() {
    setBusy(true);
    setError(null);
    const draft = {
      hobbies,
      languages,
      references: refs,
      skill_ratings: skills,
      tool_ratings: tools,
    };

    // No portfolio row exists yet — nothing to PATCH. Sanitize locally (the
    // same total function the server uses) and hand the result to the
    // parent, which carries it into the first POST /api/portfolio call.
    if (!hasPortfolio) {
      onSaved(sanitizePortfolioExtras(draft));
      setBusy(false);
      onClose();
      return;
    }

    try {
      const res = await fetch('/api/portfolio/extras', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extras: draft }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setError(data?.error ?? 'Could not save your details. Try again.');
        return;
      }
      // The server returns the sanitized result — adopt that, not the local
      // draft, so what the page shows matches what was actually stored.
      onSaved(data.extras as PortfolioExtras);
      onClose();
    } catch {
      setError('Could not save your details. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? null : onClose}
      size="lg"
      title="Extra details"
      titleId="portfolio-extras-title"
      footer={
        <>
          {/* Lives in the footer, not the scrollable body: a save error raised
              from the bottom of a long form would otherwise render off-screen
              above the fold the user is looking at. */}
          {error && (
            <p role="alert" className="mr-auto text-sm text-danger">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="pressable rounded-lg px-4 py-2 text-sm text-slate hover:text-ink focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={busy}
            className="pressable flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40"
          >
            <CheckIcon className="h-4 w-4" />
            {busy ? 'Saving…' : 'Save details'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <p className="text-sm text-slate">
          These are written by you, never generated. Everything is optional. Leave anything blank and
          it won&apos;t appear on your site.
        </p>

        {/* role picker — only changes WHICH fields are offered */}
        <section>
          <SectionHead
            title="Tailor the fields to your role"
            hint="Changes the suggested skill and tool categories below. It doesn't change your site."
          />
          <select className={inputCls} value={roleId} onChange={(e) => setRoleId(e.target.value)}>
            {EXTRAS_ROLE_OPTIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </section>

        <RatingRows
          label={fields.skillsLabel}
          hint={`Rate yourself out of ${RATING_MAX}. Shown as bars or dots depending on your template.`}
          rows={skills}
          suggestions={fields.skillSuggestions}
          max={EXTRAS_LIMITS.skill_ratings.max}
          onChange={setSkills}
        />

        <RatingRows
          label={fields.toolsLabel}
          hint="The software you actually work in."
          rows={tools}
          suggestions={fields.toolSuggestions}
          max={EXTRAS_LIMITS.tool_ratings.max}
          onChange={setTools}
        />

        {/* languages */}
        <section>
          <SectionHead title="Languages" hint="Language and how well you speak it." />
          <div className="flex flex-col gap-2">
            {languages.map((l, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  className={inputCls}
                  value={l.name}
                  maxLength={EXTRAS_LIMITS.languages.nameLength}
                  placeholder="e.g. Tamil"
                  onChange={(e) => {
                    const next = [...languages];
                    next[i] = { ...l, name: e.target.value };
                    setLanguages(next);
                  }}
                />
                <input
                  className={inputCls}
                  value={l.proficiency}
                  maxLength={EXTRAS_LIMITS.languages.proficiencyLength}
                  placeholder="e.g. Native"
                  onChange={(e) => {
                    const next = [...languages];
                    next[i] = { ...l, proficiency: e.target.value };
                    setLanguages(next);
                  }}
                />
                <RowDelete
                  label={`Remove ${l.name || 'language'}`}
                  onClick={() => setLanguages(languages.filter((_, j) => j !== i))}
                />
              </div>
            ))}
          </div>
          <AddButton
            disabled={languages.length >= EXTRAS_LIMITS.languages.max}
            onClick={() => setLanguages([...languages, { name: '', proficiency: '' }])}
          >
            + Add language
          </AddButton>
        </section>

        {/* hobbies */}
        <section>
          <SectionHead title="Interests" hint="A few words each. They show up as small tags." />
          <div className="flex flex-col gap-2">
            {hobbies.map((h, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  className={inputCls}
                  value={h}
                  maxLength={EXTRAS_LIMITS.hobbies.nameLength}
                  placeholder="e.g. Long-distance cycling"
                  onChange={(e) => {
                    const next = [...hobbies];
                    next[i] = e.target.value;
                    setHobbies(next);
                  }}
                />
                <RowDelete label={`Remove ${h || 'interest'}`} onClick={() => setHobbies(hobbies.filter((_, j) => j !== i))} />
              </div>
            ))}
          </div>
          <AddButton disabled={hobbies.length >= EXTRAS_LIMITS.hobbies.max} onClick={() => setHobbies([...hobbies, ''])}>
            + Add interest
          </AddButton>
        </section>

        {/* references */}
        <section>
          <SectionHead
            title="References"
            hint="Only add someone who has agreed to be contacted. This page is public."
          />
          <div className="flex flex-col gap-3">
            {refs.map((r, i) => (
              <div key={i} className="flex items-start gap-2">
                <div className="grid flex-1 gap-2 sm:grid-cols-3">
                  <input
                    className={inputCls}
                    value={r.name}
                    maxLength={EXTRAS_LIMITS.references.nameLength}
                    placeholder="Name"
                    onChange={(e) => {
                      const next = [...refs];
                      next[i] = { ...r, name: e.target.value };
                      setRefs(next);
                    }}
                  />
                  <input
                    className={inputCls}
                    value={r.title}
                    maxLength={EXTRAS_LIMITS.references.titleLength}
                    placeholder="Title, company"
                    onChange={(e) => {
                      const next = [...refs];
                      next[i] = { ...r, title: e.target.value };
                      setRefs(next);
                    }}
                  />
                  <input
                    className={inputCls}
                    value={r.contact}
                    maxLength={EXTRAS_LIMITS.references.contactLength}
                    placeholder="Email or phone"
                    onChange={(e) => {
                      const next = [...refs];
                      next[i] = { ...r, contact: e.target.value };
                      setRefs(next);
                    }}
                  />
                </div>
                <RowDelete label={`Remove ${r.name || 'reference'}`} onClick={() => setRefs(refs.filter((_, j) => j !== i))} />
              </div>
            ))}
          </div>
          <AddButton
            disabled={refs.length >= EXTRAS_LIMITS.references.max}
            onClick={() => setRefs([...refs, { name: '', title: '', contact: '' }])}
          >
            + Add reference
          </AddButton>
        </section>
      </div>
    </Modal>
  );
}
