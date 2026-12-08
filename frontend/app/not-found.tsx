import Link from "next/link"
import { ArrowLeft, SearchX } from "lucide-react"
import { AppLogo } from "@/components/app-logo"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

/**
 * Custom 404 page shown whenever a user visits an unknown FitCoach route.
 */
export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex h-16 items-center justify-between border-b border-border px-4 sm:px-6">
        <AppLogo />
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <Card className="w-full max-w-md rounded-2xl text-center shadow-sm">
          <CardHeader className="items-center pb-2 pt-8">
            <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <SearchX className="size-7" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-green-600 dark:text-green-400">
              404 — Page Not Found
            </p>
            <CardTitle className="text-2xl font-bold">
              This route is off your plan
            </CardTitle>
            <CardDescription className="mt-1">
              We could not find the page you requested. Head back to your
              FitCoach dashboard to stay on track.
            </CardDescription>
          </CardHeader>

          <CardContent className="pb-8 pt-4">
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Link>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
