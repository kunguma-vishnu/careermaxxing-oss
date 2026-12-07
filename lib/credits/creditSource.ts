/**
 * The ONE definition of "what credit number do we show", shared by every
 * surface that displays a balance (server pages, navProps, and the live
 * client hook in lib/creditsBus.ts).
 *
 * Two responsibilities, both pure and dependency-free so they can be unit
 * tested without a DB/DOM/React harness (see tests/credit-source.test.ts):
 *
 *   1. resolveSpendableBalance(row) — extract the authoritative spendable
 *      balance from a `credits` table row. `credits.balance` is the single
 *      source of truth; the legacy match_remaining/teach_remaining columns are
 *      ONLY a fallback for rows written before the unified-credits migration
 *      (2026-07-09) that have no `balance` yet. `balance_limit` is the lifetime
 *      pool size, NOT the spendable balance, and is deliberately never read
 *      here. This replaces the identical inline expression that used to be
 *      copy-pasted into six server files, so they can never drift apart.
 *
 *   2. reduceCredits(state, update) — the state machine the live client hook
 *      runs to decide the displayed balance. The core rule that fixes the
 *      "navigating back shows an old balance" bug: a value fetched from the
 *      authoritative /api/credits endpoint always wins and latches; a `seed`
 *      (the server-rendered initial prop) is only honored until the first
 *      authoritative fetch arrives. After that, a stale initial prop — e.g.
 *      one served from the Next.js Router Cache when navigating back to a
 *      previously-visited page, or a bfcache restore — can NEVER overwrite a
 *      newer fetched balance.
 */

/** The subset of a `credits` table row that bears on the spendable balance. */
export interface CreditsRow {
  balance?: number | null;
  /** @deprecated legacy pre-unified-credits column — fallback only. */
  match_remaining?: number | null;
  /** @deprecated legacy pre-unified-credits column — fallback only. */
  teach_remaining?: number | null;
  /** Lifetime pool size, NOT the spendable balance — never used as the balance. */
  balance_limit?: number | null;
}

/**
 * Authoritative spendable-credit value for a `credits` row. Prefers
 * `credits.balance`; converts the legacy columns (1 match = 1 credit,
 * 1 teach = 2 credits) ONLY when `balance` is absent. Returns 0 for a missing
 * row so a display never blanks/NaNs.
 */
export function resolveSpendableBalance(row: CreditsRow | null | undefined): number {
  if (!row) return 0;
  if (typeof row.balance === 'number') return row.balance;
  const match = row.match_remaining ?? 0;
  const teach = row.teach_remaining ?? 0;
  return match + 2 * teach;
}

/** Live-balance state carried by the client hook. */
export interface LiveCreditState {
  balance: number;
  /**
   * True once a value has arrived from the authoritative /api/credits fetch.
   * Once set, server-prop `seed` updates are ignored (see reduceCredits).
   */
  authoritative: boolean;
}

/**
 * An update to the live balance.
 *  - 'seed'          : the server-rendered `initialCredits` prop. A first-paint
 *                      hint only — may be stale (Router Cache / bfcache).
 *  - 'authoritative' : a fresh read from /api/credits (Cache-Control: no-store).
 *                      This is the source of truth and always wins.
 */
export type CreditUpdate =
  | { source: 'seed'; balance: number }
  | { source: 'authoritative'; balance: number };

/** Initial state for a freshly-mounted hook, seeded from the server prop. */
export function initialCreditState(seedBalance: number): LiveCreditState {
  return { balance: seedBalance, authoritative: false };
}

/**
 * Decide the next displayed balance.
 *
 *  - An 'authoritative' update always applies and latches `authoritative`.
 *  - A 'seed' update applies ONLY while no authoritative value has been
 *    fetched yet. This is what prevents an old cached initial prop from
 *    restoring a stale balance after the true value has been fetched.
 */
export function reduceCredits(state: LiveCreditState, update: CreditUpdate): LiveCreditState {
  if (update.source === 'authoritative') {
    return { balance: update.balance, authoritative: true };
  }
  if (state.authoritative) return state; // ignore stale server props
  if (state.balance === update.balance) return state; // no-op — stable identity
  return { balance: update.balance, authoritative: false };
}
