"use client"

import { Clock, Coffee, Cookie, Moon, Sun, UtensilsCrossed } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import type { MealLog, MealType } from "@/types"

export interface MealCardProps {
  meal: MealLog
  onSelect: (meal: MealLog) => void
}

const MEAL_TYPE_ICONS: Record<MealType, typeof Coffee> = {
  breakfast: Coffee,
  lunch: Sun,
  snack: Cookie,
  dinner: Moon,
}

export function formatMealTime(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return "Today"
  }
  return parsed.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  })
}

export function getMealTitle(meal: MealLog): string {
  if (meal.items.length === 0) return "Logged meal"
  const names = meal.items.map((item) => item.name)
  if (names.length <= 2) return names.join(" & ")
  return `${names[0]}, ${names[1]} +${names.length - 2} more`
}

/**
 * Clickable summary card for a single logged meal showing thumbnail,
 * food summary, calorie badge, and timestamp.
 */
export function MealCard({ meal, onSelect }: MealCardProps) {
  const MealIcon = MEAL_TYPE_ICONS[meal.mealType] ?? UtensilsCrossed
  const title = getMealTitle(meal)
  const timeLabel = formatMealTime(meal.loggedAt)

  return (
    <button
      type="button"
      onClick={() => onSelect(meal)}
      className="flex w-full items-center gap-3.5 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:border-green-600/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-emerald-500/15 text-green-600 dark:text-green-400">
        {meal.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={meal.photoUrl}
            alt={title}
            className="size-full object-cover"
          />
        ) : (
          <MealIcon className="size-5" aria-hidden="true" />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="truncate text-sm font-semibold text-foreground">
          {title}
        </p>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="size-3" aria-hidden="true" />
          <span>{timeLabel}</span>
          <span>•</span>
          <span>
            {meal.items.length} {meal.items.length === 1 ? "item" : "items"}
          </span>
        </p>
      </div>

      <Badge
        variant="secondary"
        className="shrink-0 rounded-full bg-emerald-500/15 font-semibold text-green-700 dark:text-green-300"
      >
        {meal.totals.kcal} kcal
      </Badge>
    </button>
  )
}
