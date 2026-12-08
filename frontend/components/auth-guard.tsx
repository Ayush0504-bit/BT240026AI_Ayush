"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { Skeleton } from "@/components/ui/skeleton"
import { getAuthRedirectTarget, type RouteGuardOptions } from "@/lib/auth"

interface AuthGuardProps extends RouteGuardOptions {
  children: React.ReactNode
}

/**
 * Protects authenticated routes:
 * - Redirects unauthenticated users to /login
 * - Redirects users without a profile to /onboarding
 * - Redirects non-admins away from admin routes to /dashboard
 */
export function AuthGuard({
  children,
  requireAdmin = false,
  allowMissingProfile = false,
}: AuthGuardProps) {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  const redirectTarget = isLoading
    ? null
    : getAuthRedirectTarget(user, { requireAdmin, allowMissingProfile })

  React.useEffect(() => {
    if (!isLoading && redirectTarget && pathname !== redirectTarget) {
      router.replace(redirectTarget)
    }
  }, [isLoading, redirectTarget, pathname, router])

  if (isLoading || redirectTarget) {
    return (
      <div
        className="space-y-4 py-6"
        aria-busy="true"
        aria-label="Checking session"
      >
        <Skeleton className="h-8 w-48 rounded-lg" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      </div>
    )
  }

  return <>{children}</>
}
