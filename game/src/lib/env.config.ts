/**
 * "" in `vite dev` (the Vite proxy forwards /api), otherwise VITE_API_BASE_URL with any
 * trailing "/" or "/api" stripped. Empty means same origin (monolith deployment).
 */
export const API_BASE_URL: string = import.meta.env.DEV
  ? ""
  : String(import.meta.env.VITE_API_BASE_URL ?? "")
      .replace(/\/+$/, "")
      .replace(/\/api$/, "");
