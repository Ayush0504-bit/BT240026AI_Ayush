"use client"

import * as React from "react"
import Link from "next/link"
import { Camera, UtensilsCrossed } from "lucide-react"
import { MealCard } from "@/components/dashboard/meal-card"
import { MealDetailDialog } from "@/components/dashboard/meal-detail-dialog"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { MealLog, MealType } from "@/types"

export interface TodaysMealsProps {
  meals: MealLog[]
}

const MEAL_GROUPS: Array<{ type: MealType; label: string }> = [
  { type: "breakfast", label: "Breakfast" },
  { type: "lunch", label: "Lunch" },
  { type: "snack", label: "Snack" },
  { type: "dinner", label: "Dinner" },
]

/**
 * Displays today's logged meals grouped into Breakfast, Lunch, Snack, and Dinner.
 * Shows an empty state with a CTA when no meals are logged yet, and opens a
 * detail dialog when a MealCard is clicked.
 */
export function TodaysMeals({ meals }: TodaysMealsProps) {
  const [selectedMeal, setSelectedMeal] = React.useState<MealLog | null>(null)

  const groupedMeals = React.useMemo(() => {
    return MEAL_GROUPS.map((group) => ({
      ...group,
      items: meals.filter((meal) => meal.mealType === group.type),
    })).filter((group) => group.items.length > 0)
  }, [meals])

  return (
    <>
      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg font-semibold">
              Today&apos;s meals
            </CardTitle>
            <CardDescription>
              Click any meal card to inspect detected foods and macros.
            </CardDescription>
          </div>
          <Link
            href="/meals"
            className="text-xs font-semibold text-green-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-green-400"
          >
            View all
          </Link>
        </CardHeader>

        <CardContent>
          {meals.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-10 text-center">
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-green-600 dark:text-green-400">
                <UtensilsCrossed className="size-6" aria-hidden="true" />
              </div>
              <p className="text-base font-semibold text-foreground">
                No meals logged today
              </p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Snap a quick photo of your plate to estimate calories and track
                your daily macros.
              </p>
              <Link
                href="/log-meal"
                className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Camera className="size-4" aria-hidden="true" />
                <span>Log your first meal</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              {groupedMeals.map((group) => {
                const groupKcal = group.items.reduce(
                  (sum, meal) => sum + meal.totals.kcal,
                  0
                )

                return (
                  <div key={group.type} className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {group.label}
                      </h3>
                      <span className="text-xs font-medium text-muted-foreground">
                        {groupKcal} kcal
                      </span>
                    </div>
                    <div className="grid gap-2.5">
                      {group.items.map((meal) => (
                        <MealCard
                          key={meal.id}
                          meal={meal}
                          onSelect={setSelectedMeal}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <MealDetailDialog
        meal={selectedMeal}
        open={selectedMeal !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedMeal(null)
        }}
      />
    </>
  )
}
