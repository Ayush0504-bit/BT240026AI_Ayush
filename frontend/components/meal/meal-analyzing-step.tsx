"use client"

import * as React from "react"
import { Loader2, Sparkles } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

const ANALYZING_MESSAGES = [
  "Identifying foods...",
  "Estimating portions...",
  "Looking up nutrition...",
] as const

export interface MealAnalyzingStepProps {
  previewUrl: string
  fileName: string
}

/**
 * STATE 2 of /log-meal:
 * Animated loading screen displaying the uploaded photo and rotating AI messages.
 */
export function MealAnalyzingStep({
  previewUrl,
  fileName,
}: MealAnalyzingStepProps) {
  const [messageIndex, setMessageIndex] = React.useState(0)

  React.useEffect(() => {
    const interval = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % ANALYZING_MESSAGES.length)
    }, 650)

    return () => window.clearInterval(interval)
  }, [])

  return (
    <Card
      className="rounded-2xl shadow-sm"
      aria-busy="true"
      aria-label="Analyzing meal photo"
    >
      <CardContent className="flex flex-col items-center gap-6 p-6 text-center sm:p-10">
        {previewUrl && (
          <div className="relative h-48 w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={`Analyzing ${fileName}`}
              className="size-full object-cover opacity-80"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-[1px]">
              <div className="flex size-14 items-center justify-center rounded-full bg-green-600 text-white shadow-lg">
                <Loader2 className="size-7 animate-spin" aria-hidden="true" />
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-green-700 dark:text-green-300">
            <Sparkles className="size-3.5 animate-pulse" aria-hidden="true" />
            <span>FitCoach Vision AI</span>
          </div>
          <h2 className="text-xl font-bold text-foreground">
            {ANALYZING_MESSAGES[messageIndex]}
          </h2>
          <p className="text-sm text-muted-foreground">
            Breaking down ingredients and portion sizes from your photo.
          </p>
        </div>

        <div className="w-full max-w-md space-y-2.5 pt-2">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      </CardContent>
    </Card>
  )
}
