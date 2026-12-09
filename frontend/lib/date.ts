/**
 * Formats a Date object as a local YYYY-MM-DD key.
 */
export function formatDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/**
 * Parses a YYYY-MM-DD key into a local Date at noon (avoids DST boundary issues).
 */
export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number)
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0)
}

/**
 * Returns today's local YYYY-MM-DD key.
 */
export function getTodayDateKey(): string {
  return formatDateKey(new Date())
}

/**
 * Shifts a YYYY-MM-DD key forward or backward by deltaDays.
 */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = parseDateKey(dateKey)
  d.setDate(d.getDate() + deltaDays)
  return formatDateKey(d)
}

/**
 * Formats a YYYY-MM-DD key into a readable label (e.g. "Sun, Dec 6, 2026").
 */
export function formatDisplayDate(dateKey: string): string {
  const date = parseDateKey(dateKey)
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}
