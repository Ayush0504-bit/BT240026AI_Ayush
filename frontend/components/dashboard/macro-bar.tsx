import { cn } from "cn"

export interface MacroBarProps {
  label: string
  consumed: number
  target: number
  /** Tailwind background class for the fill bar when on track */
  accentClass?: string
}

/**
 * Horizontal progress bar displaying grams eaten vs. daily target for a macronutrient.
 */
export function MacroBar({
  label,
  consumed,
  target,
  accentClass = "bg-green-600 dark:bg-green-500",
}: MacroBarProps) {
  const safeTarget = Math.max(1, target)
  const percent = Math.round((consumed / safeTarget) * 100)
  const widthPercent = Math.min(100, Math.max(0, percent))

  const isOver = consumed > target
  const isNear = !isOver && percent >= 90

  const barColor = isOver
    ? "bg-red-600 dark:bg-red-500"
    : isNear
      ? "bg-amber-500 dark:bg-amber-400"
      : accentClass

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-xs font-medium text-muted-foreground">
          <strong className="font-semibold text-foreground">{consumed}g</strong>{" "}
          / {target}g ({percent}%)
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={`${label} progress`}
        aria-valuenow={Math.round(consumed)}
        aria-valuemin={0}
        aria-valuemax={Math.round(target)}
        className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500 ease-out",
            barColor
          )}
          style={{ width: `${widthPercent}%` }}
        />
      </div>
    </div>
  )
}
