"use client"

import { Droplets, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

export interface WaterTrackerProps {
  waterMl: number
  waterTargetMl: number
  onAddWater: (ml: number) => void
  isPending?: boolean
}

const ML_PER_GLASS = 250

/**
 * Hydration card with glasses + ml progress and instant +250 ml / +500 ml quick buttons.
 */
export function WaterTracker({
  waterMl,
  waterTargetMl,
  onAddWater,
  isPending = false,
}: WaterTrackerProps) {
  const safeTarget = Math.max(1, waterTargetMl)
  const percent = Math.min(100, Math.round((waterMl / safeTarget) * 100))
  const glassesDrunk = Math.round((waterMl / ML_PER_GLASS) * 10) / 10
  const targetGlasses = Math.round(waterTargetMl / ML_PER_GLASS)

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Droplets
              className="size-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>Water Intake</span>
          </CardTitle>
          <span className="text-xs font-semibold text-green-600 dark:text-green-400">
            {percent}%
          </span>
        </div>
        <CardDescription>
          {glassesDrunk} / {targetGlasses} glasses ({waterMl.toLocaleString()} /{" "}
          {waterTargetMl.toLocaleString()} ml)
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <Progress
          value={percent}
          aria-label={`Water intake: ${waterMl} of ${waterTargetMl} ml`}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => onAddWater(250)}
            className="rounded-xl"
          >
            <Plus className="size-4 text-green-600 dark:text-green-400" aria-hidden="true" />
            <span>+250 ml</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => onAddWater(500)}
            className="rounded-xl"
          >
            <Plus className="size-4 text-green-600 dark:text-green-400" aria-hidden="true" />
            <span>+500 ml</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
