"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AlertCircle, RefreshCw, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { MealAnalyzingStep } from "@/components/meal/meal-analyzing-step"
import { MealReviewStep } from "@/components/meal/meal-review-step"
import { MealUploadStep } from "@/components/meal/meal-upload-step"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { api, ApiError, USE_MOCK_API } from "@/lib/api"
import { compressMealImage, validateMealImageFile } from "@/lib/image"
import type { FoodItem, MealType } from "@/types"

type LogMealStage = "upload" | "analyzing" | "review" | "error"

function getDefaultMealTypeByTime(hour = new Date().getHours()): MealType {
  if (hour < 11) return "breakfast"
  if (hour < 15) return "lunch"
  if (hour < 18) return "snack"
  return "dinner"
}

/**
 * End-to-end 3-state meal logging orchestrator:
 * 1) Upload / Camera capture + validation + 1024px compression
 * 2) Animated AI analyzing state
 * 3) Editable review with live macro totals & sticky save bar
 */
export function LogMealFlow() {
  const router = useRouter()
  const queryClient = useQueryClient()

  const [stage, setStage] = React.useState<LogMealStage>("upload")
  const [mealType, setMealType] = React.useState<MealType>(() =>
    getDefaultMealTypeByTime()
  )
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = React.useState<string>("")
  const [serverPhotoUrl, setServerPhotoUrl] = React.useState<string>("")
  const [validationError, setValidationError] = React.useState<string | null>(
    null
  )
  const [isPreparingImage, setIsPreparingImage] = React.useState(false)
  const [items, setItems] = React.useState<FoodItem[]>([])
  const [analyzeError, setAnalyzeError] = React.useState<string | null>(null)

  const foodsQuery = useQuery({
    queryKey: ["foods", "list"],
    queryFn: () => api.foods.searchFoods("", 25),
  })

  const dashboardQuery = useQuery({
    queryKey: ["dashboard", "today"],
    queryFn: () => api.dashboard.getDashboardToday(),
  })

  const analyzeMutation = useMutation({
    mutationFn: (file: File) => api.meals.analyzeMeal(file),
    onSuccess: (result) => {
      setItems(result.items)
      setServerPhotoUrl(result.photoUrl ?? "")
      if (!previewUrl && result.photoUrl) {
        setPreviewUrl(result.photoUrl)
      }
      setStage("review")
    },
    onError: (err) => {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not analyze this meal photo. Please retry."
      setAnalyzeError(message)
      setStage("error")
      toast.error(message)
    },
  })

  const saveMutation = useMutation({
    mutationFn: () =>
      api.meals.createMeal({
        photoUrl: USE_MOCK_API ? previewUrl : serverPhotoUrl,
        mealType,
        items,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "today"] })
      await queryClient.invalidateQueries({ queryKey: ["meals"] })
      toast.success("Meal saved to your daily log!")
      router.push("/dashboard")
    },
    onError: (err) => {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not save meal. Please try again."
      toast.error(message)
    },
  })

  async function handleFilePicked(rawFile: File) {
    const error = validateMealImageFile(rawFile)
    if (error) {
      setValidationError(error)
      toast.error(error)
      return
    }

    setValidationError(null)
    setIsPreparingImage(true)
    try {
      const compressed = await compressMealImage(rawFile, 1024)
      setSelectedFile(compressed.file)
      setPreviewUrl(compressed.previewUrl)
    } catch {
      setSelectedFile(rawFile)
      setPreviewUrl("")
    } finally {
      setIsPreparingImage(false)
    }
  }

  function handleResetToUpload() {
    setSelectedFile(null)
    setPreviewUrl("")
    setServerPhotoUrl("")
    setValidationError(null)
    setAnalyzeError(null)
    setItems([])
    setStage("upload")
  }

  function handleAnalyze() {
    if (!selectedFile) return
    setAnalyzeError(null)
    setStage("analyzing")
    analyzeMutation.mutate(selectedFile)
  }

  if (foodsQuery.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading meal logger">
        <Skeleton className="h-9 w-48 rounded-lg" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    )
  }

  if (foodsQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg rounded-2xl border-destructive/30 shadow-sm">
        <CardHeader className="items-center text-center pt-8">
          <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
            <AlertCircle className="size-6" aria-hidden="true" />
          </div>
          <CardTitle>Unable to load food nutrition database</CardTitle>
          <CardDescription>
            {foodsQuery.error instanceof Error
              ? foodsQuery.error.message
              : "Please check your connection and retry."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center pb-8">
          <Button
            type="button"
            onClick={() => void foodsQuery.refetch()}
            className="rounded-xl bg-green-600 text-white hover:bg-green-700"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const remainingTodayKcal = dashboardQuery.data?.remainingKcal ?? 2000

  return (
    <section aria-labelledby="log-meal-heading" className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1
          id="log-meal-heading"
          className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Log Meal
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Photograph your plate to estimate calories and macros, review the
          items, and save to today&apos;s log.
        </p>
      </div>

      {stage === "upload" && (
        <MealUploadStep
          selectedFile={selectedFile}
          previewUrl={previewUrl}
          mealType={mealType}
          validationError={validationError}
          isPreparingImage={isPreparingImage}
          onMealTypeChange={setMealType}
          onFilePicked={(file) => void handleFilePicked(file)}
          onRemoveImage={handleResetToUpload}
          onAnalyze={handleAnalyze}
        />
      )}

      {stage === "analyzing" && (
        <MealAnalyzingStep
          previewUrl={previewUrl}
          fileName={selectedFile?.name ?? "meal.jpg"}
        />
      )}

      {stage === "error" && (
        <Card className="rounded-2xl border-destructive/30 shadow-sm">
          <CardHeader className="items-center text-center pt-8">
            <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
              <AlertCircle className="size-6" aria-hidden="true" />
            </div>
            <CardTitle>Analysis failed</CardTitle>
            <CardDescription>
              {analyzeError ?? "Something went wrong while analyzing your photo."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap justify-center gap-3 pb-8">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetToUpload}
              className="rounded-xl"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              <span>Choose another photo</span>
            </Button>
            <Button
              type="button"
              onClick={handleAnalyze}
              className="rounded-xl bg-green-600 text-white hover:bg-green-700"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {stage === "review" && (
        <MealReviewStep
          previewUrl={previewUrl}
          mealType={mealType}
          items={items}
          foods={foodsQuery.data ?? []}
          remainingTodayKcal={remainingTodayKcal}
          isSaving={saveMutation.isPending}
          onItemsChange={setItems}
          onSave={() => saveMutation.mutate()}
          onDiscard={handleResetToUpload}
        />
      )}
    </section>
  )
}
