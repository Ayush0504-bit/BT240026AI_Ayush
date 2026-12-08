"use client"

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
import type { MealLog } from "@/types"

export interface MealHistoryDetailDialogProps {
  meal: MealLog | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Modal displaying a large meal photo (if attached) and a full nutrition table
 * of all items inside a logged meal.
 */
export function MealHistoryDetailDialog({
  meal,
  open,
  onOpenChange,
}: MealHistoryDetailDialogProps) {
  if (!meal) return null

  const title = getMealTitle(meal)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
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
          <DialogTitle className="pt-1 text-xl font-bold">{title}</DialogTitle>
          <DialogDescription>
            Full item-by-item calorie and macronutrient breakdown.
          </DialogDescription>
        </DialogHeader>

        {meal.photoUrl ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-muted/40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={meal.photoUrl}
              alt={title}
              className="max-h-72 w-full object-contain bg-black/5 dark:bg-black/30"
            />
          </div>
        ) : (
          <div className="flex h-32 items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/30 text-sm text-muted-foreground">
            <UtensilsCrossed className="size-5" aria-hidden="true" />
            <span>No photo attached to this meal</span>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Food Item</th>
                <th className="px-3 py-2.5 text-right font-semibold">Grams</th>
                <th className="px-3 py-2.5 text-right font-semibold">Kcal</th>
                <th className="px-3 py-2.5 text-right font-semibold">Protein</th>
                <th className="px-3 py-2.5 text-right font-semibold">Carbs</th>
                <th className="px-3 py-2.5 text-right font-semibold">Fat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {meal.items.map((item, idx) => (
                <tr key={item.id ?? `${item.name}-${idx}`}>
                  <td className="px-3 py-2.5 font-medium text-foreground">
                    {item.name}
                  </td>
                  <td className="px-3 py-2.5 text-right text-muted-foreground">
                    {item.grams}g
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-green-600 dark:text-green-400">
                    {item.kcal}
                  </td>
                  <td className="px-3 py-2.5 text-right">{item.protein}g</td>
                  <td className="px-3 py-2.5 text-right">{item.carbs}g</td>
                  <td className="px-3 py-2.5 text-right">{item.fat}g</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-emerald-50/70 font-semibold dark:bg-emerald-950/35">
              <tr>
                <td className="px-3 py-2.5">Total</td>
                <td className="px-3 py-2.5 text-right text-muted-foreground">
                  {meal.items.reduce((sum, i) => sum + i.grams, 0)}g
                </td>
                <td className="px-3 py-2.5 text-right text-green-600 dark:text-green-400">
                  {meal.totals.kcal} kcal
                </td>
                <td className="px-3 py-2.5 text-right">{meal.totals.protein}g</td>
                <td className="px-3 py-2.5 text-right">{meal.totals.carbs}g</td>
                <td className="px-3 py-2.5 text-right">{meal.totals.fat}g</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  )
}
