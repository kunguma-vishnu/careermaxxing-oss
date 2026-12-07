import { createServiceClient } from '@/lib/supabase/server';
import { sanitizeMetadata, type SanitizedMetadata } from '@/lib/analytics/sanitize';

export interface ServerEventParams {
  eventName: string;
  userId?: string | null;
  sessionId?: string | null;
  route?: string | null;
  component?: string | null;
  action?: string | null;
  status?: string | null;
  userAgent?: string | null;
  /** First-touch UTM attribution — only ever set by the /api/analytics/track
   *  ingestion route from client-captured values (see lib/analytics/client.ts).
   *  Server-originated events (webhooks, roadmap generation) have no browser
   *  and leave these null. */
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  /** Real GA4 client_id (from the visitor's `_ga` cookie, captured
   *  client-side — see lib/analytics/client.ts getGaClientId()), for events
   *  that originate server-side but should attribute to a real GA4
   *  browsing session — currently only the Razorpay webhook's
   *  purchase_complete. Distinct from sessionId (our own internal id, used
   *  for the analytics_events row) — never conflate the two. */
  gaClientId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Best-effort server-side event tracking. Uses the service-role client
 * because analytics_events has no insert policy for the user-scoped client
 * (RLS is enabled with zero policies — see the 2026-07-10 migration); this
 * is the one place server code is expected to bypass RLS for this table.
 *
 * Must never throw and must never meaningfully slow down the caller: a
 * tracking failure is logged and swallowed, never surfaced. Callers that are
 * inside a serverless function (Vercel) should still `await` this — an
 * un-awaited insert can get cut off when the response returns and the
 * function execution context is frozen.
 */
export async function trackServerEvent(params: ServerEventParams): Promise<void> {
  const sanitizedMetadata = sanitizeMetadata(params.metadata);

  try {
    const supabase = createServiceClient();
    const { error } = await supabase.from('analytics_events').insert({
      event_name: params.eventName,
      user_id: params.userId ?? null,
      session_id: params.sessionId ?? null,
      route: params.route ?? null,
      component: params.component ?? null,
      action: params.action ?? null,
      status: params.status ?? null,
      user_agent: params.userAgent ?? null,
      utm_source: params.utmSource ?? null,
      utm_medium: params.utmMedium ?? null,
      utm_campaign: params.utmCampaign ?? null,
      utm_content: params.utmContent ?? null,
      metadata: sanitizedMetadata,
    });
    if (error) console.error('trackServerEvent insert failed (non-fatal):', error);
  } catch (err) {
    console.error('trackServerEvent failed (non-fatal):', err);
  }

  await sendServerEventToGA4(params.eventName, params.gaClientId, params.sessionId, sanitizedMetadata);
}

/**
 * Second destination: GA4's Measurement Protocol, for events that only ever
 * happen server-side (webhook grants, roadmap generation, etc. — nothing a
 * client-side gtag() call could ever see). Best-effort and awaited for the
 * same reason the Supabase insert above is: a serverless function's
 * execution context can be frozen right after the response is sent.
 *
 * GA4's Measurement Protocol requires a client_id. Preference order:
 *   1. gaClientId — the visitor's real GA4 client_id, when the caller
 *      captured one (currently only purchase_complete from the Razorpay
 *      webhook — see checkout/route.ts + webhook/route.ts). This is what
 *      lets GA4 attribute the event to the actual browsing session/source
 *      instead of creating an orphan user.
 *   2. sessionId — our own internal per-tab id (getSessionId() in
 *      client.ts). Not a registered GA4 client_id, but still a stable,
 *      real-browser-originated id, so it beats no id at all for events that
 *      never captured a gaClientId.
 *   3. 'server-anonymous' — truly server-only events with no browser origin
 *      at all (e.g. roadmap generation). Sends under a generic id rather
 *      than being dropped.
 */
async function sendServerEventToGA4(
  eventName: string,
  gaClientId: string | null | undefined,
  sessionId: string | null | undefined,
  metadata: SanitizedMetadata
): Promise<void> {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const apiSecret = process.env.GA_API_SECRET;
  if (!measurementId || !apiSecret) return;

  try {
    await fetch(
      `https://www.google-analytics.com/mp/collect?measurement_id=${measurementId}&api_secret=${apiSecret}`,
      {
        method: 'POST',
        body: JSON.stringify({
          client_id: gaClientId || sessionId || 'server-anonymous',
          events: [{ name: eventName, params: metadata }],
        }),
      }
    );
  } catch (err) {
    console.error('trackServerEvent GA4 send failed (non-fatal):', err);
  }
}
