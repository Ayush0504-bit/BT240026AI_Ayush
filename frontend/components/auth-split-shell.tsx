import { CheckCircle2, Sparkles } from "lucide-react"
import { AppLogo } from "@/components/app-logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { Card, CardContent } from "@/components/ui/card"

interface AuthSplitShellProps {
  title: string
  subtitle: string
  children: React.ReactNode
}

const BENEFITS = [
  "Snap meal photos for instant AI calorie and macro estimates",
  "Get personalized weekly meal and workout plans",
  "Track daily water, weight check-ins, and macro consistency",
]

/**
 * Shared split-screen layout for /login and /register:
 * - Left panel (desktop): green illustration card + FitCoach benefits list
 * - Right panel: centered auth form card with ThemeToggle
 */
export function AuthSplitShell({
  title,
  subtitle,
  children,
}: AuthSplitShellProps) {
  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-16 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-md sm:px-8 lg:hidden">
        <AppLogo href="/" />
        <ThemeToggle />
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-8 px-4 py-8 sm:px-6 lg:min-h-screen lg:grid-cols-2 lg:gap-12 lg:py-12">
        {/* Desktop green illustration + benefits panel */}
        <section
          aria-label="FitCoach overview"
          className="relative hidden overflow-hidden rounded-3xl bg-gradient-to-br from-green-600 via-emerald-600 to-emerald-800 p-10 text-white shadow-xl lg:flex lg:min-h-[580px] lg:flex-col lg:justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-sm">
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>FitCoach AI</span>
            </div>
          </div>

          <div className="my-8 space-y-6">
            {/* Simple vector nutrition/fitness illustration */}
            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
              <svg
                viewBox="0 0 320 120"
                className="h-28 w-full"
                role="img"
                aria-label="Macro progress and fitness trend illustration"
              >
                <rect
                  x="10"
                  y="14"
                  width="140"
                  height="92"
                  rx="14"
                  fill="rgba(255,255,255,0.14)"
                />
                <circle
                  cx="56"
                  cy="60"
                  r="26"
                  fill="none"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="8"
                />
                <circle
                  cx="56"
                  cy="60"
                  r="26"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="8"
                  strokeDasharray="120 164"
                  strokeLinecap="round"
                  transform="rotate(-90 56 60)"
                />
                <rect
                  x="96"
                  y="42"
                  width="40"
                  height="8"
                  rx="4"
                  fill="rgba(255,255,255,0.9)"
                />
                <rect
                  x="96"
                  y="58"
                  width="30"
                  height="7"
                  rx="3.5"
                  fill="rgba(255,255,255,0.65)"
                />
                <rect
                  x="96"
                  y="73"
                  width="34"
                  height="7"
                  rx="3.5"
                  fill="rgba(255,255,255,0.45)"
                />
                <rect
                  x="166"
                  y="14"
                  width="144"
                  height="92"
                  rx="14"
                  fill="rgba(255,255,255,0.14)"
                />
                <polyline
                  points="184,84 212,68 238,72 266,46 292,34"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="292" cy="34" r="5" fill="#bbf7d0" />
              </svg>
            </div>

            <div className="space-y-2">
              <h2 className="text-3xl font-bold tracking-tight">
                Smarter nutrition, built around your daily routine.
              </h2>
              <p className="text-sm leading-relaxed text-emerald-50/90">
                Stay consistent without guessing calories or spending hours
                planning meals and workouts.
              </p>
            </div>

            <ul className="space-y-3 pt-1">
              {BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5 text-sm">
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-emerald-200"
                    aria-hidden="true"
                  />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-emerald-100/80">
            Mobile-first fitness &amp; Indian/global meal tracking
          </p>
        </section>

        {/* Form card column */}
        <div className="mx-auto w-full max-w-md space-y-5">
          <div className="hidden items-center justify-between lg:flex">
            <AppLogo href="/" />
            <ThemeToggle />
          </div>

          <Card className="rounded-2xl shadow-sm">
            <CardContent className="space-y-6 p-6 sm:p-8">
              <div className="space-y-1.5">
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {title}
                </h1>
                <p className="text-sm text-muted-foreground">{subtitle}</p>
              </div>

              {children}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
