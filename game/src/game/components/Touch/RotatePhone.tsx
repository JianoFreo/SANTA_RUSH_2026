/** Phones must play in landscape: this covers everything until the phone is turned. */
export default function RotatePhone() {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-night-950 px-8 text-center"
      role="alertdialog"
      aria-label="Rotate your phone"
    >
      <svg width="88" height="88" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className="text-accent" aria-hidden>
        <rect x="7.5" y="2.5" width="9" height="15" rx="1.8" />
        <path d="M11 15h2" />
        <path d="M4 15.5a8 8 0 0 0 6.5 6" />
        <path d="m8.8 21.9 1.7-.4-.5-1.7" />
      </svg>
      <h1 className="font-display text-3xl font-bold text-text">Turn your phone sideways</h1>
      <p className="max-w-xs text-sm leading-relaxed text-frost-200">
        Santa Rush plays in landscape. Rotate your phone and the joystick and buttons will appear.
      </p>
    </div>
  );
}
