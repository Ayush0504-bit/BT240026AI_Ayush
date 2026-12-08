"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  Calendar as CalendarIcon,
  Camera,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  UtensilsCrossed,
} from "lucide-react"
import { toast } from "sonner"
import { DeleteMealDialog } from "@/components/meals/delete-meal-dialog"
import { EditMealDialog } from "@/components/meals/edit-meal-dialog"
import { MealHistoryCard } from "@/components/meals/meal-history-card"
import { MealHistoryDetailDialog } from "@/components/meals/meal-history-detail-dialog"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, ApiError } from "@/lib/api"
import {
  formatDateKey,
  formatDisplayDate,
  getTodayDateKey,
  parseDateKey,
  shiftDateKey,
} from "@/lib/date"
import type { FoodItem, MealLog, MealType } from "@/types"

const MEAL_GROUPS: Array<{ type: MealType; label: string }> = [
  { type: "breakfast", label: "Breakfast" },
  { type: "lunch", label: "Lunch" },
  { type: "snack", label: "Snack" },
  { type: "dinner", label: "Dinner" },
]

/**
 * Full Meal History experience (/meals):
 * - Date navigation (Prev/Next, shadcn Calendar popover, Today button)
 * - Daily macro & calorie summary vs profile targets
 * - Meal type Tabs + food-name search
 * - Grouped meal cards with View Details, Edit (reusing Part 5 editor), and Delete + 5s Undo
 */
export function MealsView() {
  const queryClient = useQueryClient()
  const todayKey = getTodayDateKey()

  const [selectedDateKey, setSelectedDateKey] = React.useState<string>(todayKey)
  const [calendarOpen, setCalendarOpen] = React.useState(false)
  const [mealFilter, setMealFilter] = React.useState<"all" | MealType>("all")
  const [searchQuery, setSearchQuery] = React.useState("")

  const [detailMeal, setDetailMeal] = React.useState<MealLog | null>(null)
  const [editingMeal, setEditingMeal] = React.useState<MealLog | null>(null)
  const [deletingMeal, setDeletingMeal] = React.useState<MealLog | null>(null)

  const mealsQuery = useQuery({
    queryKey: ["meals", selectedDateKey],
    queryFn: () => api.meals.getMeals(selectedDateKey),
  })

  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: () => api.profile.getProfile(),
  })

  const foodsQuery = useQuery({
    queryKey: ["foods", "list"],
    queryFn: () => api.foods.searchFoods("", 25),
  })

  const updateMutation = useMutation({
    mutationFn: ({
      mealId,
      payload,
    }: {
      mealId: string
      payload: { mealType: MealType; items: FoodItem[] }
    }) => api.meals.updateMeal(mealId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["meals"] })
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "today"] })
      setEditingMeal(null)
      toast.success("Meal updated")
    },
    onError: (err) => {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not update meal. Please try again."
      toast.error(message)
    },
  })

  const restoreMutation = useMutation({
    mutationFn: (meal: MealLog) =>
      api.meals.createMeal({
        photoUrl: meal.photoUrl,
        mealType: meal.mealType,
        loggedAt: meal.loggedAt,
        items: meal.items,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["meals"] })
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "today"] })
      toast.success("Meal restored")
    },
    onError: () => {
      toast.error("Could not restore deleted meal.")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (meal: MealLog) => api.meals.deleteMeal(meal.id),
    onSuccess: async (_data, deletedMeal) => {
      await queryClient.invalidateQueries({ queryKey: ["meals"] })
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "today"] })
      setDeletingMeal(null)

      toast.success("Meal deleted", {
        duration: 5000,
        action: {
          label: "Undo",
          onClick: () => {
            restoreMutation.mutate(deletedMeal)
          },
        },
      })
    },
    onError: (err) => {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not delete meal. Please try again."
      toast.error(message)
    },
  })

  const dayMeals = React.useMemo(() => mealsQuery.data ?? [], [mealsQuery.data])

  // Daily summary totals for the selected day
  const dayTotals = React.useMemo(() => {
    return dayMeals.reduce(
      (acc, meal) => ({
        kcal: acc.kcal + meal.totals.kcal,
        protein: Math.round((acc.protein + meal.totals.protein) * 10) / 10,
        carbs: Math.round((acc.carbs + meal.totals.carbs) * 10) / 10,
        fat: Math.round((acc.fat + meal.totals.fat) * 10) / 10,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    )
  }, [dayMeals])

  const filteredMeals = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return dayMeals.filter((meal) => {
      const matchesType = mealFilter === "all" || meal.mealType === mealFilter
      const matchesQuery =
        !q || meal.items.some((item) => item.name.toLowerCase().includes(q))
      return matchesType && matchesQuery
    })
  }, [dayMeals, mealFilter, searchQuery])

  const groupedMeals = React.useMemo(() => {
    return MEAL_GROUPS.map((group) => ({
      ...group,
      meals: filteredMeals.filter((m) => m.mealType === group.type),
    })).filter((group) => group.meals.length > 0)
  }, [filteredMeals])

  const targetKcal = profileQuery.data?.targetKcal ?? 2000
  const targetProtein = profileQuery.data?.targetProtein ?? 130
  const targetCarbs = profileQuery.data?.targetCarbs ?? 220
  const targetFat = profileQuery.data?.targetFat ?? 56

  const selectedDateObj = React.useMemo(
    () => parseDateKey(selectedDateKey),
    [selectedDateKey]
  )
  const isToday = selectedDateKey === todayKey

  return (
    <section aria-labelledby="meals-heading" className="space-y-6">
      {/* Header + Date navigation */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1
            id="meals-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Meal History
          </h1>
          <p className="text-sm text-muted-foreground">
            Browse, search, edit, or delete logged meals by date.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous day"
            onClick={() =>
              setSelectedDateKey((prev) => shiftDateKey(prev, -1))
            }
            className="rounded-xl"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>

          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Pick a date"
                  className="min-w-[180px] justify-center gap-2 rounded-xl font-medium"
                />
              }
            >
              <CalendarIcon className="size-4 text-green-600 dark:text-green-400" aria-hidden="true" />
              <span>{formatDisplayDate(selectedDateKey)}</span>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto p-0">
              <Calendar
                mode="single"
                selected={selectedDateObj}
                onSelect={(date) => {
                  if (date) {
                    setSelectedDateKey(formatDateKey(date))
                    setCalendarOpen(false)
                  }
                }}
              />
            </PopoverContent>
          </Popover>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next day"
            onClick={() => setSelectedDateKey((prev) => shiftDateKey(prev, 1))}
            className="rounded-xl"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant={isToday ? "secondary" : "outline"}
            disabled={isToday}
            onClick={() => setSelectedDateKey(todayKey)}
            className="rounded-xl"
          >
            Today
          </Button>

          <Link
            href="/log-meal"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-green-600 px-3.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-green-700"
          >
            <Camera className="size-4" aria-hidden="true" />
            <span>Log a meal</span>
          </Link>
        </div>
      </div>

      {/* Daily summary header */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">
            Daily Summary — {formatDisplayDate(selectedDateKey)}
          </CardTitle>
          <CardDescription>
            {dayMeals.length} {dayMeals.length === 1 ? "meal" : "meals"} logged
            on this date
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">Calories</p>
              <p className="text-lg font-bold text-green-600 dark:text-green-400">
                {dayTotals.kcal}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  / {targetKcal} kcal
                </span>
              </p>
            </div>
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">Protein</p>
              <p className="text-lg font-bold text-foreground">
                {dayTotals.protein}g{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  / {targetProtein}g
                </span>
              </p>
            </div>
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">Carbs</p>
              <p className="text-lg font-bold text-foreground">
                {dayTotals.carbs}g{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  / {targetCarbs}g
                </span>
              </p>
            </div>
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">Fat</p>
              <p className="text-lg font-bold text-foreground">
                {dayTotals.fat}g{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  / {targetFat}g
                </span>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filters: meal type tabs + food search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={mealFilter}
          onValueChange={(value) => setMealFilter(value as "all" | MealType)}
        >
          <TabsList className="h-auto! w-full flex-wrap sm:w-fit">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="breakfast">Breakfast</TabsTrigger>
            <TabsTrigger value="lunch">Lunch</TabsTrigger>
            <TabsTrigger value="snack">Snack</TabsTrigger>
            <TabsTrigger value="dinner">Dinner</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by food name..."
            aria-label="Search meals by food name"
            className="pl-9"
          />
        </div>
      </div>

      {/* Loading / Error / Empty / Grouped Meals */}
      {mealsQuery.isLoading ? (
        <div
          className="space-y-4"
          aria-busy="true"
          aria-label="Loading meals for selected date"
        >
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : mealsQuery.isError ? (
        <Card className="rounded-2xl border-destructive/30 shadow-sm">
          <CardHeader className="items-center pt-8 text-center">
            <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
              <AlertCircle className="size-6" aria-hidden="true" />
            </div>
            <CardTitle>Unable to load meals</CardTitle>
            <CardDescription>
              {mealsQuery.error instanceof Error
                ? mealsQuery.error.message
                : "Something went wrong fetching your meal history."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center pb-8">
            <Button
              type="button"
              onClick={() => void mealsQuery.refetch()}
              className="rounded-xl bg-green-600 text-white hover:bg-green-700"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      ) : groupedMeals.length === 0 ? (
        <Card className="rounded-2xl border-dashed shadow-sm">
          <CardContent className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-green-600 dark:text-green-400">
              <UtensilsCrossed className="size-6" aria-hidden="true" />
            </div>
            <p className="text-base font-semibold text-foreground">
              {dayMeals.length === 0
                ? "No meals logged for this day"
                : "No meals match your filter"}
            </p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {dayMeals.length === 0
                ? "Snap a photo of your plate to start tracking calories and macros for this day."
                : "Try clearing your search box or switching back to the All meals tab."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              {dayMeals.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setMealFilter("all")
                    setSearchQuery("")
                  }}
                  className="rounded-xl"
                >
                  Clear filters
                </Button>
              )}
              <Link
                href="/log-meal"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-green-700"
              >
                <Camera className="size-4" aria-hidden="true" />
                <span>Log a meal</span>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {groupedMeals.map((group) => (
            <div key={group.type} className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </h2>
                <span className="text-xs font-medium text-muted-foreground">
                  {group.meals.reduce((sum, m) => sum + m.totals.kcal, 0)} kcal
                </span>
              </div>

              <div className="space-y-3">
                {group.meals.map((meal) => (
                  <MealHistoryCard
                    key={meal.id}
                    meal={meal}
                    onViewDetails={setDetailMeal}
                    onEdit={setEditingMeal}
                    onDelete={setDeletingMeal}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialogs */}
      <MealHistoryDetailDialog
        meal={detailMeal}
        open={detailMeal !== null}
        onOpenChange={(open) => {
          if (!open) setDetailMeal(null)
        }}
      />

      <EditMealDialog
        meal={editingMeal}
        open={editingMeal !== null}
        foods={foodsQuery.data ?? []}
        isSaving={updateMutation.isPending}
        onOpenChange={(open) => {
          if (!open) setEditingMeal(null)
        }}
        onSave={(mealId, payload) =>
          updateMutation.mutate({ mealId, payload })
        }
      />

      <DeleteMealDialog
        meal={deletingMeal}
        open={deletingMeal !== null}
        isDeleting={deleteMutation.isPending}
        onOpenChange={(open) => {
          if (!open) setDeletingMeal(null)
        }}
        onConfirm={(meal) => deleteMutation.mutate(meal)}
      />
    </section>
  )
}
