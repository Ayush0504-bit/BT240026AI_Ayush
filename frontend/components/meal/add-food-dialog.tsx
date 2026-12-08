"use client"

import * as React from "react"
import { Plus, Search } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { buildFoodItemFromDatabase } from "@/lib/nutrition"
import type { FoodDatabaseItem, FoodItem } from "@/types"

export interface AddFoodDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  foods: FoodDatabaseItem[]
  onAddItem: (item: FoodItem) => void
}

/**
 * Modal dialog allowing the user to search the food database, pick a food,
 * specify grams, and add it to the current meal review.
 */
export function AddFoodDialog({
  open,
  onOpenChange,
  foods,
  onAddItem,
}: AddFoodDialogProps) {
  const [search, setSearch] = React.useState("")
  const [selectedFood, setSelectedFood] =
    React.useState<FoodDatabaseItem | null>(null)
  const [grams, setGrams] = React.useState<number>(100)

  const filteredFoods = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return foods.slice(0, 12)
    return foods.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    )
  }, [foods, search])

  function handleSelectFood(food: FoodDatabaseItem) {
    setSelectedFood(food)
    setGrams(food.defaultServingGrams)
  }

  function handleAdd() {
    if (!selectedFood || grams <= 0) return
    const item = buildFoodItemFromDatabase(selectedFood, grams, 1)
    onAddItem(item)
    setSearch("")
    setSelectedFood(null)
    setGrams(100)
    onOpenChange(false)
  }

  const preview = selectedFood
    ? buildFoodItemFromDatabase(selectedFood, Math.max(1, grams), 1)
    : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add food item manually</DialogTitle>
          <DialogDescription>
            Search our Indian &amp; everyday food list and enter your portion in
            grams.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search foods (e.g. Roti, Dal, Paneer, Egg)"
              aria-label="Search foods"
              className="pl-9"
            />
          </div>

          <div
            role="listbox"
            aria-label="Available foods"
            className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-border p-1.5"
          >
            {filteredFoods.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No matching foods found. Try another search term.
              </p>
            ) : (
              filteredFoods.map((food) => {
                const isSelected = selectedFood?.id === food.id
                return (
                  <button
                    key={food.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectFood(food)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors",
                      isSelected
                        ? "bg-green-600 text-white"
                        : "hover:bg-muted text-foreground"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{food.name}</p>
                      <p
                        className={cn(
                          "text-xs",
                          isSelected
                            ? "text-emerald-100"
                            : "text-muted-foreground"
                        )}
                      >
                        {food.category} • {food.defaultServingGrams}g default
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold">
                      {food.kcalPer100g} kcal/100g
                    </span>
                  </button>
                )
              })
            )}
          </div>

          {selectedFood && (
            <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="manual-food-grams">Portion (grams)</Label>
                <Input
                  id="manual-food-grams"
                  type="number"
                  min={1}
                  max={2000}
                  value={grams}
                  onChange={(e) => setGrams(Math.max(1, Number(e.target.value) || 1))}
                  className="w-28 text-center font-semibold"
                />
              </div>

              {preview && (
                <p className="text-xs text-muted-foreground">
                  Estimated:{" "}
                  <strong className="text-foreground">{preview.kcal} kcal</strong>{" "}
                  • P {preview.protein}g • C {preview.carbs}g • F {preview.fat}g
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter showCloseButton>
          <Button
            type="button"
            disabled={!selectedFood || grams <= 0}
            onClick={handleAdd}
            className="rounded-xl bg-green-600 text-white hover:bg-green-700"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Add to meal</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
