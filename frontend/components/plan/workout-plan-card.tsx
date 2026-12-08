"use client"

import * as React from "react"
import { Check, CheckCircle2, Clock, Dumbbell, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { api, ApiError, USE_MOCK_API } from "@/lib/api"
import type { PlanWorkout } from "@/types"

export interface WorkoutPlanCardProps {
  planId: string
  dayIndex: number
  workout: PlanWorkout
}

interface WorkoutProgressState {
  checkedExercises: Record<number, boolean>
  completed: boolean
}

function getStorageKey(planId: string, dayIndex: number): string {
  return `fitcoach_workout_${planId}_${dayIndex}`
}

function loadWorkoutProgress(
  planId: string,
  dayIndex: number
): WorkoutProgressState {
  if (typeof window === "undefined") {
    return { checkedExercises: {}, completed: false }
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(planId, dayIndex))
    if (!raw) return { checkedExercises: {}, completed: false }
    return JSON.parse(raw) as WorkoutProgressState
  } catch {
    return { checkedExercises: {}, completed: false }
  }
}

function saveWorkoutProgress(
  planId: string,
  dayIndex: number,
  state: WorkoutProgressState
) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(
    getStorageKey(planId, dayIndex),
    JSON.stringify(state)
  )
}

function initialStateForWorkout(
  planId: string,
  dayIndex: number,
  workout: PlanWorkout
): WorkoutProgressState {
  if (!USE_MOCK_API && workout.id) {
    const checked: Record<number, boolean> = {}
    for (const idx of workout.completedIndexes ?? []) {
      checked[idx] = true
    }
    return {
      checkedExercises: checked,
      completed: Boolean(workout.completedAt),
    }
  }
  return loadWorkoutProgress(planId, dayIndex)
}

/**
 * Displays the day's workout with checkable exercise ticks (persisted via backend API
 * in real mode, or localStorage in mock mode) and a "Mark workout complete" toggle.
 */
export function WorkoutPlanCard({
  planId,
  dayIndex,
  workout,
}: WorkoutPlanCardProps) {
  const [progress, setProgress] = React.useState<WorkoutProgressState>(() =>
    initialStateForWorkout(planId, dayIndex, workout)
  )

  function updateProgress(next: WorkoutProgressState) {
    setProgress(next)
    if (USE_MOCK_API || !workout.id) {
      saveWorkoutProgress(planId, dayIndex, next)
    }
  }

  function syncBackendProgress(checked: Record<number, boolean>, completed: boolean) {
    if (USE_MOCK_API || !workout.id) return
    const indexes = Object.entries(checked)
      .filter(([, isChecked]) => isChecked)
      .map(([idx]) => Number(idx))
    void api.plans
      .updateWorkoutProgress(workout.id, indexes, workout)
      .then(() => {
        if (completed && workout.id) {
          return api.plans.completeWorkout(workout.id, workout)
        }
        return undefined
      })
      .catch((err) => {
        const msg =
          err instanceof ApiError ? err.message : "Could not save workout progress."
        toast.error(msg)
      })
  }

  function toggleExercise(index: number) {
    const nextChecked = {
      ...progress.checkedExercises,
      [index]: !progress.checkedExercises[index],
    }
    const allChecked =
      workout.exercises.length > 0 &&
      workout.exercises.every((_, idx) => Boolean(nextChecked[idx]))
    updateProgress({
      checkedExercises: nextChecked,
      completed: allChecked,
    })
    syncBackendProgress(nextChecked, allChecked)
  }

  function handleMarkComplete() {
    if (progress.completed) {
      updateProgress({ checkedExercises: {}, completed: false })
      syncBackendProgress({}, false)
      toast.info("Workout marked incomplete")
      return
    }

    const allChecked: Record<number, boolean> = {}
    workout.exercises.forEach((_, idx) => {
      allChecked[idx] = true
    })
    updateProgress({ checkedExercises: allChecked, completed: true })
    syncBackendProgress(allChecked, true)
    toast.success(`${workout.title} marked complete!`)
  }

  if (workout.isRestDay) {
    return (
      <Card className="rounded-2xl border-emerald-500/25 bg-emerald-50/50 shadow-sm dark:bg-emerald-950/25">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <Badge
              variant="secondary"
              className="rounded-full bg-emerald-500/15 text-green-700 dark:text-green-300"
            >
              Rest &amp; Recovery Day
            </Badge>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3.5" aria-hidden="true" />
              {workout.durationMin} min
            </span>
          </div>
          <CardTitle className="pt-1 text-lg font-bold">
            {workout.title}
          </CardTitle>
          <CardDescription>{workout.focus}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-2.5 rounded-xl bg-card p-3.5 text-sm text-muted-foreground">
            <Sparkles
              className="mt-0.5 size-4 shrink-0 text-green-600 dark:text-green-400"
              aria-hidden="true"
            />
            <p>
              <strong>Recovery tip:</strong> Muscles grow while resting. Aim for
              8,000 relaxed steps, gentle stretching, and full hydration today.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const completedCount = workout.exercises.filter(
    (_, idx) => progress.checkedExercises[idx]
  ).length

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className="gap-1 rounded-full bg-emerald-500/15 text-green-700 dark:text-green-300"
            >
              <Dumbbell className="size-3" aria-hidden="true" />
              <span>Workout</span>
            </Badge>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3" aria-hidden="true" />
              {workout.durationMin} min
            </span>
            <span className="text-xs text-muted-foreground">
              • {completedCount}/{workout.exercises.length} done
            </span>
          </div>
          <CardTitle className="pt-1.5 text-lg font-bold">
            {workout.title}
          </CardTitle>
          <CardDescription>{workout.focus}</CardDescription>
        </div>

        <Button
          type="button"
          variant={progress.completed ? "secondary" : "default"}
          onClick={handleMarkComplete}
          className={cn(
            "w-fit rounded-xl print:hidden",
            progress.completed
              ? "bg-emerald-500/15 text-green-700 hover:bg-emerald-500/25 dark:text-green-300"
              : "bg-green-600 text-white hover:bg-green-700"
          )}
        >
          <CheckCircle2 className="size-4" aria-hidden="true" />
          <span>
            {progress.completed ? "Workout completed" : "Mark workout complete"}
          </span>
        </Button>
      </CardHeader>

      <CardContent className="space-y-2.5">
        {workout.exercises.map((exercise, idx) => {
          const checked = Boolean(progress.checkedExercises[idx])
          return (
            <label
              key={`${exercise.name}-${idx}`}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-colors",
                checked
                  ? "border-green-600/40 bg-emerald-50/60 dark:bg-emerald-950/30"
                  : "border-border bg-card hover:bg-muted/40"
              )}
            >
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleExercise(idx)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                    checked
                      ? "border-green-600 bg-green-600 text-white"
                      : "border-border bg-background"
                  )}
                >
                  {checked && <Check className="size-3.5" />}
                </span>
                <span
                  className={cn(
                    "text-sm font-medium",
                    checked
                      ? "text-muted-foreground line-through"
                      : "text-foreground"
                  )}
                >
                  {exercise.name}
                </span>
              </div>

              <span className="shrink-0 text-xs font-medium text-muted-foreground">
                {exercise.sets} × {exercise.reps}
                {exercise.restSeconds > 0 ? ` • ${exercise.restSeconds}s rest` : ""}
              </span>
            </label>
          )
        })}
      </CardContent>
    </Card>
  )
}
