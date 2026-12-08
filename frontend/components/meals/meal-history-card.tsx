"use client"

import {
  Clock,
  Coffee,
  Cookie,
  Eye,
  Moon,
  Pencil,
  Sun,
  Trash2,
  UtensilsCrossed,
} from "lucide-react"
import { formatMealTime, getMealTitle } from "@/components/dashboard/meal-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import type { MealLog, MealType } from "@/types"

const MEAL_TYPE_ICONS: Record<MealType, typeof Coffee> = {
  breakfast: Coffee,
  lunch: Sun,
  snack: Cookie,
  dinner: Moon,
}

export interface MealHistoryCardProps {
  meal: MealLog
  onViewDetails: (meal: MealLog) => void
  onEdit: (meal: MealLog) => void
  onDelete: (meal: MealLog) => void
}

/**
 * Rich meal card for /meals showing thumbnail, items list, kcal, macros, time,
 * and View Details / Edit / Delete action buttons.
 */
export function MealHistoryCard({
  meal,
  onViewDetails,
  onEdit,
  onDelete,
}: MealHistoryCardProps) {
  const MealIcon = MEAL_TYPE_ICONS[meal.mealType] ?? UtensilsCrossed
  const title = getMealTitle(meal)
  const timeLabel = formatMealTime(meal.loggedAt)
  const itemsListText = meal.items
    .map((item) => `${item.name} (${item.grams}g)`)
    .join(", ")

  return (
    <Card className="rounded-2xl shadow-sm transition-colors hover:border-green-600/30">
      <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-emerald-500/15 text-green-600 dark:text-green-400">
            {meal.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={meal.photoUrl}
                alt={title}
                className="size-full object-cover"
              />
            ) : (
              <MealIcon className="size-6" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-semibold text-foreground sm:text-base">
                {title}
              </p>
              <Badge
                variant="secondary"
                className="rounded-full bg-emerald-500/15 font-semibold text-green-700 dark:text-green-300"
              >
                {meal.totals.kcal} kcal
              </Badge>
            </div>

            <p className="line-clamp-1 text-xs text-muted-foreground">
              {itemsListText}
            </p>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" aria-hidden="true" />
                {timeLabel}
              </span>
              <span>
                P <strong className="text-foreground">{meal.totals.protein}g</strong>{" "}
                • C <strong className="text-foreground">{meal.totals.carbs}g</strong>{" "}
                • F <strong className="text-foreground">{meal.totals.fat}g</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onViewDetails(meal)}
            className="rounded-xl"
          >
            <Eye className="size-3.5" aria-hidden="true" />
            <span>Details</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEdit(meal)}
            className="rounded-xl"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            <span>Edit</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDelete(meal)}
            aria-label={`Delete ${title}`}
            className="rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            <span>Delete</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
