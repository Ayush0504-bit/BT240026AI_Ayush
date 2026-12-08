"use client"

import * as React from "react"
import { Check, Plus, Sparkles, X } from "lucide-react"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type {
  DietType,
  EquipmentType,
  GeneratePlanInput,
  Profile,
} from "@/types"

const DIET_OPTIONS: Array<{ value: DietType; label: string }> = [
  { value: "vegetarian", label: "Vegetarian" },
  { value: "non_veg", label: "Non-Veg" },
  { value: "vegan", label: "Vegan" },
  { value: "eggetarian", label: "Eggetarian" },
]

const EQUIPMENT_OPTIONS: Array<{ value: EquipmentType; label: string }> = [
  { value: "none", label: "No equipment" },
  { value: "home", label: "Home dumbbells" },
  { value: "gym", label: "Full gym" },
]

const CUISINE_OPTIONS = [
  "Indian & Global",
  "North Indian",
  "South Indian",
  "Mediterranean",
]

const COMMON_ALLERGIES = ["Dairy", "Peanuts", "Gluten", "Soy", "Eggs"]

export interface GeneratePlanDialogProps {
  open: boolean
  profile: Profile | null | undefined
  onOpenChange: (open: boolean) => void
  onGenerate: (input: GeneratePlanInput) => void
}

function GeneratePlanDialogBody({
  profile,
  onGenerate,
}: {
  profile: Profile | null | undefined
  onGenerate: (input: GeneratePlanInput) => void
}) {
  const [dietType, setDietType] = React.useState<DietType>(
    profile?.dietType ?? "non_veg"
  )
  const [allergies, setAllergies] = React.useState<string[]>(
    profile?.allergies ?? []
  )
  const [customAllergy, setCustomAllergy] = React.useState("")
  const [cuisine, setCuisine] = React.useState("Indian & Global")
  const [workoutDaysPerWeek, setWorkoutDaysPerWeek] = React.useState(5)
  const [equipment, setEquipment] = React.useState<EquipmentType>("home")

  function toggleAllergy(item: string) {
    setAllergies((prev) => {
      const exists = prev.some((a) => a.toLowerCase() === item.toLowerCase())
      return exists
        ? prev.filter((a) => a.toLowerCase() !== item.toLowerCase())
        : [...prev, item]
    })
  }

  function handleAddCustomAllergy() {
    const trimmed = customAllergy.trim()
    if (!trimmed) return
    if (!allergies.some((a) => a.toLowerCase() === trimmed.toLowerCase())) {
      setAllergies((prev) => [...prev, trimmed])
    }
    setCustomAllergy("")
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-xl font-bold">
          <Sparkles className="size-5 text-green-600 dark:text-green-400" aria-hidden="true" />
          <span>Confirm Plan Preferences</span>
        </DialogTitle>
        <DialogDescription>
          Prefilled from your profile. Adjust diet, allergies, workout days, or
          equipment before generating your 7-day plan.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label>Diet Type</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DIET_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setDietType(option.value)}
                className={cn(
                  "h-9 rounded-xl border text-xs font-medium transition-colors",
                  dietType === option.value
                    ? "border-green-600 bg-green-600 text-white"
                    : "border-border bg-card text-foreground hover:bg-muted"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Allergies</Label>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_ALLERGIES.map((item) => {
              const active = allergies.some(
                (a) => a.toLowerCase() === item.toLowerCase()
              )
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleAllergy(item)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    active
                      ? "border-green-600 bg-green-600 text-white"
                      : "border-border bg-card text-foreground hover:bg-muted"
                  )}
                >
                  {active && <Check className="size-3" aria-hidden="true" />}
                  <span>{item}</span>
                </button>
              )
            })}
          </div>
          <div className="flex gap-2">
            <Input
              type="text"
              value={customAllergy}
              onChange={(e) => setCustomAllergy(e.target.value)}
              placeholder="Add another allergy"
              aria-label="Add custom allergy"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddCustomAllergy}
              className="rounded-xl"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Add</span>
            </Button>
          </div>
          {allergies.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {allergies.map((item) => (
                <Badge key={item} variant="secondary" className="gap-1 rounded-full">
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() => toggleAllergy(item)}
                    aria-label={`Remove ${item}`}
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="plan-cuisine">Cuisine Preference (optional)</Label>
            <select
              id="plan-cuisine"
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {CUISINE_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label>Workout Days / Week ({workoutDaysPerWeek})</Label>
            <div className="grid grid-cols-5 gap-1.5">
              {[2, 3, 4, 5, 6].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setWorkoutDaysPerWeek(days)}
                  className={cn(
                    "h-9 rounded-xl border text-xs font-semibold transition-colors",
                    workoutDaysPerWeek === days
                      ? "border-green-600 bg-green-600 text-white"
                      : "border-border bg-card text-foreground hover:bg-muted"
                  )}
                >
                  {days}d
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Equipment</Label>
          <div className="grid grid-cols-3 gap-2">
            {EQUIPMENT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setEquipment(opt.value)}
                className={cn(
                  "h-9 rounded-xl border text-xs font-medium transition-colors",
                  equipment === opt.value
                    ? "border-green-600 bg-green-600 text-white"
                    : "border-border bg-card text-foreground hover:bg-muted"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <DialogFooter showCloseButton>
        <Button
          type="button"
          onClick={() =>
            onGenerate({
              dietType,
              allergies,
              cuisine,
              workoutDaysPerWeek,
              equipment,
            })
          }
          className="rounded-xl bg-green-600 text-white hover:bg-green-700"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          <span>Build 7-day plan</span>
        </Button>
      </DialogFooter>
    </>
  )
}

/**
 * Modal for confirming weekly plan preferences before calling generatePlan.
 */
export function GeneratePlanDialog({
  open,
  profile,
  onOpenChange,
  onGenerate,
}: GeneratePlanDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <GeneratePlanDialogBody
          key={`${profile?.updatedAt ?? "default"}-${open ? "open" : "closed"}`}
          profile={profile}
          onGenerate={onGenerate}
        />
      </DialogContent>
    </Dialog>
  )
}
