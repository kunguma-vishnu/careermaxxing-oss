'use client';

import { useEffect, useRef, useState } from 'react';

export interface LoadingStage {
  message: string;
  minMs: number;
}

interface AILoadingStagesProps {
  stages: LoadingStage[];
  className?: string;
}

/**
 * Rotates through stage messages on a timer while a long-running AI call is
 * in flight. Holds on the final stage indefinitely — the parent unmounts
 * this component (by flipping its own busy flag) once the real result
 * arrives, so a fast response never waits on the remaining fake stages.
 */
export default function AILoadingStages({ stages, className }: AILoadingStagesProps) {
  const [index, setIndex] = useState(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setIndex(0);
    let cancelled = false;
    let i = 0;

    function schedule() {
      if (cancelled || i >= stages.length - 1) return;
      timeoutRef.current = setTimeout(() => {
        if (cancelled) return;
        i += 1;
        setIndex(i);
        schedule();
      }, stages[i].minMs);
    }

    schedule();
    return () => {
      cancelled = true;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stages]);

  const current = stages[index];
  if (!current) return null;

  return (
    <p className={className} role="status" aria-live="polite">
      {current.message}
    </p>
  );
}
