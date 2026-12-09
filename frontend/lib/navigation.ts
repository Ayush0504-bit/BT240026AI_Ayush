import {
  Bot,
  CalendarDays,
  Camera,
  LayoutDashboard,
  TrendingUp,
  User,
  UtensilsCrossed,
} from "lucide-react"
import type { NavItem } from "@/types/navigation"

/**
 * Full navigation list displayed in the desktop left sidebar.
 */
export const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Log Meal",
    href: "/log-meal",
    icon: Camera,
  },
  {
    label: "Meals",
    href: "/meals",
    icon: UtensilsCrossed,
  },
  {
    label: "Weekly Plan",
    mobileLabel: "Plan",
    href: "/plan",
    icon: CalendarDays,
  },
  {
    label: "Progress",
    href: "/progress",
    icon: TrendingUp,
  },
  {
    label: "AI Coach",
    href: "/coach",
    icon: Bot,
  },
  {
    label: "Profile",
    href: "/profile",
    icon: User,
  },
]

const MOBILE_PRIMARY_HREFS = new Set([
  "/dashboard",
  "/log-meal",
  "/plan",
  "/progress",
])

/**
 * Four primary tabs shown directly in the mobile bottom navigation bar.
 */
export const MOBILE_PRIMARY_NAV: NavItem[] = NAV_ITEMS.filter((item) =>
  MOBILE_PRIMARY_HREFS.has(item.href)
)

/**
 * Remaining routes displayed inside the mobile "More" sheet.
 */
export const MOBILE_MORE_NAV: NavItem[] = NAV_ITEMS.filter(
  (item) => !MOBILE_PRIMARY_HREFS.has(item.href)
)

/**
 * Helper to check whether a nav item matches the active pathname.
 */
export function isNavItemActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}
