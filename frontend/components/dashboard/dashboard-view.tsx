"use client"

import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  Calendar,
  Flame,
  Plus,
  RefreshCw,
  Utensils,
} from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { CalorieRing } from "@/components/dashboard/calorie-ring"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { GettingStartedChecklist } from "@/components/dashboard/getting-started-checklist"
import { MacroBar } from "@/components/dashboard/macro-bar"
import { QuickTipCard } from "@/components/dashboard/quick-tip-card"
import { TodaysMeals } from "@/components/dashboard/todays-meals"
import { WaterTracker } from "@/components/dashboard/water-tracker"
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
import type { DashboardToday } from "@/types"

function getGreetingPrefix(): string {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function formatReadableDate(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  })
}

/**
 * Main FitCoach dashboard screen powered by TanStack Query.
 * Displays greeting, calorie ring, macro progress bars, optimistic water tracker,
 * daily meals grouped by type, quick rotating tip, and floating + Log meal CTA.
 */
export function DashboardView() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["dashboard", "today"],
    queryFn: () => api.dashboard.getDashboardToday(),
  })

  const deleteWaterMutation = useMutation({
    mutationFn: ({ id, amountMl }: { id: string; amountMl: number }) =>
      api.dashboard.deleteWater(id, amountMl),
    onMutate: async ({ amountMl }) => {
      await queryClient.cancelQueries({ queryKey: ["dashboard", "today"] })
      const previous = queryClient.getQueryData<DashboardToday>([
        "dashboard",
        "today",
      ])

      if (previous) {
        queryClient.setQueryData<DashboardToday>(["dashboard", "today"], {
          ...previous,
          waterMl: Math.max(0, previous.waterMl - amountMl),
        })
      }

      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["dashboard", "today"], context.previous)
      }
      toast.error("Could not undo water entry. Please try again.")
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<DashboardToday>(["dashboard", "today"], (curr) =>
        curr ? { ...curr, waterMl: updated.waterMl } : curr
      )
      toast.info("Water addition undone")
    },
  })

  const waterMutation = useMutation({
    mutationFn: (ml: number) => api.dashboard.addWater(ml),
    onMutate: async (ml: number) => {
      await queryClient.cancelQueries({ queryKey: ["dashboard", "today"] })
      const previous = queryClient.getQueryData<DashboardToday>([
        "dashboard",
        "today",
      ])

      if (previous) {
        queryClient.setQueryData<DashboardToday>(["dashboard", "today"], {
          ...previous,
          waterMl: Math.max(0, Math.min(8000, previous.waterMl + ml)),
        })
      }

      return { previous }
    },
    onError: (_err, _ml, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["dashboard", "today"], context.previous)
      }
      toast.error("Could not update water intake. Please try again.")
    },
    onSuccess: (updated, ml) => {
      queryClient.setQueryData<DashboardToday>(["dashboard", "today"], (curr) =>
        curr ? { ...curr, waterMl: updated.waterMl } : curr
      )

      if (ml > 0) {
        toast.success(`Added +${ml} ml water`, {
          action: {
            label: "Undo",
            onClick: () => {
              deleteWaterMutation.mutate({
                id: updated.id ?? "last",
                amountMl: ml,
              })
            },
          },
        })
      } else {
        toast.info("Water addition undone")
      }
    },
  })

  if (isLoading) {
    return <DashboardSkeleton />
  }

  if (isError || !data) {
    const message =
      error instanceof Error
        ? error.message
        : "Something went wrong loading your dashboard."

    return (
      <Card className="mx-auto max-w-lg rounded-2xl border-destructive/30 shadow-sm">
        <CardHeader className="items-center text-center pt-8">
          <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
            <AlertCircle className="size-6" aria-hidden="true" />
          </div>
          <CardTitle>Unable to load today&apos;s summary</CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center pb-8">
          <Button
            type="button"
            onClick={() => void refetch()}
            className="rounded-xl bg-green-600 text-white hover:bg-green-700"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const firstName = user?.name?.trim().split(/\s+/)[0] || "Athlete"
  const greeting = getGreetingPrefix()
  const todayLabel = formatReadableDate()

  return (
    <div className="space-y-6 pb-16 md:pb-6">
      {/* 1. Greeting header + date + streak badge */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Calendar className="size-4" aria-hidden="true" />
            <span>{todayLabel}</span>
          </p>
        </div>

        <Badge
          variant="secondary"
          className="w-fit gap-1.5 rounded-full bg-emerald-500/15 px-3.5 py-1.5 text-sm font-semibold text-green-700 dark:text-green-300"
        >
          <Flame className="size-4 text-amber-500" aria-hidden="true" />
          <span>{data.streakDays}-day streak</span>
        </Badge>
      </div>

      {/* First-run guided checklist */}
      <GettingStartedChecklist mealsTodayCount={data.mealsToday.length} />

      {/* Main responsive grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* 2. Large CalorieRing */}
        <CalorieRing
          consumedKcal={data.consumedKcal}
          targetKcal={data.targetKcal}
        />

        {/* 3 & 4 & 7. Macros + Water + Quick Tip */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="rounded-2xl shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Utensils
                  className="size-4 text-green-600 dark:text-green-400"
                  aria-hidden="true"
                />
                <span>Macronutrients</span>
              </CardTitle>
              <CardDescription>
                Daily protein, carbs, and fat targets based on your profile.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <MacroBar
                label="Protein"
                consumed={data.protein.consumed}
                target={data.protein.target}
                accentClass="bg-green-600 dark:bg-green-500"
              />
              <MacroBar
                label="Carbs"
                consumed={data.carbs.consumed}
                target={data.carbs.target}
                accentClass="bg-emerald-500 dark:bg-emerald-400"
              />
              <MacroBar
                label="Fat"
                consumed={data.fat.consumed}
                target={data.fat.target}
                accentClass="bg-slate-600 dark:bg-slate-400"
              />
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <WaterTracker
              waterMl={data.waterMl}
              waterTargetMl={data.waterTargetMl}
              onAddWater={(ml) => waterMutation.mutate(ml)}
              isPending={waterMutation.isPending}
            />

            <QuickTipCard />
          </div>
        </div>
      </div>

      {/* 5. Today's meals grouped by Breakfast / Lunch / Snack / Dinner */}
      <TodaysMeals meals={data.mealsToday} />

      {/* 6. Floating "+ Log meal" CTA */}
      <Link
        href="/log-meal"
        aria-label="Log meal"
        className="fixed right-4 bottom-20 z-30 inline-flex h-12 items-center gap-2 rounded-full bg-green-600 px-5 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:right-8 md:bottom-8"
      >
        <Plus className="size-5" aria-hidden="true" />
        <span>Log meal</span>
      </Link>
    </div>
  )
}
