/**
 * Portfolio "extras" — optional, USER-AUTHORED portfolio detail.
 *
 * Hard rule: nothing in this file is ever AI-generated. These fields are typed
 * in by the candidate through the extras modal (components/
 * PortfolioExtrasModal.tsx) and saved by PATCH /api/portfolio/extras. No
 * prompt, no response schema, and no run* function in lib/ai.ts touches them.
 * That is why the types live here and NOT in lib/ai.ts: lib/ai.ts is the LLM
 * boundary, so keeping extras outside it is the structural guarantee that a
 * future prompt change can't start inventing a candidate's hobbies, spoken
 * languages, or professional references.
 *
 * Storage: the `portfolios.extras` jsonb column (see
 * supabase/2026-07-21-portfolio-extras-and-themes.sql), deliberately separate
 * from `portfolios.content` — `content` is replaced wholesale on every
 * regenerate, which would destroy hand-entered data.
 *
 * Every field is optional and every renderer must omit its whole section when
 * the corresponding list is empty. Most existing portfolios have `{}`.
 */

export interface PortfolioReference {
  name: string;
  title: string;
  contact: string;
}

export interface PortfolioLanguage {
  name: string;
  /** Free text, e.g. "Native", "Fluent", "Conversational". */
  proficiency: string;
}

/** A named skill or tool with a 1-5 self-rating. */
export interface PortfolioRating {
  name: string;
  rating: number;
}

export interface PortfolioExtras {
  hobbies?: string[];
  references?: PortfolioReference[];
  languages?: PortfolioLanguage[];
  /** Professional / soft skills. */
  skill_ratings?: PortfolioRating[];
  /** Tools and software. */
  tool_ratings?: PortfolioRating[];
}

export const EMPTY_EXTRAS: PortfolioExtras = {};

/** Rating scale, shared by the modal's input and every theme's renderer. */
export const RATING_MIN = 1;
export const RATING_MAX = 5;

/**
 * Caps. These bound both the stored payload and what a theme has to lay out —
 * a 60-item skill list would wreck the two-column themes regardless of CSS.
 */
export const EXTRAS_LIMITS = {
  hobbies: { max: 10, nameLength: 40 },
  references: { max: 4, nameLength: 80, titleLength: 120, contactLength: 120 },
  languages: { max: 8, nameLength: 40, proficiencyLength: 40 },
  skill_ratings: { max: 12, nameLength: 48 },
  tool_ratings: { max: 12, nameLength: 48 },
} as const;

const str = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

/** Clamp to an integer inside [RATING_MIN, RATING_MAX]; non-numeric -> RATING_MIN. */
export function clampRating(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return RATING_MIN;
  return Math.min(RATING_MAX, Math.max(RATING_MIN, Math.round(n)));
}

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/**
 * Normalize arbitrary client input into a storable PortfolioExtras.
 *
 * Total function by design: it never throws and never rejects: anything
 * unrecognized is dropped rather than 400'd, because this payload comes from a
 * form where a half-filled row is a normal intermediate state, not an error.
 * Rows whose required text is blank after trimming are dropped entirely, so an
 * empty row the user never filled in can't render as a blank bullet.
 *
 * A key is only present in the result when it has at least one surviving item —
 * so `{}` (and therefore "render no extra sections at all") is the natural
 * result of an untouched form.
 */
export function sanitizePortfolioExtras(input: unknown): PortfolioExtras {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const out: PortfolioExtras = {};

  const hobbies = arr(raw.hobbies)
    .map((h) => str(h, EXTRAS_LIMITS.hobbies.nameLength))
    .filter(Boolean)
    .slice(0, EXTRAS_LIMITS.hobbies.max);
  if (hobbies.length) out.hobbies = hobbies;

  const references = arr(raw.references)
    .map((r) => {
      const o = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
      return {
        name: str(o.name, EXTRAS_LIMITS.references.nameLength),
        title: str(o.title, EXTRAS_LIMITS.references.titleLength),
        contact: str(o.contact, EXTRAS_LIMITS.references.contactLength),
      };
    })
    // A reference is meaningless without a name; title/contact may be blank.
    .filter((r) => r.name)
    .slice(0, EXTRAS_LIMITS.references.max);
  if (references.length) out.references = references;

  const languages = arr(raw.languages)
    .map((l) => {
      const o = (l && typeof l === 'object' ? l : {}) as Record<string, unknown>;
      return {
        name: str(o.name, EXTRAS_LIMITS.languages.nameLength),
        proficiency: str(o.proficiency, EXTRAS_LIMITS.languages.proficiencyLength),
      };
    })
    .filter((l) => l.name)
    .slice(0, EXTRAS_LIMITS.languages.max);
  if (languages.length) out.languages = languages;

  const ratings = (key: 'skill_ratings' | 'tool_ratings'): PortfolioRating[] =>
    arr(raw[key])
      .map((r) => {
        const o = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
        return {
          name: str(o.name, EXTRAS_LIMITS[key].nameLength),
          rating: clampRating(o.rating),
        };
      })
      .filter((r) => r.name)
      .slice(0, EXTRAS_LIMITS[key].max);

  const skills = ratings('skill_ratings');
  if (skills.length) out.skill_ratings = skills;
  const tools = ratings('tool_ratings');
  if (tools.length) out.tool_ratings = tools;

  return out;
}

/**
 * Read a `portfolios.extras` value coming back from the DB. Legacy rows
 * predate the column and can be null/undefined; anything malformed degrades to
 * "no extras" rather than breaking a public page render.
 */
export function readPortfolioExtras(value: unknown): PortfolioExtras {
  if (!value || typeof value !== 'object') return EMPTY_EXTRAS;
  return sanitizePortfolioExtras(value);
}

/** True when there is nothing to render — used to skip whole layout regions. */
export function hasAnyExtras(e: PortfolioExtras | null | undefined): boolean {
  if (!e) return false;
  return Boolean(
    e.hobbies?.length ||
      e.references?.length ||
      e.languages?.length ||
      e.skill_ratings?.length ||
      e.tool_ratings?.length
  );
}
