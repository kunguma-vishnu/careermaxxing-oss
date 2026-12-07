'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import {
  UploadIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LockIcon,
  AlertIcon,
  CheckIcon,
  ArrowRightIcon,
  ShieldIcon,
} from '@/components/icons';
import { scoreBandFor } from '@/lib/scoreBand';
import { useCountUp } from '@/lib/useCountUp';

/** Real, demo-fixture-sourced data — computed server-side from
 *  buildDashboard(mockAudit()), the same function the real Profile
 *  dashboard renders from. Nothing here is invented. */
export interface HeroDashboardData {
  overall: number;
  potential: number;
  gain: number;
  subScores: { name: string; score: number }[];
  issues: { severity: 'critical' | 'high' | 'medium' | 'low'; title: string; detail: string }[];
  improvement: { before: string; after: string } | null;
}

/** Real loading-stage copy from lib/aiLoadingStages.ts's AUDIT_STAGES —
 *  the exact messages shown during a real profile analysis. */
const AUDIT_STAGE_MESSAGES = [
  'Reading your resume…',
  'Scoring your profile across 10 ATS signals…',
  'Finding gaps and rewriting weak bullets…',
  'Matching you to roles, companies, and pay bands…',
  'Packaging your final report…',
];

const SLIDE_MS = 4200;
const CIRCUMFERENCE = 327; // 2 * PI * 52, rounded — matches the r=52 gauge below

function severityClasses(sev: 'critical' | 'high' | 'medium' | 'low') {
  if (sev === 'critical' || sev === 'high') return { badge: 'bg-danger-soft text-danger', title: 'text-danger' };
  if (sev === 'medium') return { badge: 'bg-warning-soft text-warning', title: 'text-warning' };
  return { badge: 'bg-surface-2 text-mist', title: 'text-ink' };
}

/**
 * Circular score gauge — same geometry the design was built against, now
 * colored per lib/scoreBand.ts instead of a fixed Tailwind stroke class.
 * `value` is expected to already be the live/animated number (see
 * useCountUp below), so the band — and therefore the gradient — sweeps
 * red -> amber -> blue -> green as a caller's count-up climbs through it,
 * same mechanic as components/ProfileDashboard.tsx's ScoreRing.
 *
 * The gradient id is keyed on a per-instance useId(), not just band.token:
 * all three gauges (Analysing/Score/Improved) stay mounted simultaneously
 * (slides toggle via CSS, not unmount), so two of them landing on the same
 * band at once would otherwise emit duplicate SVG ids — url(#...) resolution
 * across duplicate ids is undefined, and browsers can resolve it to a copy
 * sitting inside a currently-hidden (display:none) slide, which isn't a
 * valid paint source, so the arc silently renders with no color at all.
 */
function ScoreGauge({ value, size = 132 }: { value: number; size?: number }) {
  const band = scoreBandFor(value);
  const dash = Math.round((value / 100) * CIRCUMFERENCE);
  const uid = useId().replace(/:/g, '');
  const gradientId = `hero-gauge-${uid}-${band.token}`;
  return (
    <div className="relative mx-auto mt-4 flex-none" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="block" style={{ width: size, height: size }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={`rgb(var(--score-${band.token}-from))`} />
            <stop offset="100%" stopColor={`rgb(var(--score-${band.token}-to))`} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="52" fill="none" className="stroke-surface-2" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${CIRCUMFERENCE}`}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="text-[28px] font-extrabold leading-none tracking-tight"
          style={{ color: `rgb(var(--score-${band.token}-text))` }}
        >
          {value}
        </span>
        <span className="mt-0.5 text-[11px] text-mist">/100</span>
      </div>
    </div>
  );
}

/**
 * Replays a count-up each time the carousel's active slide lands on
 * `targetIndex` — including every time the loop comes back around, not just
 * the first visit. `seq` starts at 0 (useCountUp's "no animation" runId), so
 * nothing animates while off-screen; the effect below bumps it to a new
 * value the instant the slide becomes active, which is what actually
 * triggers useCountUp's animation.
 */
function useSlideReveal(activeSlide: number, targetIndex: number): number {
  const [seq, setSeq] = useState(0);
  useEffect(() => {
    if (activeSlide === targetIndex) setSeq((s) => s + 1);
  }, [activeSlide, targetIndex]);
  return seq;
}

function StepBadge({ n }: { n: number }) {
  return (
    <span className="grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-primary text-[13px] font-bold text-on-primary">
      {n}
    </span>
  );
}

export default function HeroJourneyCarousel({ data }: { data: HeroDashboardData }) {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const restartTimer = useCallback(() => {
    clearTimer();
    if (paused) return;
    timerRef.current = setInterval(() => setSlide((s) => (s + 1) % 6), SLIDE_MS);
  }, [clearTimer, paused]);

  useEffect(() => {
    restartTimer();
    return clearTimer;
  }, [restartTimer, clearTimer]);

  const go = (i: number) => {
    setSlide(((i % 6) + 6) % 6);
    restartTimer();
  };

  // Three chained count-up legs, each continuing from the previous one's
  // endpoint (0 -> 33 -> overall -> potential), replaying every time the
  // carousel loops back to that slide. See useSlideReveal's doc comment.
  const analysingSeq = useSlideReveal(slide, 1);
  const scoreSeq = useSlideReveal(slide, 2);
  const improvedSeq = useSlideReveal(slide, 5);
  const analysingValue = useCountUp(33, analysingSeq, 0);
  const scoreValue = useCountUp(data.overall, scoreSeq, 33);
  const improvedValue = useCountUp(data.potential, improvedSeq, data.overall);

  const scoreBand = scoreBandFor(scoreValue);
  const beforeBand = scoreBandFor(data.overall);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="flex flex-col rounded-2xl border border-hairline bg-surface p-5 pb-4 shadow-card sm:p-6"
    >
      <div className="relative h-[476px] sm:h-[452px]">
        {/* Slide 1 — Upload */}
        <div className={`absolute inset-0 flex-col ${slide === 0 ? 'flex' : 'hidden'}`}>
          <div className="flex items-center gap-2.5">
            <StepBadge n={1} />
            <p className="m-0 flex-1 text-[15.5px] font-semibold text-ink">Upload your resume</p>
            <span className="rounded-full bg-primary/[0.08] px-2.5 py-1 text-[11px] font-semibold text-primary">
              It&#8217;s free
            </span>
          </div>
          <p className="ml-9 mt-2 text-[12.5px] text-mist">Get your free ATS and profile analysis.</p>
          <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-2.5 rounded-xl border-[1.5px] border-dashed border-primary/40 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary text-on-primary">
              <UploadIcon className="h-5 w-5" />
            </span>
            <p className="m-0 text-[13.5px] font-medium text-ink">Drag &amp; drop your resume here</p>
            <p className="-mt-1 text-[11.5px] text-mist">or</p>
            <span className="inline-flex cursor-pointer rounded-lg border border-hairline px-4.5 py-2 text-[13px] font-semibold text-primary">
              Choose file
            </span>
            <p className="m-0 text-[11px] text-mist">PDF, DOCX or plain text</p>
          </div>
          <div className="mt-3.5 flex items-center justify-center gap-2 text-[12px] text-slate">
            <LockIcon className="h-3.5 w-3.5 text-primary" />
            Your data is private &amp; secure
          </div>
        </div>

        {/* Slide 2 — Analysing */}
        <div className={`absolute inset-0 flex-col ${slide === 1 ? 'flex' : 'hidden'}`}>
          <div className="flex items-center gap-2.5">
            <StepBadge n={2} />
            <p className="m-0 flex-1 text-[15.5px] font-semibold text-ink">Analysing your resume&#8230;</p>
            <span className="rounded-full bg-primary/[0.08] px-2.5 py-1 text-[11px] font-semibold text-primary">
              ~30s
            </span>
          </div>
          <p className="ml-9 mt-2 text-[12.5px] text-mist">This usually takes around 30 seconds.</p>
          <ScoreGauge value={analysingValue} />
          <div className="mx-auto mt-3.5 flex flex-col gap-2">
            {AUDIT_STAGE_MESSAGES.map((m, i) => (
              <div key={m} className="flex items-center gap-2">
                <span className={`h-2 w-2 flex-none rounded-full ${i === 0 ? 'bg-primary' : 'bg-hairline'}`} />
                <span className={`text-[12.5px] ${i === 0 ? 'font-semibold text-primary' : 'text-mist'}`}>{m}</span>
              </div>
            ))}
          </div>
          <div className="flex-1" />
          <div className="flex items-center gap-2 rounded-[10px] bg-primary/[0.06] px-3.5 py-2.5 text-[12.5px] font-medium text-primary">
            <ShieldIcon className="h-3.5 w-3.5 flex-none" />
            Secure analysis in progress &#8212; please don&#8217;t close this window.
          </div>
        </div>

        {/* Slide 3 — Score */}
        <div className={`absolute inset-0 flex-col ${slide === 2 ? 'flex' : 'hidden'}`}>
          <div className="flex items-center gap-2.5">
            <StepBadge n={3} />
            <p className="m-0 flex-1 text-[15.5px] font-semibold text-ink">Your resume score</p>
            <span
              className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
              style={{
                backgroundColor: `rgb(var(--score-${scoreBand.token}-from) / 0.12)`,
                color: `rgb(var(--score-${scoreBand.token}-text))`,
              }}
            >
              {scoreBand.label}
            </span>
          </div>
          <p className="ml-9 mt-2 text-[12.5px] text-mist">Here&#8217;s how your resume performs right now.</p>
          <ScoreGauge value={scoreValue} />
          <div className="mt-3.5 grid grid-cols-2 gap-x-5 gap-y-2">
            {data.subScores.map((s) => {
              const band = scoreBandFor(s.score);
              return (
                <div key={s.name} className="flex items-center gap-2">
                  <span className="w-[122px] flex-none truncate text-[11px] text-slate">{s.name}</span>
                  <span className="h-[5px] flex-1 rounded-full bg-surface-2">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${s.score}%`, backgroundColor: `rgb(var(--score-${band.token}-from))` }}
                    />
                  </span>
                  <span className="w-5 flex-none text-right text-[11px] font-semibold text-ink">{s.score}</span>
                </div>
              );
            })}
          </div>
          <div className="flex-1" />
          <div className="rounded-[10px] bg-primary/[0.06] px-3.5 py-2.5 text-[12.5px] font-medium text-primary">
            {scoreBand.note}
          </div>
        </div>

        {/* Slide 4 — Issues */}
        <div className={`absolute inset-0 flex-col ${slide === 3 ? 'flex' : 'hidden'}`}>
          <div className="flex items-center gap-2.5">
            <StepBadge n={4} />
            <p className="m-0 flex-1 text-[15.5px] font-semibold text-ink">Issues costing you interviews</p>
          </div>
          <p className="ml-9 mt-2 text-[12.5px] text-mist">These reduce your chances of getting shortlisted.</p>
          <div className="mt-2.5 flex flex-1 flex-col justify-center gap-3">
            {data.issues.map((issue) => {
              const c = severityClasses(issue.severity);
              return (
                <div key={issue.title} className="flex items-start gap-2.5 rounded-[11px] border border-hairline bg-bg px-3.5 py-3">
                  <span className={`mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full ${c.badge}`}>
                    <AlertIcon className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className={`m-0 text-[13px] font-semibold capitalize ${c.title}`}>{issue.title}</p>
                    <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate">{issue.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="rounded-[10px] bg-primary/[0.06] px-3.5 py-2.5 text-[12.5px] font-medium text-primary">
            Every issue is ranked by severity in your full report.
          </div>
        </div>

        {/* Slide 5 — Next steps */}
        <div className={`absolute inset-0 flex-col ${slide === 4 ? 'flex' : 'hidden'}`}>
          <div className="flex items-center gap-2.5">
            <StepBadge n={5} />
            <p className="m-0 flex-1 text-[15.5px] font-semibold text-ink">Next steps to improve</p>
          </div>
          <p className="ml-9 mt-2 text-[12.5px] text-mist">A clear plan to make your resume stronger.</p>
          {data.improvement && (
            <div className="mt-2.5 flex flex-1 flex-col justify-center gap-2.5">
              <div className="rounded-[10px] bg-danger-soft px-3.5 py-3">
                <p className="readout m-0 mb-1 text-danger">Before</p>
                <p className="m-0 text-[12.5px] leading-relaxed text-ink">{data.improvement.before}</p>
              </div>
              <ArrowRightIcon className="mx-auto h-4 w-4 rotate-90 text-mist" />
              <div className="rounded-[10px] bg-success-soft px-3.5 py-3">
                <p className="readout m-0 mb-1 text-success">After (stronger)</p>
                <p className="m-0 text-[12.5px] leading-relaxed text-ink">{data.improvement.after}</p>
              </div>
            </div>
          )}
          <div className="my-0.5 flex flex-col gap-1.5 py-2.5">
            {['Rewrite weak bullets with ownership and scale', 'Add the missing keywords', 'Strengthen your headline and summary'].map(
              (t) => (
                <span key={t} className="inline-flex items-center gap-1.5 text-[12.5px] text-slate">
                  <CheckIcon className="h-3.5 w-3.5 flex-none text-success" />
                  {t}
                </span>
              ),
            )}
          </div>
          <div className="rounded-[10px] bg-primary/[0.06] px-3.5 py-2.5 text-[12.5px] font-medium text-primary">
            Follow these steps and watch your resume stand out.
          </div>
        </div>

        {/* Slide 6 — Improved score */}
        <div className={`absolute inset-0 flex-col ${slide === 5 ? 'flex' : 'hidden'}`}>
          <div className="flex items-center gap-2.5">
            <StepBadge n={6} />
            <p className="m-0 flex-1 text-[15.5px] font-semibold text-ink">
              <span className="text-primary">Cheers!</span> Your stronger profile is ready.
            </p>
          </div>
          <p className="ml-9 mt-2 text-[12.5px] text-mist">Your estimated score after applying every fix.</p>
          <ScoreGauge value={improvedValue} />
          <div className="mt-3.5 flex items-center justify-center gap-3.5">
            <div
              className="grid h-11 w-11 flex-none place-items-center rounded-full border-[3px]"
              style={{ borderColor: `rgb(var(--score-${beforeBand.token}-from) / 0.35)` }}
            >
              <span className="text-[15px] font-bold text-slate">{data.overall}</span>
            </div>
            <ArrowRightIcon className="h-4 w-4 flex-none text-mist" />
            <span className="text-[18px] font-extrabold tracking-tight text-success">+{data.gain} points</span>
          </div>
          <div className="flex-1" />
          <div className="mb-4 flex flex-wrap justify-center gap-1.5">
            {['ATS-friendly', 'Stronger achievements', 'Better keywords', 'Clearer positioning'].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-2.5 py-1 text-[11.5px] text-slate">
                <CheckIcon className="h-2.5 w-2.5 flex-none text-success" />
                {t}
              </span>
            ))}
          </div>
          <Link
            href="/signup"
            className="flex items-center justify-center gap-2 rounded-[11px] bg-primary py-3 text-[14px] font-semibold text-on-primary hover:bg-primary-dark"
          >
            See my complete analysis
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-3.5 flex items-center justify-center gap-4">
        <button
          type="button"
          aria-label="Previous"
          onClick={() => go(slide - 1)}
          className="grid h-7 w-7 flex-none place-items-center rounded-full border border-hairline text-slate hover:border-primary hover:text-primary"
        >
          <ChevronLeftIcon className="h-3.5 w-3.5" />
        </button>
        <div className="flex gap-1.5">
          {Array.from({ length: 6 }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to step ${i + 1}`}
              onClick={() => go(i)}
              className={`h-[7px] w-[7px] rounded-full ${i === slide ? 'bg-primary' : 'bg-hairline'}`}
            />
          ))}
        </div>
        <button
          type="button"
          aria-label="Next"
          onClick={() => go(slide + 1)}
          className="grid h-7 w-7 flex-none place-items-center rounded-full border border-hairline text-slate hover:border-primary hover:text-primary"
        >
          <ChevronRightIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
