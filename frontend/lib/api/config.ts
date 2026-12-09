/**
 * Runtime API configuration controlled by Next.js public environment variables.
 * By default (when NEXT_PUBLIC_USE_MOCK is unset or "true"), FitCoach uses
 * the in-browser localStorage mock API in /lib/api/mock.ts.
 * Set NEXT_PUBLIC_USE_MOCK=false to route calls through Next.js same-origin /api rewrites.
 */
export const USE_MOCK_API = process.env.NEXT_PUBLIC_USE_MOCK !== "false"

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "/api"
).replace(/\/+$/, "")
