"use client"

import * as React from "react"
import { Check, Loader2, Plus } from "lucide-react"
import { cn } from "cn"
import { AddFoodDialog } from "@/components/meal/add-food-dialog"
import { DetectedFoodCard } from "@/components/meal/detected-food-card"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { sumMealTotals } from "@/lib/nutrition"
import type { FoodDatabaseItem, FoodItem, MealLog, MealType } from "@/types"

const MEAL_TYPE_OPTIONS: Array<{ value: MealType; label: string }> = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "snack", label: "Snack" },
  { value: "dinner", label: "Dinner" },
]

export interface EditMealDialogProps {
  meal: MealLog | null
  open: boolean
  foods: FoodDatabaseItem[]
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (
    mealId: string,
    payload: { mealType: MealType; items: FoodItem[] }
  ) => void
}

interface EditMealDialogBodyProps {
  meal: MealLog
  foods: FoodDatabaseItem[]
  isSaving: boolean
  onSave: (
    mealId: string,
    payload: { mealType: MealType; items: FoodItem[] }
  ) => void
}

function EditMealDialogBody({
  meal,
  foods,
  isSaving,
  onSave,
}: EditMealDialogBodyProps) {
  const [mealType, setMealType] = React.useState<MealType>(meal.mealType)
  const [items, setItems] = React.useState<FoodItem[]>(() =>
    meal.items.map((item) => ({ ...item }))
  )
  const [isAddOpen, setIsAddOpen] = React.useState(false)

  const totals = React.useMemo(() => sumMealTotals(items), [items])

  function handleItemChange(index: number, updated: FoodItem) {
    setItems((prev) =>
      prev.map((existing, i) => (i === index ? updated : existing))
    )
  }

  function handleDeleteItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index))
  }

  function handleAddManualItem(item: FoodItem) {
    setItems((prev) => [...prev, item])
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-xl font-bold">Edit Meal</DialogTitle>
        <DialogDescription>
          Update meal category, food items, or gram portions. Totals update live.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-5">
        <div className="space-y-2">
          <Label>Meal Type</Label>
          <div
            role="radiogroup"
            aria-label="Edit meal type"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {MEAL_TYPE_OPTIONS.map((option) => {
              const selected = mealType === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMealType(option.value)}
                  className={cn(
                    "flex h-9 items-center justify-center rounded-xl border text-xs font-medium transition-colors",
                    selected
                      ? "border-green-600 bg-green-600 text-white"
                      : "border-border bg-card text-foreground hover:bg-muted"
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-foreground">
            Items ({items.length})
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsAddOpen(true)}
            className="rounded-xl"
          >
            <Plus
              className="size-4 text-green-600 dark:text-green-400"
              aria-hidden="true"
            />
            <span>Add item manually</span>
          </Button>
        </div>

        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
            At least one food item is required before saving.
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((item, idx) => (
              <DetectedFoodCard
                key={item.id ?? `${item.name}-${idx}`}
                item={item}
                index={idx}
                foods={foods}
                onChange={handleItemChange}
                onDelete={handleDeleteItem}
              />
            ))}
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-4 py-3 text-sm dark:bg-emerald-950/35">
          <span className="font-semibold text-foreground">Updated Total</span>
          <span className="font-bold text-green-600 dark:text-green-400">
            {totals.kcal} kcal • P {totals.protein}g • C {totals.carbs}g • F{" "}
            {totals.fat}g
          </span>
        </div>
      </div>

      <DialogFooter showCloseButton>
        <Button
          type="button"
          disabled={items.length === 0 || isSaving}
          onClick={() => onSave(meal.id, { mealType, items })}
          className="rounded-xl bg-green-600 text-white hover:bg-green-700"
        >
          {isSaving ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Check className="size-4" aria-hidden="true" />
              <span>Save changes</span>
            </>
          )}
        </Button>
      </DialogFooter>

      <AddFoodDialog
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        foods={foods}
        onAddItem={handleAddManualItem}
      />
    </>
  )
}

/**
 * Reuses Part 5's DetectedFoodCard and AddFoodDialog inside a modal so users
 * can edit food items, portions, or meal type from the Meal History screen.
 */
export function EditMealDialog({
  meal,
  open,
  foods,
  isSaving,
  onOpenChange,
  onSave,
}: EditMealDialogProps) {
  if (!meal) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <EditMealDialogBody
          key={`${meal.id}-${open ? "open" : "closed"}`}
          meal={meal}
          foods={foods}
          isSaving={isSaving}
          onSave={onSave}
        />
      </DialogContent>
    </Dialog>
  )
}
