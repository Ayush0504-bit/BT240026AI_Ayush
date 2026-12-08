"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AlertCircle, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { AddWeightDialog } from "@/components/progress/add-weight-dialog"
import { CaloriesChartCard } from "@/components/progress/calories-chart-card"
import { MacroSplitCard } from "@/components/progress/macro-split-card"
import { ProgressSkeleton } from "@/components/progress/progress-skeleton"
import { ProgressStatsGrid } from "@/components/progress/progress-stats-grid"
import { WeeklySummaryCard } from "@/components/progress/weekly-summary-card"
import { WeightChartCard } from "@/components/progress/weight-chart-card"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, ApiError } from "@/lib/api"
import type { AddWeightInput, ProgressRange } from "@/types"

/**
 * Progress analytics page (/progress):
 * - 7d / 30d / 90d range tabs
 * - 5 stat cards + Weekly summary card with Copy button
 * - Weight trend Recharts LineChart + Add weight dialog
 * - Daily calories BarChart (amber over target) & Macro split donut chart
 */
export function ProgressView() {
  const queryClient = useQueryClient()
  const [range, setRange] = React.useState<ProgressRange>("30d")
  const [isAddWeightOpen, setIsAddWeightOpen] = React.useState(false)

  const progressQuery = useQuery({
    queryKey: ["progress", range],
    queryFn: () => api.progress.getProgress(range),
  })

  const addWeightMutation = useMutation({
    mutationFn: (input: AddWeightInput) => api.progress.addWeight(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["progress"] })
      setIsAddWeightOpen(false)
      toast.success("Weight check-in saved!")
    },
    onError: (err) => {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not save weight check-in. Please try again."
      toast.error(message)
    },
  })

  return (
    <section aria-labelledby="progress-heading" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1
            id="progress-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Progress
          </h1>
          <p className="text-sm text-muted-foreground">
            Track body weight trends, calorie consistency, and macro averages.
          </p>
        </div>

        <Tabs
          value={range}
          onValueChange={(value) => setRange(value as ProgressRange)}
        >
          <TabsList>
            <TabsTrigger value="7d">7 days</TabsTrigger>
            <TabsTrigger value="30d">30 days</TabsTrigger>
            <TabsTrigger value="90d">90 days</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {progressQuery.isLoading ? (
        <ProgressSkeleton />
      ) : progressQuery.isError || !progressQuery.data ? (
        <Card className="mx-auto max-w-lg rounded-2xl border-destructive/30 shadow-sm">
          <CardHeader className="items-center pt-8 text-center">
            <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
              <AlertCircle className="size-6" aria-hidden="true" />
            </div>
            <CardTitle>Unable to load progress data</CardTitle>
            <CardDescription>
              {progressQuery.error instanceof Error
                ? progressQuery.error.message
                : "Something went wrong loading your charts."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center pb-8">
            <Button
              type="button"
              onClick={() => void progressQuery.refetch()}
              className="rounded-xl bg-green-600 text-white hover:bg-green-700"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <ProgressStatsGrid data={progressQuery.data} />

          <WeeklySummaryCard summary={progressQuery.data.weeklySummary} />

          <WeightChartCard
            entries={progressQuery.data.weightEntries}
            currentWeightKg={progressQuery.data.currentWeightKg}
            goalWeightKg={progressQuery.data.goalWeightKg}
            weightChangeKg={progressQuery.data.weightChangeKg}
            onOpenAddWeight={() => setIsAddWeightOpen(true)}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <CaloriesChartCard data={progressQuery.data.calorieHistory} />
            <MacroSplitCard averages={progressQuery.data.macroAverages} />
          </div>

          <AddWeightDialog
            open={isAddWeightOpen}
            defaultWeightKg={progressQuery.data.currentWeightKg}
            isSaving={addWeightMutation.isPending}
            onOpenChange={setIsAddWeightOpen}
            onSubmitWeight={(values) => addWeightMutation.mutate(values)}
          />
        </div>
      )}
    </section>
  )
}
