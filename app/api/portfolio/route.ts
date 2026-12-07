import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runPortfolioContent, modelFor, type PortfolioContent, type Provider, type UsageInfo } from '@/lib/ai';
import { CREDIT_COSTS } from '@/lib/pricing';
import { logCreditEvent } from '@/lib/credits';
import { isDemo, mockPortfolio } from '@/lib/mockData';
import { withDetail } from '@/lib/debug';
import { isPortfolioTemplateId, type PortfolioTemplateId } from '@/lib/portfolio/templates';
import { readPortfolioExtras, sanitizePortfolioExtras, type PortfolioExtras } from '@/lib/portfolio/extras';
import { isEntitled } from '@/lib/entitlement';
import { logAIUsage } from '@/lib/aiUsage';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';
import { trackServerEvent } from '@/lib/analytics/server';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rateLimit';
import { acquireGenerationLock, releaseGenerationLock } from '@/lib/generationLock';
import { selectSingleWithRetry } from '@/lib/dbRetry';
import { isEmailVerified, EMAIL_UNCONFIRMED_BODY } from '@/lib/emailVerification';
import { roadmapRoleFamily } from '@/lib/roadmap/roleFamily';

export const runtime = 'nodejs';
export const maxDuration = 120;

/**
 * Shown when a single-row lookup that gates create-vs-reuse still fails after
 * retries. Deliberately blames our service, confirms nothing changed, and asks
 * the user to retry — never implies their portfolio/account is at fault.
 */
const LOOKUP_FAILED_MESSAGE =
  "We couldn't load your saved portfolio just now, so nothing was changed. This is a temporary problem on our end. Please try again in a moment.";

function publicPhotoUrl(supabase: ReturnType<typeof createClient>, path: string | null): string | null {
  if (!path) return null;
  return supabase.storage.from('portraits').getPublicUrl(path).data.publicUrl;
}

/** GET: current portfolio (if any) + tier. Zero tokens. */
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const [{ data: profile }, { data: row }, { data: roadmap }] = await Promise.all([
    supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
    supabase.from('portfolios').select('slug, template, content, photo_path, extras, updated_at').eq('user_id', user.id).maybeSingle(),
    // Best-effort only: used purely to pre-select the role in the extras
    // modal's field picker. A portfolio never requires a roadmap, so a missing
    // row is normal and the modal falls back to its generic field set.
    supabase.from('roadmaps').select('content').eq('user_id', user.id).maybeSingle(),
  ]);

  const roleId =
    (roadmap?.content as { onboarding?: { role_id?: string } } | null)?.onboarding?.role_id ?? null;

  return NextResponse.json({
    paid: isEntitled(profile),
    portfolio: row
      ? {
          slug: row.slug,
          template: row.template,
          content: row.content,
          photo_url: publicPhotoUrl(supabase, row.photo_path),
          extras: readPortfolioExtras(row.extras),
          role_id: roleId,
          updated_at: row.updated_at,
        }
      : null,
  });
}

/**
 * POST (multipart form): create or update the portfolio.
 * Fields: template (aurora|mono|slate), photo (optional image file),
 * regenerate ("true" to re-run the AI content call).
 *
 * Credit rules: first-ever content generation is FREE; regenerating content
 * costs CREDIT_COSTS.portfolio_regen. Switching template or photo alone is
 * always free (no AI involved), but capped at 1 per rolling 24h
 * (RATE_LIMITS.portfolio_apply) — the paid regenerate path has no such cap
 * since spending a credit each time is itself the limiter.
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  if (!isEmailVerified(user)) return NextResponse.json(EMAIL_UNCONFIRMED_BODY, { status: 403 });
  bindAITelemetryUser(user.id);

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: 'Bad request.' }, { status: 400 });

  // Validated against the shared registry in lib/portfolio/templates.ts, so a
  // new theme is added in exactly one place. Must stay in step with the
  // `portfolios_template_check` constraint (see the 2026-07-21 migration).
  const template = String(form.get('template') ?? 'aurora');
  if (!isPortfolioTemplateId(template)) {
    return NextResponse.json({ error: 'Unknown template.' }, { status: 400 });
  }
  const regenerate = String(form.get('regenerate') ?? 'false') === 'true';
  const photo = form.get('photo');

  // This lookup decides free-first-create vs paid-regenerate AND whether an
  // existing slug is kept or a new one minted. A transient DB failure that
  // silently returned `null` here would misprice the write as free, generate a
  // fresh slug, and overwrite the existing row — permanently breaking every
  // shared link. Retry the blip; only a persistent failure stops the request,
  // before any credit/slug/AI step, so nothing is charged or changed.
  const existingRes = await selectSingleWithRetry<{
    slug: string;
    content: unknown;
    photo_path: string | null;
  }>(
    () =>
      supabase
        .from('portfolios')
        .select('slug, content, photo_path')
        .eq('user_id', user.id)
        .maybeSingle(),
    { label: 'portfolio existing-row lookup' }
  );
  if (existingRes.error) {
    return NextResponse.json({ error: LOOKUP_FAILED_MESSAGE }, { status: 503 });
  }
  const existing = existingRes.data;

  // Free "Apply changes" (template/photo-only, no AI, no credit — the
  // `!needsAi` branch below) gets its own 1-per-24h ceiling, checked before
  // any storage write so a rate-limited request changes nothing. Scoped
  // strictly to this branch: `regenerate=true` never reaches this check and
  // is unaffected — it already self-limits by costing a credit.
  const isFreeApply = !!existing?.content && !regenerate;
  if (isFreeApply) {
    const rl = await checkRateLimit(user.id, 'portfolio_apply', RATE_LIMITS.portfolio_apply);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: 'rate_limited',
          message: "You've already updated your portfolio today. You can make your next change tomorrow.",
        },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 24 * 60 * 60) } }
      );
    }
  }

  // ---- portrait upload (own folder; public-read bucket) ----
  let photoPath = existing?.photo_path ?? null;
  if (photo && photo instanceof File && photo.size > 0) {
    if (photo.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Portrait must be under 5 MB.' }, { status: 400 });
    }
    const ext = photo.type === 'image/png' ? 'png' : photo.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${user.id}/portrait.${ext}`;
    const buf = Buffer.from(await photo.arrayBuffer());
    const { error: upErr } = await supabase.storage
      .from('portraits')
      .upload(path, buf, { upsert: true, contentType: photo.type || 'image/jpeg' });
    if (upErr) {
      console.error('portrait upload failed:', upErr);
      return NextResponse.json({ error: 'Portrait upload failed.' }, { status: 500 });
    }
    photoPath = path;
  }

  // A portrait is required before a portfolio can be generated at all — this
  // mirrors the client-side gate in PortfolioTab, but is enforced here too so
  // the requirement can't be bypassed by calling the API directly. Checked
  // before any credit spend below so a missing photo never costs a credit.
  if (!photoPath) {
    return NextResponse.json(
      { error: 'Upload a portrait photo before generating your portfolio.' },
      { status: 400 }
    );
  }

  // ---- content: reuse unless first run or explicit regenerate ----
  let content = (existing?.content as PortfolioContent | undefined) ?? null;
  const needsAi = !content || regenerate;
  let spentCost = 0;
  let demo = false;

  if (needsAi) {
    const { data: resume } = await supabase
      .from('resumes')
      .select('raw_text')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!resume) {
      return NextResponse.json(
        { error: 'Upload and analyze your resume on the Profile page first.' },
        { status: 400 }
      );
    }
    // Demo resumes skip the model and the credit spend.
    demo = isDemo(resume.raw_text);
    let roleFamily: ReturnType<typeof roadmapRoleFamily> = null;

    if (!demo) {
      // Best-effort only, same fallback contract as the GET handler's role_id
      // lookup above: a portfolio never requires a roadmap, so a missing row
      // just means no family-conditioned prompt guidance (unchanged prompt).
      const { data: roadmapForFamily } = await supabase
        .from('roadmaps')
        .select('content')
        .eq('user_id', user.id)
        .maybeSingle();
      roleFamily = roadmapRoleFamily(
        (roadmapForFamily?.content as { onboarding?: { role_id?: string } } | null)?.onboarding?.role_id ?? null
      );

      const rl = await checkRateLimit(user.id, 'portfolio', RATE_LIMITS.portfolio);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: 'rate_limited', message: 'You are regenerating too quickly. Wait a bit and try again.' },
          { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } }
        );
      }
      // Duplicate-request lock — see lib/generationLock.ts (portfolios is
      // one row per user with NOT NULL content, so it can't hold a null
      // "pending" placeholder).
      if (!(await acquireGenerationLock(supabase, user.id, 'portfolio'))) {
        return NextResponse.json(
          { error: 'generation_in_progress', message: 'Your portfolio is already being generated. Try again in a moment.' },
          { status: 409 }
        );
      }
    }

    const cost = demo ? 0 : existing?.content ? CREDIT_COSTS.portfolio_regen : 0; // first generation free
    if (cost > 0) {
      const { data: spent, error: spendError } = await supabase.rpc('spend_credits', { p_amount: cost });
      if (spendError) {
        if (!demo) await releaseGenerationLock(supabase, user.id, 'portfolio');
        return NextResponse.json({ error: 'Credit check failed.' }, { status: 500 });
      }
      if (!spent) {
        if (!demo) await releaseGenerationLock(supabase, user.id, 'portfolio');
        return NextResponse.json({ error: 'out_of_credits' }, { status: 402 });
      }
      spentCost = cost;
    }

    await trackServerEvent({ eventName: 'portfolio_started', userId: user.id, metadata: { demo, regenerate } });

    const startedAt = Date.now();
    let usage: UsageInfo | undefined;
    let servedByProvider: Provider | undefined;
    let attemptCount = 1;
    try {
      content = demo
        ? mockPortfolio()
        : await runPortfolioContent(
            resume.raw_text,
            (u, p, a) => {
              usage = u;
              servedByProvider = p;
              attemptCount = a;
            },
            roleFamily
          );
      if (!demo) {
        const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
        await logAIUsage({
          userId: user.id,
          feature: 'portfolio',
          primaryProvider: servedByProvider ?? 'unknown',
          primaryModel: model,
          provider: servedByProvider ?? 'unknown',
          model,
          attempt: attemptCount,
          fallbackUsed: false,
          usage,
          success: true,
          durationMs: Date.now() - startedAt,
        });
      }
      await trackServerEvent({ eventName: 'portfolio_succeeded', userId: user.id, metadata: { demo, regenerate } });
    } catch (err) {
      console.error('portfolio content failed:', err);
      if (!demo) {
        const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
        await logAIUsage({
          userId: user.id,
          feature: 'portfolio',
          primaryProvider: servedByProvider ?? 'unknown',
          primaryModel: model,
          provider: servedByProvider ?? 'unknown',
          model,
          attempt: attemptCount,
          fallbackUsed: false,
          usage,
          success: false,
          durationMs: Date.now() - startedAt,
        });
      }
      if (spentCost) await supabase.rpc('refund_credits', { p_amount: spentCost });
      if (!demo) await releaseGenerationLock(supabase, user.id, 'portfolio');
      return NextResponse.json(
        withDetail({ error: 'Generation failed. Any credits spent were refunded. Try again.' }, err),
        { status: 502 }
      );
    }
    if (!demo) await releaseGenerationLock(supabase, user.id, 'portfolio');
  }

  // ---- slug: keep existing; else derive from name ----
  let slug = existing?.slug ?? null;
  if (!slug) {
    const base =
      content!.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32) || 'me';
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }

  // Extras from a pre-first-generation "Add extra details" fill (see
  // ProfileExtras.tsx / PortfolioExtrasModal.tsx): only meaningful — and only
  // included — on the row's initial insert. Once a row exists, extras are
  // edited exclusively through PATCH /api/portfolio/extras, so this must
  // never overwrite an existing row's extras on a later apply/regenerate.
  let initialExtras: PortfolioExtras | null = null;
  if (!existing) {
    const rawExtras = form.get('extras');
    if (typeof rawExtras === 'string' && rawExtras) {
      try {
        const sanitized = sanitizePortfolioExtras(JSON.parse(rawExtras));
        if (Object.keys(sanitized).length) initialExtras = sanitized;
      } catch {
        // Malformed extras must never block portfolio creation itself.
      }
    }
  }

  const { error } = await supabase.from('portfolios').upsert(
    {
      user_id: user.id,
      slug,
      template,
      content: content!,
      photo_path: photoPath,
      updated_at: new Date().toISOString(),
      ...(initialExtras ? { extras: initialExtras } : {}),
    },
    { onConflict: 'user_id' }
  );
  if (error) {
    console.error('portfolio save failed:', error);
    if (spentCost) await supabase.rpc('refund_credits', { p_amount: spentCost });
    return NextResponse.json({ error: 'Could not save your portfolio.' }, { status: 500 });
  }

  // Ledger: record only when the AI actually ran (a spend or the free first
  // create). Template/photo-only saves don't touch credits, so skip those.
  if (needsAi) {
    const created = !existing?.content;
    await logCreditEvent(supabase, user.id, {
      action: created ? 'portfolio_create' : 'portfolio_regen',
      label: created ? 'Portfolio site created' : 'Portfolio content regenerated',
      amount: spentCost,
      meta: { slug, template },
    });
  }

  return NextResponse.json({
    portfolio: {
      slug,
      template,
      content,
      photo_url: publicPhotoUrl(supabase, photoPath),
      updated_at: new Date().toISOString(),
    },
  });
}
