import { API_BASE_URL } from "@/lib/api/config"

const TOKEN_STORAGE_KEY = "fitcoach_auth_token"
const PUBLIC_BROWSER_PATHS = new Set(["/", "/login", "/register"])
const NO_REFRESH_PATHS = new Set(["/auth/refresh", "/auth/login", "/auth/register"])

/**
 * Standardized API error thrown by both the real FastAPI client and the mock layer.
 */
export class ApiError extends Error {
  status: number
  details?: unknown

  constructor(message: string, status = 500, details?: unknown) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.details = details
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") {
    return null
  }
  return window.localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") {
    return
  }
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") {
    return
  }
  window.localStorage.removeItem(TOKEN_STORAGE_KEY)
}

export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata"
  } catch {
    return "Asia/Kolkata"
  }
}

/**
 * Extract human-readable error message from FastAPI {"detail": ...} or {"message": ...} payloads.
 */
export function extractApiErrorMessage(
  errorBody: unknown,
  fallback: string
): string {
  if (!errorBody || typeof errorBody !== "object") {
    return fallback
  }

  const record = errorBody as { detail?: unknown; message?: unknown }
  if (typeof record.detail === "string" && record.detail.trim()) {
    return record.detail
  }

  if (Array.isArray(record.detail) && record.detail.length > 0) {
    const formatted = record.detail
      .map((entry) => {
        if (typeof entry === "string") return entry
        if (entry && typeof entry === "object") {
          const item = entry as { loc?: unknown[]; msg?: unknown }
          const msg = typeof item.msg === "string" ? item.msg : ""
          const field =
            Array.isArray(item.loc) && item.loc.length > 0
              ? String(item.loc[item.loc.length - 1])
              : ""
          if (field && field !== "body" && msg) {
            return `${field}: ${msg}`
          }
          if (msg) return msg
        }
        return ""
      })
      .filter(Boolean)

    if (formatted.length > 0) {
      return formatted.join("; ")
    }
  }

  if (typeof record.message === "string" && record.message.trim()) {
    return record.message
  }

  return fallback
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  const fallback = `Request failed with status ${response.status}`
  let message = fallback
  let details: unknown

  try {
    details = await response.json()
    message = extractApiErrorMessage(details, fallback)
  } catch {
    // Response body was not JSON; keep default status message
  }

  return new ApiError(message, response.status, details)
}

let refreshInFlight: Promise<boolean> | null = null

async function tryRefreshSession(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight
  }

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "X-Timezone": getBrowserTimezone(),
        },
      })
      if (!response.ok) {
        return false
      }
      try {
        const data = (await response.json()) as { token?: string }
        if (data?.token) {
          setStoredToken(data.token)
        }
      } catch {
        // Refresh succeeded via cookies even if body was empty
      }
      return true
    } catch {
      return false
    } finally {
      refreshInFlight = null
    }
  })()

  return refreshInFlight
}

function redirectToLoginOnExpiredSession(): void {
  clearStoredToken()
  if (
    typeof window !== "undefined" &&
    process.env.NODE_ENV !== "test" &&
    !PUBLIC_BROWSER_PATHS.has(window.location.pathname)
  ) {
    window.location.replace(new URL("/login", window.location.origin).toString())
  }
}

function buildRequestHeaders(
  options: RequestInit,
  includeJsonContentType = true
): Headers {
  const token = getStoredToken()
  const headers = new Headers(options.headers)

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`)
  }

  if (!headers.has("X-Timezone")) {
    headers.set("X-Timezone", getBrowserTimezone())
  }

  // Only set JSON content-type when body is not FormData
  if (
    includeJsonContentType &&
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json")
  }

  return headers
}

async function rawApiFetch(
  path: string,
  options: RequestInit = {},
  attemptRefreshOn401 = true
): Promise<Response> {
  const headers = buildRequestHeaders(options)
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers,
  })

  if (response.status === 401 && attemptRefreshOn401 && !NO_REFRESH_PATHS.has(path)) {
    const refreshed = await tryRefreshSession()
    if (refreshed) {
      const retryHeaders = buildRequestHeaders({
        ...options,
        headers: new Headers(options.headers),
      })
      const retryResponse = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        credentials: "include",
        headers: retryHeaders,
      })
      if (retryResponse.status !== 401) {
        if (!retryResponse.ok) {
          throw await parseErrorResponse(retryResponse)
        }
        return retryResponse
      }
      redirectToLoginOnExpiredSession()
      throw await parseErrorResponse(retryResponse)
    }

    redirectToLoginOnExpiredSession()
    throw await parseErrorResponse(response)
  }

  if (!response.ok) {
    throw await parseErrorResponse(response)
  }

  return response
}

/**
 * Shared fetch wrapper for calling the FastAPI backend when NEXT_PUBLIC_USE_MOCK=false.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await rawApiFetch(path, options, true)

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

/**
 * Download binary/attachment responses (e.g. GET /account/export) with cookies and 401 refresh.
 */
export async function apiDownload(
  path: string,
  options: RequestInit = {}
): Promise<{ blob: Blob; filename: string | null }> {
  const response = await rawApiFetch(path, options, true)
  const blob = await response.blob()
  const disposition = response.headers.get("Content-Disposition") ?? ""
  const match = /filename="?([^";]+)"?/i.exec(disposition)
  return {
    blob,
    filename: match?.[1] ?? null,
  }
}
