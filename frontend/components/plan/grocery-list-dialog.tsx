"use client"

import * as React from "react"
import { Check, ShoppingBasket } from "lucide-react"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { buildGroceryList, type GroceryCategory } from "@/lib/plan-utils"
import type { WeeklyPlan } from "@/types"

export interface GroceryListDialogProps {
  plan: WeeklyPlan
  open: boolean
  onOpenChange: (open: boolean) => void
}

function getGroceryKey(planId: string): string {
  return `fitcoach_grocery_${planId}`
}

function loadCheckedMap(planId: string): Record<string, boolean> {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(getGroceryKey(planId))
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {}
  } catch {
    return {}
  }
}

function saveCheckedMap(planId: string, map: Record<string, boolean>) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(getGroceryKey(planId), JSON.stringify(map))
}

function GroceryListDialogBody({ plan }: { plan: WeeklyPlan }) {
  const [checkedMap, setCheckedMap] = React.useState<Record<string, boolean>>(
    () => loadCheckedMap(plan.id)
  )

  const grouped = React.useMemo(() => buildGroceryList(plan), [plan])
  const categories = (Object.keys(grouped) as GroceryCategory[]).filter(
    (cat) => grouped[cat].length > 0
  )

  function toggleItem(key: string) {
    setCheckedMap((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      saveCheckedMap(plan.id, next)
      return next
    })
  }

  function clearChecked() {
    setCheckedMap({})
    saveCheckedMap(plan.id, {})
  }

  const totalItems = categories.reduce(
    (sum, cat) => sum + grouped[cat].length,
    0
  )
  const checkedCount = Object.values(checkedMap).filter(Boolean).length

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-xl font-bold">
          <ShoppingBasket
            className="size-5 text-green-600 dark:text-green-400"
            aria-hidden="true"
          />
          <span>Weekly Grocery List</span>
        </DialogTitle>
        <DialogDescription>
          Combined ingredients across all 7 days ({checkedCount}/{totalItems}{" "}
          checked).
        </DialogDescription>
      </DialogHeader>

      <div className="max-h-[55vh] space-y-5 overflow-y-auto pr-1">
        {categories.map((category) => (
          <div key={category} className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {category}
            </h3>
            <div className="space-y-1.5">
              {grouped[category].map((item) => {
                const checked = Boolean(checkedMap[item.key])
                return (
                  <label
                    key={item.key}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-sm transition-colors",
                      checked
                        ? "border-green-600/30 bg-emerald-50/50 dark:bg-emerald-950/30"
                        : "border-border bg-card hover:bg-muted/40"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(item.key)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded border",
                          checked
                            ? "border-green-600 bg-green-600 text-white"
                            : "border-border bg-background"
                        )}
                      >
                        {checked && <Check className="size-3" />}
                      </span>
                      <span
                        className={cn(
                          checked
                            ? "text-muted-foreground line-through"
                            : "text-foreground"
                        )}
                      >
                        {item.name}
                      </span>
                    </div>

                    {item.count > 1 && (
                      <Badge variant="secondary" className="rounded-full text-[11px]">
                        ×{item.count} meals
                      </Badge>
                    )}
                  </label>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <DialogFooter showCloseButton>
        {checkedCount > 0 && (
          <Button
            type="button"
            variant="outline"
            onClick={clearChecked}
            className="rounded-xl"
          >
            Clear checked
          </Button>
        )}
      </DialogFooter>
    </>
  )
}

/**
 * Modal aggregating ingredients across all 7 days of the WeeklyPlan,
 * grouped by category with persistent checkable items.
 */
export function GroceryListDialog({
  plan,
  open,
  onOpenChange,
}: GroceryListDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl sm:max-w-lg">
        <GroceryListDialogBody key={plan.id} plan={plan} />
      </DialogContent>
    </Dialog>
  )
}
