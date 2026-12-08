"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { CheckCircle2, Circle, Compass, X } from "lucide-react"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { api } from "@/lib/api"

const DISMISS_KEY = "fitcoach_checklist_dismissed"
const DISMISS_EVENT = "fitcoach-checklist-change"

function subscribeDismissed(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  window.addEventListener("storage", cb)
  window.addEventListener(DISMISS_EVENT, cb)
  return () => {
    window.removeEventListener("storage", cb)
    window.removeEventListener(DISMISS_EVENT, cb)
  }
}

function getDismissedClient(): boolean {
  if (typeof window === "undefined") return false
  return window.localStorage.getItem(DISMISS_KEY) === "true"
}

export interface GettingStartedChecklistProps {
  mealsTodayCount: number
}

/**
 * First-run guided checklist on /dashboard helping new users complete:
 * 1) Log first meal
 * 2) Generate weekly plan
 * 3) Add a weight check-in
 */
export function GettingStartedChecklist({
  mealsTodayCount,
}: GettingStartedChecklistProps) {
  const dismissed = React.useSyncExternalStore(
    subscribeDismissed,
    getDismissedClient,
    () => false
  )

  const planQuery = useQuery({
    queryKey: ["plan", "current"],
    queryFn: () => api.plans.getCurrentPlan(),
    enabled: !dismissed,
  })

  const progressQuery = useQuery({
    queryKey: ["progress", "90d"],
    queryFn: () => api.progress.getProgress("90d"),
    enabled: !dismissed,
  })

  if (dismissed) {
    return null
  }

  const hasMeal = mealsTodayCount > 0
  const hasPlan = Boolean(planQuery.data)
  const hasWeight = (progressQuery.data?.weightEntries.length ?? 0) > 0

  const items = [
    {
      id: "meal",
      label: "Log your first meal",
      done: hasMeal,
      href: "/log-meal",
    },
    {
      id: "plan",
      label: "Generate your weekly plan",
      done: hasPlan,
      href: "/plan",
    },
    {
      id: "weight",
      label: "Add a weight check-in",
      done: hasWeight,
      href: "/progress",
    },
  ]

  const completedCount = items.filter((i) => i.done).length

  function handleDismiss() {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DISMISS_KEY, "true")
      window.dispatchEvent(new Event(DISMISS_EVENT))
    }
  }

  return (
    <Card className="rounded-2xl border-green-600/25 bg-emerald-50/40 shadow-sm dark:bg-emerald-950/20">
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Compass
                className="size-4 text-green-600 dark:text-green-400"
                aria-hidden="true"
              />
              <span>Getting Started</span>
            </CardTitle>
            <Badge
              variant="secondary"
              className="rounded-full bg-emerald-500/15 text-green-700 dark:text-green-300"
            >
              {completedCount} / 3 complete
            </Badge>
          </div>
          <CardDescription>
            {completedCount === 3
              ? "All set! You have explored the core FitCoach workflows."
              : "Complete these three quick steps to get the most out of FitCoach."}
          </CardDescription>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Dismiss getting started checklist"
          onClick={handleDismiss}
          className="rounded-lg text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </CardHeader>

      <CardContent className="grid gap-2.5 sm:grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className={cn(
              "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              item.done
                ? "border-green-600/30 bg-card text-muted-foreground"
                : "border-border bg-card text-foreground hover:border-green-600/40 hover:bg-muted/50"
            )}
          >
            {item.done ? (
              <CheckCircle2
                className="size-4 shrink-0 text-green-600 dark:text-green-400"
                aria-hidden="true"
              />
            ) : (
              <Circle
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            <span className={cn(item.done && "line-through")}>
              {item.label}
            </span>
          </Link>
        ))}
      </CardContent>
    </Card>
  )
}
