"use client"

import * as React from "react"
import {
  AlertTriangle,
  Check,
  Loader2,
  Plus,
  RotateCcw,
  UtensilsCrossed,
} from "lucide-react"
import { cn } from "cn"
import { AddFoodDialog } from "@/components/meal/add-food-dialog"
import { DetectedFoodCard } from "@/components/meal/detected-food-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { sumMealTotals } from "@/lib/nutrition"
import type { FoodDatabaseItem, FoodItem, MealType } from "@/types"

export interface MealReviewStepProps {
  previewUrl: string
  mealType: MealType
  items: FoodItem[]
  foods: FoodDatabaseItem[]
  remainingTodayKcal: number
  isSaving: boolean
  onItemsChange: (items: FoodItem[]) => void
  onSave: () => void
  onDiscard: () => void
}

/**
 * STATE 3 of /log-meal:
 * Editable review of AI-detected food items, manual food addition,
 * disclaimer banner, and sticky summary bar showing remaining daily calories.
 */
export function MealReviewStep({
  previewUrl,
  mealType,
  items,
  foods,
  remainingTodayKcal,
  isSaving,
  onItemsChange,
  onSave,
  onDiscard,
}: MealReviewStepProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)

  const totals = React.useMemo(() => sumMealTotals(items), [items])
  const kcalLeftAfterMeal = remainingTodayKcal - totals.kcal

  function handleItemChange(index: number, updated: FoodItem) {
    const next = items.map((existing, i) => (i === index ? updated : existing))
    onItemsChange(next)
  }

  function handleDeleteItem(index: number) {
    onItemsChange(items.filter((_, i) => i !== index))
  }

  function handleAddManualItem(item: FoodItem) {
    onItemsChange([...items, item])
  }

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      {/* Header preview card */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Analyzed meal"
                className="size-16 shrink-0 rounded-xl border border-border object-cover"
              />
            ) : (
              <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-green-600 dark:text-green-400">
                <UtensilsCrossed className="size-6" aria-hidden="true" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg font-bold">
                  Review your meal
                </CardTitle>
                <Badge
                  variant="secondary"
                  className="rounded-full capitalize bg-emerald-500/15 text-green-700 dark:text-green-300"
                >
                  {mealType}
                </Badge>
              </div>
              <CardDescription className="mt-0.5">
                Adjust food names or gram portions below; totals update live.
              </CardDescription>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => setIsAddDialogOpen(true)}
            className="w-fit rounded-xl"
          >
            <Plus className="size-4 text-green-600 dark:text-green-400" aria-hidden="true" />
            <span>Add item manually</span>
          </Button>
        </CardHeader>
      </Card>

      {/* AI disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
        <AlertTriangle
          className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
          aria-hidden="true"
        />
        <p>
          <strong>AI estimates can be off. Please review before saving.</strong>{" "}
          You can adjust weights in grams, swap food names, or add missing items.
        </p>
      </div>

      {/* Editable item list or empty state */}
      {items.length === 0 ? (
        <Card className="rounded-2xl border-dashed shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-10 text-center">
            <UtensilsCrossed
              className="mb-3 size-8 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-base font-semibold text-foreground">
              No food items in this meal
            </p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Add an item manually or discard to try another meal photo.
            </p>
            <Button
              type="button"
              onClick={() => setIsAddDialogOpen(true)}
              className="mt-4 rounded-xl bg-green-600 text-white hover:bg-green-700"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Add item manually</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {items.map((item, index) => (
            <DetectedFoodCard
              key={item.id ?? `${item.name}-${index}`}
              item={item}
              index={index}
              foods={foods}
              onChange={handleItemChange}
              onDelete={handleDeleteItem}
            />
          ))}
        </div>
      )}

      {/* Sticky summary & action bar */}
      <div className="sticky bottom-20 z-20 rounded-2xl border border-border bg-card/95 p-4 shadow-lg backdrop-blur-md md:bottom-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-xl font-bold text-foreground">
                {totals.kcal} kcal
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                P {totals.protein}g • C {totals.carbs}g • F {totals.fat}g
              </span>
            </div>
            <p
              className={cn(
                "text-xs font-medium",
                kcalLeftAfterMeal >= 0
                  ? "text-green-600 dark:text-green-400"
                  : "text-amber-600 dark:text-amber-400"
              )}
            >
              {kcalLeftAfterMeal >= 0
                ? `${kcalLeftAfterMeal} kcal left after this meal`
                : `${Math.abs(kcalLeftAfterMeal)} kcal over daily target after this meal`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={onDiscard}
              className="rounded-xl"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              <span>Discard / Try another photo</span>
            </Button>

            <Button
              type="button"
              disabled={items.length === 0 || isSaving}
              onClick={onSave}
              className="rounded-xl bg-green-600 px-5 font-semibold text-white hover:bg-green-700"
            >
              {isSaving ? (
                <>
                  <Loader2
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="size-4" aria-hidden="true" />
                  <span>Save meal</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <AddFoodDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        foods={foods}
        onAddItem={handleAddManualItem}
      />
    </div>
  )
}
