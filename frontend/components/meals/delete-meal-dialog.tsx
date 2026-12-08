"use client"

import { AlertTriangle, Loader2, Trash2 } from "lucide-react"
import { getMealTitle } from "@/components/dashboard/meal-card"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { MealLog } from "@/types"

export interface DeleteMealDialogProps {
  meal: MealLog | null
  open: boolean
  isDeleting: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (meal: MealLog) => void
}

/**
 * Confirmation modal before permanently deleting a meal log (with Undo toast afterwards).
 */
export function DeleteMealDialog({
  meal,
  open,
  isDeleting,
  onOpenChange,
  onConfirm,
}: DeleteMealDialogProps) {
  if (!meal) return null

  const title = getMealTitle(meal)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-red-500/15 text-red-600 dark:text-red-400">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </div>
          <DialogTitle>Delete this meal?</DialogTitle>
          <DialogDescription>
            Are you sure you want to remove{" "}
            <strong className="text-foreground">{title}</strong> (
            {meal.totals.kcal} kcal) from your log? You can still undo for 5
            seconds after deleting.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isDeleting}
            onClick={() => onOpenChange(false)}
            className="rounded-xl"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isDeleting}
            onClick={() => onConfirm(meal)}
            className="rounded-xl"
          >
            {isDeleting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 className="size-4" aria-hidden="true" />
                <span>Confirm delete</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
