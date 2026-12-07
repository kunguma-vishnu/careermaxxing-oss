'use client';

import { useEffect, useState } from 'react';
import { SunIcon, MoonIcon } from '@/components/icons';

/** Light/dark toggle. Persists to localStorage; the no-flash script in the
 *  root layout applies the stored choice before first paint. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  }

  return (
    <button
      onClick={toggle}
      title={dark ? 'Switch to light' : 'Switch to dark'}
      aria-label="Toggle theme"
      className={`grid h-8 w-8 place-items-center rounded-lg text-sage hover:bg-primary/10 hover:text-primary ${className}`}
    >
      {/* Show the DESTINATION, not the current state: in dark mode show a sun
          ("tap to go light"); in light mode show a moon ("tap to go dark").
          Matches the title text above. */}
      {dark ? (
        <SunIcon className="h-4 w-4 text-primary" />
      ) : (
        <MoonIcon className="h-4 w-4 text-ink" />
      )}
    </button>
  );
}
