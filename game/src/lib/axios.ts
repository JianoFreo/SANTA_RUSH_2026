import axios from "axios";
import { API_BASE_URL } from "./env.config";
import { session } from "./session";

/**
 * The one HTTP client. Use this, never raw fetch/axios (the realtime socket is the exception).
 * The timeout is generous: a free-tier server waking from sleep can take most of a minute
 * to answer its first request (see lib/wake.ts for the retries on top of this).
 */
export const api = axios.create({ baseURL: API_BASE_URL, timeout: 45_000 });

api.interceptors.request.use((config) => {
  const token = session.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function apiErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { message?: string } | undefined)?.message;
    if (message) return message;
    if (!error.response || [502, 503, 504].includes(error.response.status)) {
      return "The village server isn't answering yet. It may still be waking up: try again in a moment.";
    }
  }
  return fallback;
}

export function apiStatus(error: unknown): number | null {
  return axios.isAxiosError(error) ? (error.response?.status ?? null) : null;
}
