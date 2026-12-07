/**
 * Generic loading spinner — colored via the existing `--primary` token
 * (indigo in light mode, gold in dark mode; see app/globals.css), so it
 * matches the accent color automatically in both themes with no extra work.
 */
export default function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`animate-spin rounded-full border-2 border-hairline border-t-primary ${className}`}
    />
  );
}
