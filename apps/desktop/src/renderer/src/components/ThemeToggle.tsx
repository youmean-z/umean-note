import {
  resolveTheme,
  themePrefLabel,
  themeToggleTitle,
  type ThemePref,
} from '../lib/theme';

function ThemeIcon({ pref }: { pref: ThemePref }) {
  if (pref === 'dark') {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path
          d="M12.4 10.3A5.1 5.1 0 0 1 6 3.5 4.4 4.4 0 1 0 12.4 10.3z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (pref === 'system') {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <rect
          x="2.2"
          y="3"
          width="11.6"
          height="8"
          rx="1.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <path d="M5 13.2h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <circle cx="8" cy="8" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8 2v1.4M8 12.6V14M2 8h1.4M12.6 8H14M3.6 3.6l1 1M11.4 11.4l1 1M3.6 12.4l1-1M11.4 4.6l1-1"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ThemeToggle({
  pref,
  onCycle,
  tabIndex,
}: {
  pref: ThemePref;
  onCycle: () => void;
  tabIndex?: number;
}) {
  const resolved = resolveTheme(pref);
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={`切换主题，当前${themePrefLabel(pref)}${pref === 'system' ? `（${themePrefLabel(resolved)}）` : ''}`}
      title={themeToggleTitle(pref)}
      tabIndex={tabIndex}
      onClick={onCycle}
    >
      <ThemeIcon pref={pref} />
    </button>
  );
}
