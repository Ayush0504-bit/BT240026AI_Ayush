"use client"

import { usePathname } from "next/navigation"
import { AppLogo } from "@/components/app-logo"
import { AppSidebar } from "@/components/app-sidebar"
import { MobileBottomNav } from "@/components/mobile-bottom-nav"
import { ThemeToggle } from "@/components/theme-toggle"
import { UserMenu } from "@/components/user-menu"
import { isNavItemActive, NAV_ITEMS } from "@/lib/navigation"

/**
 * Authenticated FitCoach application shell:
 * - Desktop: fixed left sidebar + top bar with ThemeToggle and UserMenu
 * - Mobile: top bar with logo + ThemeToggle + UserMenu, and fixed bottom tab bar
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const activeItem = NAV_ITEMS.find((item) =>
    isNavItemActive(pathname, item.href)
  )

  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <AppSidebar />

      <div className="flex min-h-screen flex-col md:pl-64 print:pl-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-card/85 px-4 backdrop-blur-md sm:px-6 print:hidden">
          <div className="flex items-center gap-3">
            <div className="md:hidden">
              <AppLogo />
            </div>
            <p className="hidden text-sm font-medium text-muted-foreground md:block">
              {activeItem ? activeItem.label : "FitCoach"}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 md:py-8 md:pb-10">
          {children}
        </main>
      </div>

      <MobileBottomNav />
    </div>
  )
}
