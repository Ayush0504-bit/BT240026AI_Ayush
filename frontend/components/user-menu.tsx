"use client"

import { useRouter } from "next/navigation"
import { ChevronDown, LogOut, User } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

function getInitials(name?: string): string {
  if (!name) return "FC"
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

/**
 * Top-right user avatar dropdown with Profile navigation and Logout action.
 */
export function UserMenu() {
  const router = useRouter()
  const { user, logout } = useAuth()

  function handleProfileClick() {
    router.push("/profile")
  }

  async function handleLogout() {
    try {
      await logout()
      toast.success("Logged out of FitCoach")
      router.push("/login")
    } catch {
      toast.error("Failed to sign out. Please try again.")
    }
  }

  const displayName = user?.name ?? "FitCoach Member"
  const displayEmail = user?.email ?? "Demo Session"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Open user account menu"
        className="flex items-center gap-2 rounded-full p-1 pr-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Avatar size="default">
          <AvatarFallback className="bg-green-600/15 font-semibold text-green-700 dark:bg-green-500/20 dark:text-green-300">
            {getInitials(user?.name)}
          </AvatarFallback>
        </Avatar>
        <span className="hidden text-sm font-medium text-foreground sm:inline">
          {user?.name?.split(" ")[0] ?? "Athlete"}
        </span>
        <ChevronDown
          className="hidden size-4 text-muted-foreground sm:inline"
          aria-hidden="true"
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-1.5">
            <div className="flex flex-col">
              <span className="truncate text-sm font-semibold text-foreground">
                {displayName}
              </span>
              <span className="truncate text-xs font-normal text-muted-foreground">
                {displayEmail}
              </span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={handleProfileClick}
            className="cursor-pointer rounded-lg py-2"
          >
            <User className="size-4" aria-hidden="true" />
            <span>Profile</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => void handleLogout()}
            className="cursor-pointer rounded-lg py-2"
          >
            <LogOut className="size-4" aria-hidden="true" />
            <span>Logout</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
