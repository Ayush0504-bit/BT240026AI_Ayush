"use client"

import * as React from "react"
import { Flame } from "lucide-react"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export interface CalorieRingProps {
  consumedKcal: number
  targetKcal: number
}

const RADIUS = 82
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/**
 * Animated SVG circular calorie gauge showing eaten vs. target kcal
 * and remaining calories in the center.
 * - Green: on track (< 85% of target)
 * - Amber: near limit (85% to 100% of target)
 * - Red: over limit (> 100% of target)
 */
export function CalorieRing({ consumedKcal, targetKcal }: CalorieRingProps) {
  const safeTarget = Math.max(1, targetKcal)
  const ratio = consumedKcal / safeTarget
  const clampedProgress = Math.min(1, Math.max(0, ratio))

  const [animatedProgress, setAnimatedProgress] = React.useState(0)

  // Animate stroke smoothly after mount without synchronous setState in effect
  React.useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      setAnimatedProgress(clampedProgress)
    })
    return () => window.cancelAnimationFrame(frameId)
  }, [clampedProgress])

  const isOver = consumedKcal > targetKcal
  const isNearLimit = !isOver && ratio >= 0.85

  const statusLabel = isOver
    ? "Over Limit"
    : isNearLimit
      ? "Near Limit"
      : "On Track"

  const strokeColorClass = isOver
    ? "stroke-red-600 dark:stroke-red-500"
    : isNearLimit
      ? "stroke-amber-500 dark:stroke-amber-400"
      : "stroke-green-600 dark:stroke-green-500"

  const accentTextClass = isOver
    ? "text-red-600 dark:text-red-400"
    : isNearLimit
      ? "text-amber-600 dark:text-amber-400"
      : "text-green-600 dark:text-green-400"

  const badgeClass = isOver
    ? "bg-red-500/15 text-red-700 dark:text-red-300"
    : isNearLimit
      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
      : "bg-emerald-500/15 text-green-700 dark:text-green-300"

  const remaining = targetKcal - consumedKcal
  const strokeDashoffset = CIRCUMFERENCE * (1 - animatedProgress)

  return (
    <Card
      data-status={isOver ? "over" : isNearLimit ? "near" : "normal"}
      className="rounded-2xl shadow-sm"
    >
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Flame className={cn("size-4", accentTextClass)} aria-hidden="true" />
          <span>Daily Calories</span>
        </CardTitle>
        <Badge variant="secondary" className={cn("rounded-full", badgeClass)}>
          {statusLabel}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-col items-center justify-center gap-4 pt-2">
        <div className="relative flex size-48 items-center justify-center">
          <svg
            viewBox="0 0 200 200"
            className="size-full -rotate-90"
            role="img"
            aria-label={`Calorie progress: ${consumedKcal} of ${targetKcal} kcal consumed`}
          >
            {/* Background track */}
            <circle
              cx="100"
              cy="100"
              r={RADIUS}
              fill="none"
              strokeWidth="16"
              className="stroke-muted"
            />
            {/* Animated progress arc */}
            <circle
              cx="100"
              cy="100"
              r={RADIUS}
              fill="none"
              strokeWidth="16"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              className={cn(
                "transition-all duration-700 ease-out",
                strokeColorClass
              )}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span
              className={cn(
                "text-3xl font-bold tracking-tight",
                accentTextClass
              )}
            >
              {isOver ? Math.abs(remaining) : remaining}
            </span>
            <span className="text-xs font-medium text-muted-foreground">
              {isOver ? "kcal over" : "kcal remaining"}
            </span>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-3 rounded-xl bg-muted/50 p-3 text-center">
          <div>
            <p className="text-xs text-muted-foreground">Eaten</p>
            <p className="text-base font-bold text-foreground">
              {consumedKcal.toLocaleString()} kcal
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Target</p>
            <p className="text-base font-bold text-foreground">
              {targetKcal.toLocaleString()} kcal
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
