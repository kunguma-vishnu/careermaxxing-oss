import Link from 'next/link';
import type { TimeRangeId, KnownEventName } from '@/lib/adminAnalytics';
import { TIME_RANGES } from '@/lib/adminAnalytics';
import { ShieldIcon, GaugeIcon, ChevronRightIcon } from '@/components/icons';

export interface RecentActivityRow {
  createdAt: string;
  eventName: string;
  userId: string | null;
  route: string | null;
  component: string | null;
  action: string | null;
  status: string | null;
  metadata: Record<string, string | number | boolean>;
}

interface Summary {
  totalUsers: number;
  active24h: number;
  active7d: number;
  totalEvents: number;
  resumeUploads: number;
  analyses: number;
  jobScans: number;
  rewrites: number;
  pricingCtaClicks: number;
  paidPurchases: number;
  aiFailures: number;
  aiRetries: number;
  /** All-time count of credit_purchases.status = 'superseded' — money
   * captured but never applied, needs a manual refund. Not time-windowed
   * (unlike the other cards): it stays actionable regardless of the
   * selected range. See app/api/billing/webhook/route.ts handlePaymentCaptured. */
  supersededPurchases: number;
}

/** Privacy-safe display id — first 8 chars only, never the full uuid/email. */
function shortId(userId: string | null): string {
  return userId ? userId.slice(0, 8) : 'anonymous';
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });
}

function Card({ label, value, warn }: { label: string; value: number | string; warn?: boolean }) {
  return (
    <div className="panel p-4">
      <p className="readout text-mist">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${warn ? 'text-warning' : 'text-ink'}`}>{value}</p>
    </div>
  );
}

export default function AdminAnalyticsView({
  range,
  eventFilter,
  knownEventNames,
  summary,
  funnel,
  featureUsage,
  recentActivity,
  hasQueryError,
}: {
  range: TimeRangeId;
  eventFilter: KnownEventName | 'all';
  knownEventNames: readonly KnownEventName[];
  summary: Summary;
  funnel: { key: string; label: string; value: number }[];
  featureUsage: { eventName: string; count: number }[];
  recentActivity: RecentActivityRow[];
  hasQueryError: boolean;
}) {
  const funnelMax = Math.max(1, ...funnel.map((f) => f.value));

  return (
    <main className="mx-auto max-w-6xl px-6 pb-24 pt-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-1 grid h-9 w-9 flex-none place-items-center rounded-lg bg-primary/10 text-primary">
            <ShieldIcon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold text-ink">Admin · Analytics</h1>
            <p className="mt-1 max-w-xl text-sm text-slate">
              Product-owner-only view. No resume, job, prompt, or contact data is ever shown here. See
              docs/ARCHITECTURE.md &quot;Admin analytics dashboard&quot; for the privacy contract.
            </p>
          </div>
        </div>
        <Link href="/profile" className="text-sm font-medium text-primary hover:underline">
          ← Back to app
        </Link>
      </div>

      {hasQueryError && (
        <div className="panel mb-6 px-4 py-3 text-sm text-warning">
          Some data could not be loaded. Try refreshing the page.
        </div>
      )}

      {/* ---------- filters ---------- */}
      <form className="mb-6 flex flex-wrap items-center gap-3" action="/admin/analytics" method="GET">
        <div className="flex items-center gap-1 rounded-lg border border-hairline p-1">
          {TIME_RANGES.map((r) => (
            <Link
              key={r.id}
              href={`/admin/analytics?range=${r.id}${eventFilter !== 'all' ? `&event=${eventFilter}` : ''}`}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                range === r.id ? 'bg-primary/10 text-primary' : 'text-slate hover:text-ink'
              }`}
            >
              {r.label}
            </Link>
          ))}
        </div>

        <input type="hidden" name="range" value={range} />
        <label className="flex items-center gap-2 text-xs text-slate">
          Event type
          <select
            name="event"
            defaultValue={eventFilter}
            className="rounded-md border border-hairline bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-primary"
          >
            <option value="all">All events</option>
            {knownEventNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded-md border border-hairline px-3 py-1.5 text-xs font-medium text-slate hover:border-primary hover:text-primary"
        >
          Apply
        </button>
      </form>

      {/* ---------- summary cards ---------- */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Card label="Total users" value={summary.totalUsers} />
        <Card label="Active (24h)" value={summary.active24h} />
        <Card label="Active (7d)" value={summary.active7d} />
        <Card label="Events in range" value={summary.totalEvents} />
        <Card label="Resume uploads" value={summary.resumeUploads} />
        <Card label="Analyses" value={summary.analyses} />
        <Card label="Job scans" value={summary.jobScans} />
        <Card label="Rewrites" value={summary.rewrites} />
        <Card label="Pricing CTA clicks" value={summary.pricingCtaClicks} />
        <Card label="Paid purchases" value={summary.paidPurchases} />
        <Card label="AI provider failures" value={summary.aiFailures} />
        <Card label="AI retries" value={summary.aiRetries} />
        <Card
          label="Superseded purchases (needs refund)"
          value={summary.supersededPurchases}
          warn={summary.supersededPurchases > 0}
        />
      </div>
      {summary.supersededPurchases > 0 && (
        <p className="mt-2 text-xs text-warning">
          All-time count, not limited to the selected range. Money was captured but never applied to an account.
          Filter &quot;Recent activity&quot; below by <code className="font-mono">billing_purchase_superseded</code> for
          details, then process a manual refund in the Razorpay dashboard.
        </p>
      )}

      {/* ---------- funnel ---------- */}
      <section className="panel mt-8 p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
          <GaugeIcon className="h-4 w-4 text-primary" /> Conversion funnel
        </h2>
        <p className="mt-1 text-xs text-mist">Distinct users per step, selected range. Each step is independent (not strictly sequential).</p>
        <div className="mt-4 flex flex-col gap-3">
          {funnel.map((f) => (
            <div key={f.key} className="flex items-center gap-3">
              <span className="w-40 flex-none text-xs text-slate">{f.label}</span>
              <div className="h-2 flex-1 rounded-full bg-hairline">
                <div className="h-2 rounded-full bg-primary" style={{ width: `${(f.value / funnelMax) * 100}%` }} />
              </div>
              <span className="w-12 flex-none text-right text-xs font-medium text-ink">{f.value}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- feature usage ---------- */}
      <section className="panel mt-6 p-6">
        <h2 className="text-lg font-semibold text-ink">Feature usage</h2>
        <p className="mt-1 text-xs text-mist">Event counts by name, selected range.</p>
        {featureUsage.length === 0 ? (
          <p className="mt-4 text-sm text-slate">No events recorded in this range.</p>
        ) : (
          <div className="mt-4 flex flex-col divide-y divide-hairline">
            {featureUsage.map((f) => (
              <div key={f.eventName} className="flex items-center justify-between py-2 text-sm">
                <span className="font-mono text-xs text-slate">{f.eventName}</span>
                <span className="font-semibold text-ink">{f.count}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ---------- recent activity ---------- */}
      <section className="panel mt-6 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">Recent activity</h2>
          <span className="text-xs text-mist">Most recent {recentActivity.length} events</span>
        </div>
        {recentActivity.length === 0 ? (
          <p className="mt-4 text-sm text-slate">No activity to show for this range/filter.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-hairline text-mist">
                  <th className="py-2 pr-3 font-medium">Time</th>
                  <th className="py-2 pr-3 font-medium">Event</th>
                  <th className="py-2 pr-3 font-medium">User</th>
                  <th className="py-2 pr-3 font-medium">Route</th>
                  <th className="py-2 font-medium">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {recentActivity.map((row, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap py-2 pr-3 text-slate">{fmtTime(row.createdAt)}</td>
                    <td className="whitespace-nowrap py-2 pr-3 font-mono text-ink">{row.eventName}</td>
                    <td className="whitespace-nowrap py-2 pr-3 font-mono text-slate">{shortId(row.userId)}</td>
                    <td className="whitespace-nowrap py-2 pr-3 text-slate">{row.route ?? '—'}</td>
                    <td className="py-2 text-slate">
                      {Object.keys(row.metadata).length === 0 ? (
                        '—'
                      ) : (
                        <span className="font-mono text-[11px]">
                          {Object.entries(row.metadata)
                            .map(([k, v]) => `${k}=${v}`)
                            .join(' · ')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="mt-6 flex items-center gap-1 text-xs text-mist">
        <ChevronRightIcon className="h-3 w-3" /> This page only ever queries bounded, server-aggregated data. It never
        loads the full event table into the browser.
      </p>
    </main>
  );
}
