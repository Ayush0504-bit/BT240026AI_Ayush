import { AlertTriangle, Flame } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { ComputedNutritionTargets } from "@/lib/nutrition"

export interface TargetPreviewCardProps {
  targets: ComputedNutritionTargets
  floorApplied: boolean
  floorKcal: number
}

/**
 * Live preview card displaying recalculated daily calories and macros
 * whenever the user edits measurements, activity level, or fitness goal.
 */
export function TargetPreviewCard({
  targets,
  floorApplied,
  floorKcal,
}: TargetPreviewCardProps) {
  return (
    <Card className="rounded-2xl border-green-600/25 bg-emerald-50/60 shadow-sm dark:bg-emerald-950/30">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Flame
              className="size-4 text-green-600 dark:text-green-400"
              aria-hidden="true"
            />
            <span>New daily targets</span>
          </CardTitle>
          <CardDescription>
            Live preview (BMR {targets.bmr} • TDEE {targets.tdee} kcal)
          </CardDescription>
        </div>

        {floorApplied && (
          <Badge
            variant="secondary"
            className="gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300"
          >
            <AlertTriangle className="size-3" aria-hidden="true" />
            <span>{floorKcal} kcal floor</span>
          </Badge>
        )}
      </CardHeader>

      <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-card p-3 shadow-xs">
          <p className="text-xs text-muted-foreground">Calories</p>
          <p className="text-lg font-bold text-green-600 dark:text-green-400">
            {targets.targetKcal} kcal
          </p>
        </div>
        <div className="rounded-xl bg-card p-3 shadow-xs">
          <p className="text-xs text-muted-foreground">Protein</p>
          <p className="text-lg font-bold text-foreground">
            {targets.protein}g
          </p>
        </div>
        <div className="rounded-xl bg-card p-3 shadow-xs">
          <p className="text-xs text-muted-foreground">Carbs</p>
          <p className="text-lg font-bold text-foreground">{targets.carbs}g</p>
        </div>
        <div className="rounded-xl bg-card p-3 shadow-xs">
          <p className="text-xs text-muted-foreground">Fat</p>
          <p className="text-lg font-bold text-foreground">{targets.fat}g</p>
        </div>
      </CardContent>
    </Card>
  )
}
