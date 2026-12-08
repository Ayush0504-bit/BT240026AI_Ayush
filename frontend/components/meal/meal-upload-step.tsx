"use client"

import * as React from "react"
import {
  AlertCircle,
  Camera,
  ImagePlus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import type { MealType } from "@/types"

const MEAL_TYPE_OPTIONS: Array<{ value: MealType; label: string }> = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "snack", label: "Snack" },
  { value: "dinner", label: "Dinner" },
]

export interface MealUploadStepProps {
  selectedFile: File | null
  previewUrl: string
  mealType: MealType
  validationError: string | null
  isPreparingImage: boolean
  onMealTypeChange: (mealType: MealType) => void
  onFilePicked: (file: File) => void
  onRemoveImage: () => void
  onAnalyze: () => void
}

/**
 * STATE 1 of /log-meal:
 * Drag-and-drop zone + camera/gallery picker, file validation feedback,
 * image preview with Remove/Retake, meal type selector, and Analyze CTA.
 */
export function MealUploadStep({
  selectedFile,
  previewUrl,
  mealType,
  validationError,
  isPreparingImage,
  onMealTypeChange,
  onFilePicked,
  onRemoveImage,
  onAnalyze,
}: MealUploadStepProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = React.useState(false)

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) {
      onFilePicked(file)
    }
    // Reset input value so picking the same file again still triggers onChange
    e.target.value = ""
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      onFilePicked(file)
    }
  }

  function openPicker() {
    fileInputRef.current?.click()
  }

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl font-bold">
          Upload or snap your meal
        </CardTitle>
        <CardDescription>
          Take a photo or choose a JPG, PNG, or WEBP image (under 5 MB). Images
          are resized to 1024px before analysis.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Hidden file input supporting mobile rear camera capture */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Meal photo file input"
          onChange={handleInputChange}
          className="sr-only"
        />

        {!selectedFile ? (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors",
              isDragging
                ? "border-green-600 bg-emerald-50/70 dark:bg-emerald-950/35"
                : "border-border bg-muted/25 hover:border-green-600/50"
            )}
          >
            <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-green-600 dark:text-green-400">
              <ImagePlus className="size-7" aria-hidden="true" />
            </div>

            <p className="text-base font-semibold text-foreground">
              Drag and drop a meal photo here
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              JPG, PNG, or WEBP • Maximum 5 MB
            </p>

            <Button
              type="button"
              onClick={openPicker}
              disabled={isPreparingImage}
              className="mt-5 h-11 rounded-xl bg-green-600 px-5 font-semibold text-white hover:bg-green-700"
            >
              <Camera className="size-4" aria-hidden="true" />
              <span>Take photo / Choose from gallery</span>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-muted/40">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Selected meal preview"
                  className="max-h-80 w-full object-contain bg-black/5 dark:bg-black/30"
                />
              ) : (
                <div className="flex h-48 items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Upload className="size-5" aria-hidden="true" />
                  <span>{selectedFile.name}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="truncate font-medium text-foreground">
                {selectedFile.name} ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={openPicker}
                  className="rounded-xl"
                >
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  <span>Retake</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRemoveImage}
                  className="rounded-xl text-destructive hover:text-destructive"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </Button>
              </div>
            </div>
          </div>
        )}

        {validationError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
          >
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Meal type selector */}
        <div className="space-y-2.5">
          <Label>Meal Type</Label>
          <div
            role="radiogroup"
            aria-label="Meal type"
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
          >
            {MEAL_TYPE_OPTIONS.map((option) => {
              const selected = mealType === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onMealTypeChange(option.value)}
                  className={cn(
                    "flex h-10 items-center justify-center rounded-xl border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-green-600 bg-green-600 text-white shadow-xs"
                      : "border-border bg-card text-foreground hover:bg-muted"
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>

        <Button
          type="button"
          disabled={!selectedFile || isPreparingImage}
          onClick={onAnalyze}
          className="h-11 w-full rounded-xl bg-green-600 text-base font-semibold text-white hover:bg-green-700"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          <span>{isPreparingImage ? "Preparing photo..." : "Analyze meal"}</span>
        </Button>
      </CardContent>
    </Card>
  )
}
