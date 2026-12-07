import type { Config } from 'tailwindcss';

// Tokens resolve to CSS variables defined in globals.css (space-separated RGB
// channels), so both /<alpha-value> opacity utilities and the light/dark
// swap work without touching component classes.
const rgb = (v: string) => `rgb(var(${v}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: rgb('--bg'),
        surface: rgb('--surface'),
        'surface-2': rgb('--surface-2'),
        hairline: rgb('--hairline'),
        ink: rgb('--ink'),
        sage: rgb('--sage'),
        mist: rgb('--mist'),
        // Legacy aliases kept so older components stay themed:
        amber: rgb('--primary'),
        terra: rgb('--danger'),
        navy: rgb('--ink'),
        slate: rgb('--sage'),
        primary: rgb('--primary'),
        'primary-dark': rgb('--primary-dark'),
        // Foreground for SOLID --primary fills. See globals.css: --primary is
        // indigo in light mode but gold in dark, so a literal `text-white`
        // fails contrast in dark mode on every primary CTA.
        'on-primary': rgb('--on-primary'),
        indigo: rgb('--indigo'),
        success: rgb('--success'),
        'success-soft': rgb('--success-soft'),
        warning: rgb('--warning'),
        'warning-soft': rgb('--warning-soft'),
        danger: rgb('--danger'),
        'danger-soft': rgb('--danger-soft'),
        // Reuses the score ring's theme-stable blue (globals.css
        // --score-blue-text) rather than --primary, which is intentionally
        // indigo(light)/gold(dark) — gold would collide with `warning` in
        // dark mode for the ATS Breakdown checklist's 4-color system.
        info: rgb('--score-blue-text'),
        // Executive Summary breakdown cards ONLY (AtsBreakdownCard.tsx,
        // AiBreakdownFinding.tsx) — see globals.css for why these are a
        // separate token set from success/warning/danger/info above.
        'breakdown-green': rgb('--breakdown-green'),
        'breakdown-green-soft': rgb('--breakdown-green-soft'),
        'breakdown-red': rgb('--breakdown-red'),
        'breakdown-red-soft': rgb('--breakdown-red-soft'),
        'breakdown-blue': rgb('--breakdown-blue'),
        'breakdown-blue-soft': rgb('--breakdown-blue-soft'),
        'breakdown-amber': rgb('--breakdown-amber'),
        'breakdown-amber-soft': rgb('--breakdown-amber-soft'),
        'breakdown-neutral': rgb('--breakdown-neutral'),
        'breakdown-neutral-soft': rgb('--breakdown-neutral-soft'),
        // Score-band gradient stops (globals.css --score-*-from/-to/-text —
        // the approved "Resume Analysis Score Color System" pairs already
        // painted by ScoreRing's SVG defs). Registered as colors so
        // DualToneBar.tsx can compose bg-gradient-to-r from-score-*-from
        // to-score-*-to utilities: every -from stop is the darker shade, so
        // left-to-right is the approved inverted dual-tone direction.
        'score-red-from': rgb('--score-red-from'),
        'score-red-to': rgb('--score-red-to'),
        'score-red-text': rgb('--score-red-text'),
        'score-amber-from': rgb('--score-amber-from'),
        'score-amber-to': rgb('--score-amber-to'),
        'score-amber-text': rgb('--score-amber-text'),
        'score-blue-from': rgb('--score-blue-from'),
        'score-blue-to': rgb('--score-blue-to'),
        'score-blue-text': rgb('--score-blue-text'),
        'score-green-from': rgb('--score-green-from'),
        'score-green-to': rgb('--score-green-to'),
        'score-green-text': rgb('--score-green-text'),
      },
      boxShadow: {
        // Matches .panel in globals.css — elevation declared once, as a tight
        // contact shadow under the hairline border rather than a diffuse halo.
        card: '0 1px 2px rgb(var(--ink) / 0.05)',
        // For genuinely floating layers (dropdowns, popovers, modals) that
        // have no page context behind them and DO need to read as detached.
        float: '0 4px 12px rgb(var(--ink) / 0.08), 0 12px 32px rgb(var(--ink) / 0.10)',
      },
      // Motion scale, mirroring the --ease-*/--dur-* tokens in globals.css.
      // Registered as real theme keys rather than used as arbitrary values:
      // `duration-[--dur-fast]` is ambiguous to Tailwind (it matches both
      // transition-duration and animation-duration) and warns on every build.
      transitionTimingFunction: {
        'out-strong': 'cubic-bezier(0.23, 1, 0.32, 1)',
        'in-out-strong': 'cubic-bezier(0.77, 0, 0.175, 1)',
      },
      transitionDuration: {
        press: '120ms',
        fast: '160ms',
        base: '220ms',
        slow: '300ms',
      },
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
    },
  },
  // tailwindcss-animate only adds animate-in/out keyframe utilities used by
  // the Radix-based dropdown menu (components/ui/dropdown-menu.tsx) — no
  // colors/tokens, so it doesn't introduce a second styling system.
  plugins: [require('tailwindcss-animate')],
};
export default config;
