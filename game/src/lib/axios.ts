import axios from "axios";
import { API_BASE_URL } from "./env.config";

/** The one HTTP client. Use this, never raw fetch/axios (the SSE client is the exception). */
export const api = axios.create({ baseURL: API_BASE_URL, timeout: 10_000 });

export function apiErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { message?: string } | undefined)?.message;
    if (message) return message;
    if (!error.response) return "Cannot reach the village server. Is it running on port 5000?";
  }
  return fallback;
}
