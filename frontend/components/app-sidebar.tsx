"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ShieldCheck, Sparkles } from "lucide-react"
import { cn } from "cn"
import { AppLogo } from "@/components/app-logo"
import { useAuth } from "@/components/auth-provider"
import { isAdmin } from "@/lib/auth"
import { isNavItemActive, NAV_ITEMS } from "@/lib/navigation"

/**
 * Desktop left navigation sidebar for FitCoach.
 * Highlights the active route and stays hidden on mobile widths.
 */
export function AppSidebar() {
  const pathname = usePathname()
  const { user } = useAuth()
  const showAdmin = isAdmin(user)

  const visibleItems = showAdmin
    ? [...NAV_ITEMS, { label: "Admin", href: "/admin", icon: ShieldCheck }]
    : NAV_ITEMS

  return (
    <aside
      aria-label="Primary navigation"
      className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-border md:bg-card print:hidden"
    >
      <div className="flex h-16 items-center border-b border-border px-6">
        <AppLogo />
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
        {visibleItems.map((item) => {
          const Icon = item.icon
          const active = isNavItemActive(pathname, item.href)

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-green-600 text-white shadow-sm dark:bg-green-600 dark:text-white"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="rounded-2xl bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
          <div className="mb-1 flex items-center gap-1.5 font-semibold">
            <Sparkles className="size-3.5 text-green-600 dark:text-green-400" aria-hidden="true" />
            <span>AI Meal &amp; Plan Coach</span>
          </div>
          <p className="leading-relaxed text-emerald-800/80 dark:text-emerald-200/80">
            Snap a meal photo or check your weekly workout schedule anytime.
          </p>
        </div>
      </div>
    </aside>
  )
}
