"use client"

import Link from "next/link"
import { Clock, UtensilsCrossed } from "lucide-react"
import { formatMealTime, getMealTitle } from "@/components/dashboard/meal-card"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import type { MealLog } from "@/types"

export interface MealDetailDialogProps {
  meal: MealLog | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Modal dialog displaying full food breakdown and macros for a clicked MealCard.
 */
export function MealDetailDialog({
  meal,
  open,
  onOpenChange,
}: MealDetailDialogProps) {
  if (!meal) return null

  const title = getMealTitle(meal)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className="rounded-full capitalize bg-emerald-500/15 text-green-700 dark:text-green-300"
            >
              {meal.mealType}
            </Badge>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3" aria-hidden="true" />
              {formatMealTime(meal.loggedAt)}
            </span>
          </div>
          <DialogTitle className="pt-1 text-lg font-bold">{title}</DialogTitle>
          <DialogDescription>
            Estimated calories and macronutrients per detected food item.
          </DialogDescription>
        </DialogHeader>

        {meal.photoUrl ? (
          <div className="h-44 w-full overflow-hidden rounded-xl border border-border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={meal.photoUrl}
              alt={title}
              className="size-full object-cover"
            />
          </div>
        ) : (
          <div className="flex h-24 items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 text-xs text-muted-foreground">
            <UtensilsCrossed className="size-4" aria-hidden="true" />
            <span>No photo attached to this meal</span>
          </div>
        )}

        <div className="space-y-2.5">
          {meal.items.map((item, index) => (
            <div
              key={item.id ?? `${item.name}-${index}`}
              className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3 py-2.5"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-foreground">
                  {item.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.grams}g • P {item.protein}g • C {item.carbs}g • F{" "}
                  {item.fat}g
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-foreground">
                  {item.kcal} kcal
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {Math.round(item.confidence * 100)}% conf.
                </p>
              </div>
            </div>
          ))}
        </div>

        <Separator />

        <div className="grid grid-cols-4 gap-2 rounded-xl bg-emerald-50/70 p-3 text-center dark:bg-emerald-950/35">
          <div>
            <p className="text-[11px] text-muted-foreground">Calories</p>
            <p className="text-sm font-bold text-green-600 dark:text-green-400">
              {meal.totals.kcal}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Protein</p>
            <p className="text-sm font-bold text-foreground">
              {meal.totals.protein}g
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Carbs</p>
            <p className="text-sm font-bold text-foreground">
              {meal.totals.carbs}g
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Fat</p>
            <p className="text-sm font-bold text-foreground">
              {meal.totals.fat}g
            </p>
          </div>
        </div>

        <DialogFooter showCloseButton>
          <Link
            href="/meals"
            className="inline-flex h-8 items-center justify-center rounded-lg bg-green-600 px-3 text-sm font-medium text-white hover:bg-green-700"
          >
            Manage in Meals
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
