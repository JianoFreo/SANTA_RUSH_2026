import { useEffect, useState } from "react";

/**
 * Phones (touch-first, small screen) get touch controls and must play in landscape.
 * Tablets and touch laptops keep the desktop layout.
 */
function read() {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const shortSide = Math.min(window.innerWidth, window.innerHeight);
  const isPhone = coarse && shortSide <= 600;
  return { isPhone, portrait: window.innerHeight > window.innerWidth };
}

export function useDevice() {
  const [state, setState] = useState(read);
  useEffect(() => {
    const update = () => setState(read());
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);
  return state;
}
