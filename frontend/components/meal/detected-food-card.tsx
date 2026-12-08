"use client"

import * as React from "react"
import { Minus, Plus, Trash2 } from "lucide-react"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { buildFoodItemFromDatabase } from "@/lib/nutrition"
import type { FoodDatabaseItem, FoodItem } from "@/types"

export interface DetectedFoodCardProps {
  item: FoodItem
  index: number
  foods: FoodDatabaseItem[]
  onChange: (index: number, updated: FoodItem) => void
  onDelete: (index: number) => void
}

function getConfidenceMeta(confidence: number): {
  label: string
  className: string
} {
  const pct = Math.round(confidence * 100)
  if (confidence >= 0.8) {
    return {
      label: `${pct}% match`,
      className:
        "bg-emerald-500/15 text-green-700 dark:text-green-300",
    }
  }
  if (confidence >= 0.6) {
    return {
      label: `${pct}% match`,
      className:
        "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    }
  }
  return {
    label: `${pct}% match`,
    className: "bg-red-500/15 text-red-700 dark:text-red-300",
  }
}

function rescaleItemForGrams(
  item: FoodItem,
  nextGrams: number,
  foods: FoodDatabaseItem[]
): FoodItem {
  const safeGrams = Math.max(1, Math.round(nextGrams))
  const matched = foods.find(
    (f) =>
      (item.foodId && f.id === item.foodId) ||
      (item.id && f.id === item.id) ||
      f.name.toLowerCase() === item.name.trim().toLowerCase()
  )

  if (matched) {
    return buildFoodItemFromDatabase(matched, safeGrams, item.confidence)
  }

  if (typeof item.kcal100g === "number" && item.kcal100g > 0) {
    return {
      ...item,
      grams: safeGrams,
      kcal: Math.round((item.kcal100g * safeGrams) / 100),
      protein: Math.round((((item.protein100g ?? 0) * safeGrams) / 100) * 10) / 10,
      carbs: Math.round((((item.carbs100g ?? 0) * safeGrams) / 100) * 10) / 10,
      fat: Math.round((((item.fat100g ?? 0) * safeGrams) / 100) * 10) / 10,
    }
  }

  const baseGrams = Math.max(1, item.grams)
  const factor = safeGrams / baseGrams

  return {
    ...item,
    grams: safeGrams,
    kcal: Math.round(item.kcal * factor),
    protein: Math.round(item.protein * factor * 10) / 10,
    carbs: Math.round(item.carbs * factor * 10) / 10,
    fat: Math.round(item.fat * factor * 10) / 10,
  }
}

/**
 * Editable card for a single detected or manually added food item.
 * Supports food-name autocomplete, grams input + +/- 10g stepper,
 * instant calorie/macro recalculation, confidence badge, and removal.
 */
export function DetectedFoodCard({
  item,
  index,
  foods,
  onChange,
  onDelete,
}: DetectedFoodCardProps) {
  const [showSuggestions, setShowSuggestions] = React.useState(false)
  const nameId = React.useId()
  const gramsId = React.useId()
  const confidenceMeta = getConfidenceMeta(item.confidence)

  const suggestions = React.useMemo(() => {
    const query = item.name.trim().toLowerCase()
    if (!query) return foods.slice(0, 6)
    return foods
      .filter(
        (food) =>
          food.name.toLowerCase().includes(query) &&
          food.name.toLowerCase() !== query
      )
      .slice(0, 6)
  }, [foods, item.name])

  function handleNameChange(nextName: string) {
    const exactMatch = foods.find(
      (f) => f.name.toLowerCase() === nextName.trim().toLowerCase()
    )
    if (exactMatch) {
      onChange(
        index,
        buildFoodItemFromDatabase(exactMatch, item.grams, item.confidence)
      )
      return
    }
    onChange(index, {
      ...item,
      name: nextName,
      foodId: undefined,
      kcal100g: undefined,
      protein100g: undefined,
      carbs100g: undefined,
      fat100g: undefined,
    })
  }

  function handlePickSuggestion(food: FoodDatabaseItem) {
    onChange(index, buildFoodItemFromDatabase(food, item.grams, item.confidence))
    setShowSuggestions(false)
  }

  function handleGramsChange(rawValue: string) {
    const parsed = Number(rawValue)
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return
    }
    onChange(index, rescaleItemForGrams(item, parsed, foods))
  }

  function stepGrams(delta: number) {
    const next = Math.max(5, item.grams + delta)
    onChange(index, rescaleItemForGrams(item, next, foods))
  }

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <Badge
            variant="secondary"
            className={cn("rounded-full font-medium", confidenceMeta.className)}
          >
            {confidenceMeta.label}
          </Badge>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onDelete(index)}
            aria-label={`Remove ${item.name}`}
            className="rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Editable food name with autocomplete */}
          <div className="relative space-y-1.5">
            <Label htmlFor={nameId}>Food name</Label>
            <Input
              id={nameId}
              type="text"
              value={item.name}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => {
                // Allow click on suggestion button before closing
                window.setTimeout(() => setShowSuggestions(false), 150)
              }}
              onChange={(e) => {
                handleNameChange(e.target.value)
                setShowSuggestions(true)
              }}
              autoComplete="off"
              placeholder="e.g. Dal Tadka"
            />

            {showSuggestions && suggestions.length > 0 && (
              <ul
                role="listbox"
                aria-label="Food suggestions"
                className="absolute z-20 mt-1 max-h-44 w-full overflow-auto rounded-xl border border-border bg-popover p-1 shadow-md"
              >
                {suggestions.map((food) => (
                  <li key={food.id}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        handlePickSuggestion(food)
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-muted"
                    >
                      <span className="font-medium text-foreground">
                        {food.name}
                      </span>
                      <span className="text-muted-foreground">
                        {food.kcalPer100g} kcal/100g
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Editable grams + +/- 10g stepper */}
          <div className="space-y-1.5">
            <Label htmlFor={gramsId}>Portion (grams)</Label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => stepGrams(-10)}
                aria-label={`Decrease ${item.name} by 10g`}
                className="shrink-0 rounded-xl"
              >
                <Minus className="size-4" aria-hidden="true" />
              </Button>
              <Input
                id={gramsId}
                type="number"
                min={1}
                max={2000}
                value={item.grams}
                onChange={(e) => handleGramsChange(e.target.value)}
                className="text-center font-semibold"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => stepGrams(10)}
                aria-label={`Increase ${item.name} by 10g`}
                className="shrink-0 rounded-xl"
              >
                <Plus className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>

        {/* Instant macro readout */}
        <div className="grid grid-cols-4 gap-2 rounded-xl bg-muted/50 p-2.5 text-center text-xs">
          <div>
            <p className="text-muted-foreground">Calories</p>
            <p className="font-bold text-green-600 dark:text-green-400">
              {item.kcal} kcal
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Protein</p>
            <p className="font-semibold text-foreground">{item.protein}g</p>
          </div>
          <div>
            <p className="text-muted-foreground">Carbs</p>
            <p className="font-semibold text-foreground">{item.carbs}g</p>
          </div>
          <div>
            <p className="text-muted-foreground">Fat</p>
            <p className="font-semibold text-foreground">{item.fat}g</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
