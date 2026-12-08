"use client"

import { ArrowLeftRight, PlusCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { PlanMeal } from "@/types"

export interface MealPlanCardProps {
  meal: PlanMeal
  isLogging?: boolean
  onLogMeal: (meal: PlanMeal) => void
  onSwapMeal: (meal: PlanMeal) => void
}

/**
 * Planned meal card showing title, ingredients, calories, macros,
 * "Log this meal" (calls createMeal), and "Swap" (picks an alternative).
 */
export function MealPlanCard({
  meal,
  isLogging = false,
  onLogMeal,
  onSwapMeal,
}: MealPlanCardProps) {
  return (
    <Card className="flex flex-col justify-between rounded-2xl shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <Badge
            variant="secondary"
            className="rounded-full capitalize bg-emerald-500/15 text-green-700 dark:text-green-300"
          >
            {meal.mealType}
          </Badge>
          <span className="text-sm font-bold text-green-600 dark:text-green-400">
            {meal.kcal} kcal
          </span>
        </div>
        <CardTitle className="pt-1 text-base font-semibold">
          {meal.title}
        </CardTitle>
        <CardDescription className="text-xs">
          {meal.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 pb-4">
        <div className="flex flex-wrap gap-1.5">
          {meal.ingredients.map((ingredient) => (
            <Badge
              key={ingredient}
              variant="outline"
              className="rounded-full text-[11px] font-normal"
            >
              {ingredient}
            </Badge>
          ))}
        </div>

        <p className="text-xs font-medium text-muted-foreground">
          P <strong className="text-foreground">{meal.protein}g</strong> • C{" "}
          <strong className="text-foreground">{meal.carbs}g</strong> • F{" "}
          <strong className="text-foreground">{meal.fat}g</strong>
        </p>
      </CardContent>

      <CardFooter className="flex items-center justify-between gap-2 pt-3 print:hidden">
        <Button
          type="button"
          size="sm"
          disabled={isLogging}
          onClick={() => onLogMeal(meal)}
          className="flex-1 rounded-xl bg-green-600 text-white hover:bg-green-700"
        >
          <PlusCircle className="size-3.5" aria-hidden="true" />
          <span>Log this meal</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onSwapMeal(meal)}
          aria-label={`Swap ${meal.mealType} meal`}
          className="rounded-xl"
        >
          <ArrowLeftRight className="size-3.5" aria-hidden="true" />
          <span>Swap</span>
        </Button>
      </CardFooter>
    </Card>
  )
}
