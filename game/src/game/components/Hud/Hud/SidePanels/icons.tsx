// Small line icons for the collapsed HUD rail (inline SVG, inherit currentColor).
type IconProps = { className?: string };

const base = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** Gift sack. */
export function SackIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M9 4.5c1 .9 5 .9 6 0" />
      <path d="M9.5 5.5 8 8.5h8l-1.5-3" />
      <path d="M8 8.5C4.5 11 4 15.5 5.5 18.5 6.6 20.5 9 21 12 21s5.4-.5 6.5-2.5c1.5-3 1-7.5-2.5-10" />
      <path d="M10 13.5h4M12 11.5v4" />
    </svg>
  );
}

/** Checklist. */
export function TasksIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
      <path d="m7.5 9 1.5 1.5 2.5-3M14 9h3M7.5 15l1.5 1.5 2.5-3M14 15h3" />
    </svg>
  );
}

/** Two people. */
export function PeopleIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19.5c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2" />
      <path d="M15.5 4.9a3.2 3.2 0 0 1 0 6.2M17 14.6c2.1.6 3.6 2.3 4 4.9" />
    </svg>
  );
}

export function ChevronLeftIcon({ className }: IconProps) {
  return (
    <svg {...base} width={18} height={18} className={className}>
      <path d="m14.5 6-6 6 6 6" />
    </svg>
  );
}
