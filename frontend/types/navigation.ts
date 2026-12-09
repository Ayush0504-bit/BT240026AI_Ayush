import type { LucideIcon } from "lucide-react"

/**
 * Represents a single navigation link in the FitCoach app shell.
 */
export interface NavItem {
  /** Full label shown in the desktop sidebar and More sheet */
  label: string
  /** Shorter label used inside the mobile bottom tab bar */
  mobileLabel?: string
  /** App Router path */
  href: string
  /** Lucide icon component for the link */
  icon: LucideIcon
}
