import type { User } from "@/types"

/**
 * Returns true when the user has the admin role.
 */
export function isAdmin(user: User | null | undefined): boolean {
  return user?.role === "admin"
}

/**
 * Returns true when an authenticated user still needs to complete onboarding.
 */
export function needsOnboarding(user: User | null | undefined): boolean {
  return Boolean(user && !user.hasProfile)
}

export interface RouteGuardOptions {
  /** Set true on admin-only routes */
  requireAdmin?: boolean
  /** Set true on /onboarding so users without a profile aren't redirected in a loop */
  allowMissingProfile?: boolean
}

/**
 * Computes where a user should be redirected, or null if access is allowed.
 * - Unauthenticated -> /login
 * - Missing profile -> /onboarding
 * - Non-admin on admin route -> /dashboard
 */
export function getAuthRedirectTarget(
  user: User | null | undefined,
  options: RouteGuardOptions = {}
): string | null {
  if (!user) {
    return "/login"
  }

  if (!options.allowMissingProfile && !user.hasProfile) {
    return "/onboarding"
  }

  if (options.requireAdmin && !isAdmin(user)) {
    return "/dashboard"
  }

  return null
}
