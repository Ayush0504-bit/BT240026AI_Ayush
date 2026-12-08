import { AppShell } from "@/components/app-shell"
import { AuthGuard } from "@/components/auth-guard"

/**
 * Shared layout for all authenticated FitCoach pages inside the (app) route group.
 * Enforces login and onboarding completion before rendering protected screens.
 */
export default function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AuthGuard>
      <AppShell>{children}</AppShell>
    </AuthGuard>
  )
}
