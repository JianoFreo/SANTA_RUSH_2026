// Enter / leave full screen. Sits beside the map in the village and city HUDs.
// Hidden where the browser can't do it (iPhone Safari: add the game to the home screen instead).
import { useFullscreen } from "../../../hooks/useFullscreen";

export default function FullscreenButton({ isPhone = false }: { isPhone?: boolean }) {
  const { active, supported, toggle } = useFullscreen();
  if (!supported) return null;
  const label = active ? "Exit full screen" : "Full screen";
  return (
    <button
      type="button"
      onClick={toggle}
      className={`panel pointer-events-auto flex shrink-0 items-center justify-center text-text-muted hover:text-text ${isPhone ? "h-11 w-11" : "h-9 w-9"}`}
      aria-label={label}
      aria-pressed={active}
      title={isPhone ? label : `${label} (F)`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {active ? (
          <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
        ) : (
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        )}
      </svg>
    </button>
  );
}
