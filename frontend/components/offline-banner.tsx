"use client"

import * as React from "react"
import { RefreshCw, WifiOff } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

function subscribeOnlineStatus(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  window.addEventListener("online", callback)
  window.addEventListener("offline", callback)
  return () => {
    window.removeEventListener("online", callback)
    window.removeEventListener("offline", callback)
  }
}

function getOnlineSnapshot(): boolean {
  if (typeof navigator === "undefined") return true
  return navigator.onLine
}

function getServerOnlineSnapshot(): boolean {
  return true
}

/**
 * Global network status banner rendered when the browser reports offline.
 */
export function OfflineBanner() {
  const isOnline = React.useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  )

  if (isOnline) {
    return null
  }

  function handleRecheck() {
    if (navigator.onLine) {
      toast.success("Back online!")
    } else {
      toast.error("Still offline. Check your internet connection.")
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-3 border-b border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-medium text-amber-950 backdrop-blur-md dark:text-amber-100"
    >
      <div className="flex items-center gap-2">
        <WifiOff className="size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        <span>
          You appear to be offline. Mock data works locally, while live sync
          requires a connection.
        </span>
      </div>
      <Button
        type="button"
        variant="outline"
        size="xs"
        onClick={handleRecheck}
        className="rounded-lg border-amber-500/40 bg-background/80"
      >
        <RefreshCw className="size-3" aria-hidden="true" />
        <span>Check again</span>
      </Button>
    </div>
  )
}
