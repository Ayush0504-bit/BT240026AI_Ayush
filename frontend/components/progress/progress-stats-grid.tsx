import { Award, CheckCircle2, Dumbbell, Flame, Trophy } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import type { ProgressResponse } from "@/types"

export interface ProgressStatsGridProps {
  data: ProgressResponse
}

/**
 * Displays 5 summary metric cards: average daily kcal, days on target,
 * current streak, best streak, and workouts completed.
 */
export function ProgressStatsGrid({ data }: ProgressStatsGridProps) {
  const stats = [
    {
      label: "Avg Daily Calories",
      value:
        data.avgDailyKcal > 0
          ? `${data.avgDailyKcal.toLocaleString()} kcal`
          : "—",
      icon: Flame,
      accent: "text-green-600 dark:text-green-400",
    },
    {
      label: "Days on Target",
      value:
        data.totalDays > 0
          ? `${data.daysOnTarget} / ${data.totalDays}`
          : "0 / 0",
      icon: CheckCircle2,
      accent: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Current Streak",
      value: `${data.currentStreak} days`,
      icon: Award,
      accent: "text-amber-500",
    },
    {
      label: "Best Streak",
      value: `${data.bestStreak} days`,
      icon: Trophy,
      accent: "text-amber-600 dark:text-amber-400",
    },
    {
      label: "Workouts Completed",
      value: `${data.workoutsCompleted}`,
      icon: Dumbbell,
      accent: "text-green-600 dark:text-green-400",
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {stats.map((stat) => {
        const Icon = stat.icon
        return (
          <Card key={stat.label} className="rounded-2xl shadow-sm">
            <CardContent className="space-y-1.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {stat.label}
                </p>
                <Icon className={`size-4 shrink-0 ${stat.accent}`} aria-hidden="true" />
              </div>
              <p className="text-xl font-bold tracking-tight text-foreground">
                {stat.value}
              </p>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
