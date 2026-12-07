-- 2026-07-21 · Portfolio: user-authored extras + three new themes
--
-- Run this in the Supabase SQL editor. Nothing applies automatically.
--
-- Two independent changes, both additive and both safe to re-run:
--
-- 1) `portfolios.extras` — a new jsonb column holding OPTIONAL, USER-AUTHORED
--    detail that is never AI-generated: hobbies, references, languages, skill
--    ratings, tool/software ratings. This deliberately does NOT live inside
--    `portfolios.content`, because `content` is overwritten wholesale by
--    `runPortfolioContent` on every regenerate (app/api/portfolio/route.ts) —
--    storing hand-entered data there would silently destroy it the next time
--    the user hit "Apply changes". `extras` is written only by
--    PATCH /api/portfolio/extras and is never read by any prompt.
--
--    Defaults to '{}' and is NOT NULL, so every pre-existing row becomes a
--    valid "no extras yet" row with no backfill. Renderers treat an empty
--    object as "omit those sections entirely".
--
-- 2) The `template` check constraint gains three ids: 'timeline', 'spotlight',
--    'split'. The existing 'aurora' / 'mono' / 'slate' ids are unchanged and
--    those three themes render exactly as before.

-- ---- 1) extras column ----
alter table public.portfolios
  add column if not exists extras jsonb not null default '{}'::jsonb;

-- ---- 2) widen the template check ----
-- The original constraint was created inline by
-- supabase/2026-07-09-unified-credits-profile-portfolio.sql, so it carries
-- Postgres's generated name `portfolios_template_check`.
alter table public.portfolios
  drop constraint if exists portfolios_template_check;

alter table public.portfolios
  add constraint portfolios_template_check
  check (template in ('aurora', 'mono', 'slate', 'timeline', 'spotlight', 'split'));

-- No RLS changes: `extras` sits on public.portfolios, which already has
-- "own portfolios write" (auth.uid() = user_id) for writes and
-- "public portfolio read" (select using true) for the public /p/[slug] page.
-- Extras are shown on that public page by design — they are portfolio content.
