"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { AppLogo } from "@/components/app-logo"
import { useAuth } from "@/components/auth-provider"
import { ThemeToggle } from "@/components/theme-toggle"

/**
 * Sticky landing page navigation bar.
 * Shows "Login" + "Get started" for guests, or "Go to dashboard" when signed in.
 */
export function LandingNavbar() {
  const { user, isLoading } = useAuth()

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <AppLogo href="/" />

        <nav
          aria-label="Landing page sections"
          className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex"
        >
          <a
            href="#features"
            className="transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            How it works
          </a>
          <a
            href="#faq"
            className="transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />

          {!isLoading && user ? (
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-green-600 px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4 sm:text-sm"
            >
              <span>Go to dashboard</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-9 items-center justify-center rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4 sm:text-sm"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-green-600 px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4 sm:text-sm"
              >
                <span>Get started</span>
                <ArrowRight className="hidden size-4 sm:inline" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
