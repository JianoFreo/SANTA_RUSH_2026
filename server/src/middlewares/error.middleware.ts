import type { NextFunction, Request, Response } from "express";

/**
 * Unmatched /api/* requests get a JSON 404 instead of falling through to the
 * SPA's index.html with a 200 (TechCare gotcha 8: wrong URLs looked like success).
 */
export function apiNotFound(req: Request, res: Response): void {
  res.status(404).json({ message: `No route for ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  const status =
    typeof err === "object" && err !== null && "status" in err && typeof err.status === "number" ? err.status : 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? "Internal server error" : String((err as Error).message) });
}
