"use client"

import * as React from "react"
import { Lightbulb, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export const DAILY_HEALTH_TIPS: readonly string[] = [
  "Include 20-30g of protein in your breakfast (like eggs, paneer, or moong chilla) to stay full longer.",
  "Drink a glass of water 15 minutes before meals to support hydration and natural portion awareness.",
  "Pair dal with roti or rice and a bowl of curd to balance amino acids, fiber, and gut-friendly probiotics.",
  "Take a brisk 10-minute walk after lunch or dinner to smooth out post-meal energy dips.",
  "Aim for at least two colorful vegetables on your plate at lunch and dinner for micronutrients and fiber.",
  "Sleep 7-8 hours consistently — poor sleep increases hunger hormones and makes cravings harder to manage.",
  "Keep roasted almonds, roasted chana, or fruit visible at your desk to replace impulsive sugary snacks.",
  "Log meals right after eating while portions are fresh in mind for much more accurate calorie tracking.",
  "Progressive overload works best gradually: add 1-2 reps or a small weight bump each week with good form.",
  "Focus on weekly consistency rather than a single perfect day — one higher-calorie meal never breaks a plan.",
]

function getInitialTipIndex(): number {
  const now = new Date()
  const startOfYear = new Date(now.getFullYear(), 0, 0)
  const dayOfYear = Math.floor(
    (now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)
  )
  return dayOfYear % DAILY_HEALTH_TIPS.length
}

/**
 * Displays a daily rotating wellness tip with a button to cycle through all 10 tips.
 */
export function QuickTipCard() {
  const [tipIndex, setTipIndex] = React.useState<number>(getInitialTipIndex)

  function handleNextTip() {
    setTipIndex((prev) => (prev + 1) % DAILY_HEALTH_TIPS.length)
  }

  return (
    <Card className="rounded-2xl border-emerald-500/20 bg-emerald-50/60 shadow-sm dark:bg-emerald-950/30">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Lightbulb
            className="size-4 text-amber-500"
            aria-hidden="true"
          />
          <span>Quick Tip #{tipIndex + 1}</span>
        </CardTitle>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={handleNextTip}
          aria-label="Show next health tip"
          title="Next tip"
          className="rounded-lg"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
        </Button>
      </CardHeader>

      <CardContent>
        <p className="text-sm leading-relaxed text-foreground/90">
          {DAILY_HEALTH_TIPS[tipIndex]}
        </p>
      </CardContent>
    </Card>
  )
}
