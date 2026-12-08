"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { MoreHorizontal, ShieldCheck } from "lucide-react"
import { cn } from "cn"
import { useAuth } from "@/components/auth-provider"
import { isAdmin } from "@/lib/auth"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  isNavItemActive,
  MOBILE_MORE_NAV,
  MOBILE_PRIMARY_NAV,
} from "@/lib/navigation"

/**
 * Fixed mobile bottom tab bar with 4 primary routes and a "More" sheet
 * containing the remaining navigation links (Meals, AI Coach, Profile).
 */
export function MobileBottomNav() {
  const pathname = usePathname()
  const { user } = useAuth()
  const [open, setOpen] = React.useState(false)

  const moreItems = isAdmin(user)
    ? [
        ...MOBILE_MORE_NAV,
        { label: "Admin", href: "/admin", icon: ShieldCheck },
      ]
    : MOBILE_MORE_NAV

  const isMoreRouteActive = moreItems.some((item) =>
    isNavItemActive(pathname, item.href)
  )

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md md:hidden print:hidden"
    >
      <div className="grid h-16 grid-cols-5 items-center px-1">
        {MOBILE_PRIMARY_NAV.map((item) => {
          const Icon = item.icon
          const active = isNavItemActive(pathname, item.href)

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "text-green-600 dark:text-green-400"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-5" aria-hidden="true" />
              <span className="truncate">{item.mobileLabel ?? item.label}</span>
            </Link>
          )
        })}

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            aria-label="Open more navigation links"
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isMoreRouteActive
                ? "text-green-600 dark:text-green-400"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <MoreHorizontal className="size-5" aria-hidden="true" />
            <span>More</span>
          </SheetTrigger>

          <SheetContent side="bottom" className="rounded-t-2xl pb-8">
            <SheetHeader className="text-left">
              <SheetTitle>More Sections</SheetTitle>
              <SheetDescription>
                Jump to your meal history, AI coach chat, or profile settings.
              </SheetDescription>
            </SheetHeader>

            <div className="grid gap-2 px-4 pt-2">
              {moreItems.map((item) => {
                const Icon = item.icon
                const active = isNavItemActive(pathname, item.href)

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "bg-green-600 text-white"
                        : "bg-muted/60 text-foreground hover:bg-muted"
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  )
}
