import type { Metadata } from "next"
import { AppLogo } from "@/components/app-logo"
import { AuthGuard } from "@/components/auth-guard"
import { OnboardingWizard } from "@/components/onboarding-wizard"
import { ThemeToggle } from "@/components/theme-toggle"

export const metadata: Metadata = {
  title: "Onboarding",
}

export default function OnboardingPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-16 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-md sm:px-8">
        <AppLogo href="/" />
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <AuthGuard allowMissingProfile>
          <OnboardingWizard />
        </AuthGuard>
      </main>
    </div>
  )
}
