'use client';

import { useState } from 'react';
import { CoinIcon } from '@/components/icons';

/**
 * Coin indicator shown wherever credits are spent, with a hover tooltip
 * explaining the cost. Used next to every action button that consumes
 * credits (Job Scan, Prep Guide, LinkedIn/Naukri refresh, portfolio regen).
 */
export default function CreditCost({
  credits,
  tooltip,
  className = '',
}: {
  credits: number;
  tooltip?: string;
  className?: string;
}) {
  const [show, setShow] = useState(false);
  const tip =
    tooltip ??
    `Uses ${credits} credit${credits === 1 ? '' : 's'} from your balance. Failed runs are refunded automatically.`;

  return (
    <span
      className={`relative inline-flex items-center gap-1 rounded-full border border-warning/40 bg-warning-soft px-2 py-0.5 text-[11px] font-semibold text-warning ${className}`}
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onClick={() => setShow((v) => !v)}
    >
      <CoinIcon className="h-3 w-3" />
      {credits}
      {show && (
        <span className="absolute bottom-full left-1/2 z-40 mb-1.5 w-52 -translate-x-1/2 rounded-lg border border-hairline bg-surface px-3 py-2 text-[11px] font-normal normal-case leading-snug text-slate shadow-lg">
          {tip}
        </span>
      )}
    </span>
  );
}
