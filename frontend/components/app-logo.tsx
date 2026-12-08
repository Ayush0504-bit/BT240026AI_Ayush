import Link from "next/link"
import { Dumbbell } from "lucide-react"
import { cn } from "cn"

interface AppLogoProps {
  href?: string
  className?: string
}

/**
 * Brand mark for FitCoach used in the desktop sidebar, mobile header, and landing page.
 */
export function AppLogo({ href = "/dashboard", className }: AppLogoProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <span className="flex size-9 items-center justify-center rounded-xl bg-green-600 text-white shadow-sm">
        <Dumbbell className="size-5" aria-hidden="true" />
      </span>
      <span className="text-lg font-bold tracking-tight text-foreground">
        Fit<span className="text-green-600 dark:text-green-400">Coach</span>
      </span>
    </Link>
  )
}
