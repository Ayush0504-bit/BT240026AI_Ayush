"use client"

import * as React from "react"
import { Check, Copy, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export interface WeeklySummaryCardProps {
  summary: string
}

/**
 * Displays an auto-generated natural-language progress summary with a
 * working "Copy summary" button.
 */
export function WeeklySummaryCard({ summary }: WeeklySummaryCardProps) {
  const [copied, setCopied] = React.useState(false)

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary)
      }
      setCopied(true)
      toast.success("Summary copied to clipboard")
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Unable to copy summary")
    }
  }

  return (
    <Card className="rounded-2xl border-emerald-500/20 bg-emerald-50/60 shadow-sm dark:bg-emerald-950/30">
      <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Sparkles
            className="size-4 text-green-600 dark:text-green-400"
            aria-hidden="true"
          />
          <span>Weekly Summary</span>
        </CardTitle>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleCopy()}
          className="rounded-xl"
        >
          {copied ? (
            <>
              <Check className="size-3.5 text-green-600" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="size-3.5" aria-hidden="true" />
              <span>Copy summary</span>
            </>
          )}
        </Button>
      </CardHeader>

      <CardContent>
        <p className="text-sm leading-relaxed text-foreground/90">{summary}</p>
      </CardContent>
    </Card>
  )
}
