import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { trackServerEvent } from '@/lib/analytics/server';

export const runtime = 'nodejs';
export const maxDuration = 10;

const MAX_EVENT_NAME_LEN = 64;
const MAX_STRING_FIELD_LEN = 200;

function cleanString(value: unknown, max = MAX_STRING_FIELD_LEN): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

/**
 * Analytics ingestion endpoint — the ONLY thing allowed to write to
 * analytics_events. Client tracking (lib/analytics/client.ts) posts here
 * instead of talking to Supabase directly, so RLS on that table can stay
 * fully locked down (no insert policy at all — see the 2026-07-10 migration).
 *
 * Auth is optional: anonymous session events (pre-signup landing page views,
 * pricing CTA clicks) are allowed and expected. When a session cookie is
 * present we attach the user id; otherwise the event is still recorded with
 * just a session_id.
 *
 * This route must never expose internal errors or let a tracking failure
 * affect the caller — it always resolves with a 204, even on failure.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const eventName = cleanString(body?.event_name, MAX_EVENT_NAME_LEN);
    if (!eventName) return new NextResponse(null, { status: 204 });

    // Best-effort: an anonymous visitor has no session cookie, and that's a
    // normal, expected case here — not an error.
    let userId: string | null = null;
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id ?? null;
    } catch {
      userId = null;
    }

    // UTM attribution: first-touch values captured client-side (see
    // lib/analytics/client.ts getUtmParams) — re-validated/truncated here
    // like every other client-supplied field. Dedicated columns, not
    // metadata (sanitizeMetadata would drop utm_content's /content/i key).
    const utm = body?.utm && typeof body.utm === 'object' ? body.utm : null;
    await trackServerEvent({
      eventName,
      userId,
      sessionId: cleanString(body?.session_id),
      route: cleanString(body?.route),
      component: cleanString(body?.component),
      action: cleanString(body?.action),
      status: cleanString(body?.status),
      userAgent: cleanString(req.headers.get('user-agent'), 300),
      utmSource: cleanString(utm?.utm_source, 100),
      utmMedium: cleanString(utm?.utm_medium, 100),
      utmCampaign: cleanString(utm?.utm_campaign, 100),
      utmContent: cleanString(utm?.utm_content, 100),
      metadata: body?.metadata,
    });

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    console.error('analytics track route failed (non-fatal):', err);
    // Never leak internal errors to the client — see file header.
    return new NextResponse(null, { status: 204 });
  }
}
