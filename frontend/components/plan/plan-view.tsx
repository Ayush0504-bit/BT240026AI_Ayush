"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  CalendarDays,
  Loader2,
  Printer,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { DaySummaryCard } from "@/components/plan/day-summary-card"
import { GeneratePlanDialog } from "@/components/plan/generate-plan-dialog"
import { GroceryListDialog } from "@/components/plan/grocery-list-dialog"
import { MealPlanCard } from "@/components/plan/meal-plan-card"
import { WorkoutPlanCard } from "@/components/plan/workout-plan-card"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, ApiError, USE_MOCK_API } from "@/lib/api"
import { getAlternativePlanMeal } from "@/lib/plan-utils"
import type { GeneratePlanInput, PlanMeal, WeeklyPlan } from "@/types"

const SHORT_DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

function getTodayMondayIndex(): number {
  const jsDay = new Date().getDay()
  return (jsDay + 6) % 7
}

/**
 * Weekly Plan screen (/plan):
 * - Empty state with preferences dialog -> generatePlan ("Building your 7 days...")
 * - 7 day tabs (today highlighted) with DaySummaryCard, 4 MealPlanCards, WorkoutPlanCard
 * - Meal swap, Log this meal, Grocery list modal, Print / Save as PDF, and Regenerate confirmation
 */
export function PlanView() {
  const queryClient = useQueryClient()
  const todayIndex = getTodayMondayIndex()

  const [selectedDayIndex, setSelectedDayIndex] =
    React.useState<number>(todayIndex)
  const [prefsOpen, setPrefsOpen] = React.useState(false)
  const [regenerateConfirmOpen, setRegenerateConfirmOpen] =
    React.useState(false)
  const [groceryOpen, setGroceryOpen] = React.useState(false)
  const [loggingMealKey, setLoggingMealKey] = React.useState<string | null>(null)

  const planQuery = useQuery({
    queryKey: ["plan", "current"],
    queryFn: () => api.plans.getCurrentPlan(),
  })

  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: () => api.profile.getProfile(),
  })

  const generateMutation = useMutation({
    mutationFn: (input?: GeneratePlanInput) => api.plans.generatePlan(input),
    onSuccess: (newPlan) => {
      queryClient.setQueryData<WeeklyPlan | null>(["plan", "current"], newPlan)
      setPrefsOpen(false)
      setRegenerateConfirmOpen(false)
      toast.success("Your 7-day FitCoach plan is ready!")
    },
    onError: (err) => {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not generate weekly plan. Please try again."
      toast.error(message)
    },
  })

  const logMealMutation = useMutation({
    mutationFn: (meal: PlanMeal) =>
      api.meals.createMeal({
        photoUrl: "",
        mealType: meal.mealType,
        items:
          meal.items && meal.items.length > 0
            ? meal.items.map((item) => ({
                foodId: item.foodId,
                name: item.name,
                grams: item.grams,
                kcal: item.kcal,
                protein: item.protein,
                carbs: item.carbs,
                fat: item.fat,
                confidence: item.confidence ?? 1,
              }))
            : [
                {
                  name: meal.title,
                  grams: 250,
                  kcal: meal.kcal,
                  protein: meal.protein,
                  carbs: meal.carbs,
                  fat: meal.fat,
                  confidence: 1,
                },
              ],
      }),
    onSuccess: async (_saved, meal) => {
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "today"] })
      await queryClient.invalidateQueries({ queryKey: ["meals"] })
      toast.success(`Logged "${meal.title}" to today's meals`)
    },
    onError: (err) => {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not log this meal right now."
      toast.error(message)
    },
    onSettled: () => {
      setLoggingMealKey(null)
    },
  })

  const swapMealMutation = useMutation({
    mutationFn: (currentMeal: PlanMeal) =>
      api.plans.swapPlanMeal(currentMeal.id ?? "", {
        currentMeal,
        dietType: profileQuery.data?.dietType ?? "non_veg",
        allergies: profileQuery.data?.allergies ?? [],
      }),
    onSuccess: (alternative, currentMeal) => {
      const plan = queryClient.getQueryData<WeeklyPlan>(["plan", "current"])
      if (!plan) return
      const nextDays = plan.days.map((day) => {
        if (day.dayIndex !== selectedDayIndex) return day
        const nextMeals = day.meals.map((m) =>
          (currentMeal.id && m.id === currentMeal.id) ||
          m.mealType === currentMeal.mealType
            ? alternative
            : m
        )
        return {
          ...day,
          meals: nextMeals,
          totalKcal: Math.round(
            nextMeals.reduce((sum, m) => sum + m.kcal, 0) * 10
          ) / 10,
        }
      })
      queryClient.setQueryData<WeeklyPlan>(["plan", "current"], {
        ...plan,
        days: nextDays,
      })
      toast.success(`Swapped ${currentMeal.mealType} to "${alternative.title}"`)
    },
    onError: (err) => {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not swap this meal right now."
      toast.error(message)
    },
  })

  function handleLogPlannedMeal(meal: PlanMeal) {
    setLoggingMealKey(`${selectedDayIndex}-${meal.mealType}`)
    logMealMutation.mutate(meal)
  }

  function handleSwapPlannedMeal(currentMeal: PlanMeal) {
    const plan = planQuery.data
    if (!plan) return

    if (!USE_MOCK_API && currentMeal.id) {
      swapMealMutation.mutate(currentMeal)
      return
    }

    const alternative = getAlternativePlanMeal(
      currentMeal,
      profileQuery.data?.dietType ?? "non_veg",
      profileQuery.data?.allergies ?? []
    )

    const nextDays = plan.days.map((day) => {
      if (day.dayIndex !== selectedDayIndex) return day
      const nextMeals = day.meals.map((m) =>
        m.mealType === currentMeal.mealType ? alternative : m
      )
      return {
        ...day,
        meals: nextMeals,
        totalKcal: nextMeals.reduce((sum, m) => sum + m.kcal, 0),
      }
    })

    queryClient.setQueryData<WeeklyPlan>(["plan", "current"], {
      ...plan,
      days: nextDays,
    })
    toast.success(`Swapped ${currentMeal.mealType} to "${alternative.title}"`)
  }

  if (planQuery.isLoading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading weekly plan">
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-48 rounded-lg" />
          <Skeleton className="h-9 w-64 rounded-xl" />
        </div>
        <Skeleton className="h-24 w-full rounded-2xl" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (planQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg rounded-2xl border-destructive/30 shadow-sm">
        <CardHeader className="items-center pt-8 text-center">
          <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
            <AlertCircle className="size-6" aria-hidden="true" />
          </div>
          <CardTitle>Unable to load your weekly plan</CardTitle>
          <CardDescription>
            {planQuery.error instanceof Error
              ? planQuery.error.message
              : "Something went wrong fetching your plan."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center pb-8">
          <Button
            type="button"
            onClick={() => void planQuery.refetch()}
            className="rounded-xl bg-green-600 text-white hover:bg-green-700"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (generateMutation.isPending) {
    return (
      <Card
        className="mx-auto max-w-xl rounded-2xl shadow-sm"
        aria-busy="true"
        aria-label="Generating weekly plan"
      >
        <CardContent className="flex flex-col items-center justify-center gap-5 px-6 py-14 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-green-600 dark:text-green-400">
            <Loader2 className="size-8 animate-spin" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-foreground">
              Building your 7 days...
            </h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              Balancing daily calories, matching your diet and allergies, and
              scheduling workouts across the week.
            </p>
          </div>
          <div className="w-full max-w-sm space-y-2.5">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-5/6 mx-auto rounded-xl" />
          </div>
        </CardContent>
      </Card>
    )
  }

  const plan = planQuery.data

  if (!plan) {
    return (
      <section aria-labelledby="plan-empty-heading" className="space-y-6">
        <div>
          <h1
            id="plan-empty-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Weekly Plan
          </h1>
          <p className="text-sm text-muted-foreground">
            Personalized 7-day meal schedule and workout routine.
          </p>
        </div>

        <Card className="rounded-2xl border-dashed shadow-sm">
          <CardHeader className="items-center pt-10 text-center">
            <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-green-600 dark:text-green-400">
              <CalendarDays className="size-7" aria-hidden="true" />
            </div>
            <CardTitle className="text-xl font-bold">
              No weekly plan generated yet
            </CardTitle>
            <CardDescription className="max-w-md">
              Build a custom 7-day meal and workout schedule tailored to your
              calorie target, diet preference, and equipment.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center pb-10 pt-2">
            <Button
              type="button"
              onClick={() => setPrefsOpen(true)}
              className="h-11 rounded-xl bg-green-600 px-6 font-semibold text-white hover:bg-green-700"
            >
              <Sparkles className="size-4" aria-hidden="true" />
              <span>Generate my weekly plan</span>
            </Button>
          </CardContent>
        </Card>

        <GeneratePlanDialog
          open={prefsOpen}
          profile={profileQuery.data}
          onOpenChange={setPrefsOpen}
          onGenerate={(input) => {
            setPrefsOpen(false)
            generateMutation.mutate(input)
          }}
        />
      </section>
    )
  }

  const selectedDay =
    plan.days.find((d) => d.dayIndex === selectedDayIndex) ?? plan.days[0]

  return (
    <section aria-labelledby="plan-heading" className="space-y-6">
      {/* Header + Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1
            id="plan-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Weekly Plan
          </h1>
          <p className="text-sm text-muted-foreground">
            Week starting {plan.weekStart} • Target{" "}
            {plan.dailyTargetKcal.toLocaleString()} kcal/day
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button
            type="button"
            variant="outline"
            onClick={() => setGroceryOpen(true)}
            className="rounded-xl"
          >
            <ShoppingBasket
              className="size-4 text-green-600 dark:text-green-400"
              aria-hidden="true"
            />
            <span>Grocery list</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
            className="rounded-xl"
          >
            <Printer className="size-4" aria-hidden="true" />
            <span>Print / Save as PDF</span>
          </Button>

          <Button
            type="button"
            onClick={() => setRegenerateConfirmOpen(true)}
            className="rounded-xl bg-green-600 text-white hover:bg-green-700"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>Regenerate plan</span>
          </Button>
        </div>
      </div>

      {/* 7 Day Tabs */}
      <Tabs
        value={String(selectedDay.dayIndex)}
        onValueChange={(value) => setSelectedDayIndex(Number(value))}
      >
        <TabsList className="grid h-auto w-full grid-cols-7 gap-1 p-1 print:hidden">
          {plan.days.map((day) => {
            const isToday = day.dayIndex === todayIndex
            return (
              <TabsTrigger
                key={day.dayIndex}
                value={String(day.dayIndex)}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2 text-xs sm:text-sm",
                  isToday && "font-bold"
                )}
              >
                <span>{SHORT_DAY_LABELS[day.dayIndex] ?? day.dayName.slice(0, 3)}</span>
                {isToday && (
                  <span className="text-[10px] font-semibold text-green-600 dark:text-green-400">
                    Today
                  </span>
                )}
              </TabsTrigger>
            )
          })}
        </TabsList>
      </Tabs>

      {/* Selected day summary */}
      <DaySummaryCard
        day={selectedDay}
        dailyTargetKcal={plan.dailyTargetKcal}
      />

      {/* 4 MealPlanCards */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Planned Meals
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {selectedDay.meals.map((meal) => {
            const key = `${selectedDay.dayIndex}-${meal.mealType}`
            return (
              <MealPlanCard
                key={key}
                meal={meal}
                isLogging={loggingMealKey === key}
                onLogMeal={handleLogPlannedMeal}
                onSwapMeal={handleSwapPlannedMeal}
              />
            )
          })}
        </div>
      </div>

      {/* Workout card */}
      <WorkoutPlanCard
        key={`${plan.id}-${selectedDay.dayIndex}`}
        planId={plan.id}
        dayIndex={selectedDay.dayIndex}
        workout={selectedDay.workout}
      />

      {/* Grocery list modal */}
      <GroceryListDialog
        plan={plan}
        open={groceryOpen}
        onOpenChange={setGroceryOpen}
      />

      {/* Regenerate confirmation dialog */}
      <Dialog
        open={regenerateConfirmOpen}
        onOpenChange={setRegenerateConfirmOpen}
      >
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Regenerate weekly plan?</DialogTitle>
            <DialogDescription>
              This will replace your current 7-day meal and workout schedule
              with a freshly generated plan. Any meal swaps will be reset.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRegenerateConfirmOpen(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRegenerateConfirmOpen(false)
                setPrefsOpen(true)
              }}
              className="rounded-xl"
            >
              Edit preferences
            </Button>
            <Button
              type="button"
              onClick={() => {
                setRegenerateConfirmOpen(false)
                generateMutation.mutate(undefined)
              }}
              className="rounded-xl bg-green-600 text-white hover:bg-green-700"
            >
              Confirm regenerate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preferences dialog (used from empty state or Edit preferences) */}
      <GeneratePlanDialog
        open={prefsOpen}
        profile={profileQuery.data}
        onOpenChange={setPrefsOpen}
        onGenerate={(input) => {
          setPrefsOpen(false)
          generateMutation.mutate(input)
        }}
      />
    </section>
  )
}
