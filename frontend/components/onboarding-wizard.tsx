"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Flame,
  Info,
  Leaf,
  Loader2,
  Plus,
  Scale,
  TrendingDown,
  Utensils,
  X,
} from "lucide-react"
import { useForm, useWatch, type Path } from "react-hook-form"
import { toast } from "sonner"
import { cn } from "cn"
import { useAuth } from "@/components/auth-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { ApiError, api } from "@/lib/api"
import { ACTIVITY_FACTORS, computeNutritionTargets } from "@/lib/nutrition"
import {
  profileInputSchema,
  type ActivityLevel,
  type DietType,
  type FitnessGoal,
  type Gender,
  type ProfileInput,
} from "@/types"

const STEP_TITLES = [
  "Basics",
  "Fitness Goal",
  "Activity Level",
  "Diet & Allergies",
  "Review & Targets",
] as const

const STEP_FIELDS: Path<ProfileInput>[][] = [
  ["age", "gender", "heightCm", "weightKg"],
  ["goal"],
  ["activityLevel"],
  ["dietType", "allergies"],
  [],
]

const GENDER_OPTIONS: Array<{ value: Gender; label: string }> = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
]

const GOAL_OPTIONS: Array<{
  value: FitnessGoal
  label: string
  description: string
  offsetText: string
  icon: typeof TrendingDown
}> = [
  {
    value: "lose",
    label: "Lose weight",
    description: "Steady calorie deficit while keeping protein high to protect muscle.",
    offsetText: "-450 kcal / day",
    icon: TrendingDown,
  },
  {
    value: "maintain",
    label: "Maintain",
    description: "Match your daily energy expenditure for consistent energy and habits.",
    offsetText: "0 kcal offset",
    icon: Scale,
  },
  {
    value: "gain",
    label: "Gain muscle",
    description: "Lean calorie surplus to support strength training and recovery.",
    offsetText: "+300 kcal / day",
    icon: Dumbbell,
  },
]

const ACTIVITY_OPTIONS: Array<{
  value: ActivityLevel
  label: string
  description: string
}> = [
  {
    value: "sedentary",
    label: "Sedentary",
    description: "Desk job with mostly sitting and little planned exercise.",
  },
  {
    value: "light",
    label: "Lightly active",
    description: "Light daily walks or 1 to 3 gentle workouts each week.",
  },
  {
    value: "moderate",
    label: "Moderately active",
    description: "Structured workouts or sports 3 to 5 days per week.",
  },
  {
    value: "active",
    label: "Very active",
    description: "Intense training sessions 6 to 7 days per week.",
  },
  {
    value: "very_active",
    label: "Extra active",
    description: "Physically demanding job or twice-daily athletic training.",
  },
]

const DIET_OPTIONS: Array<{
  value: DietType
  label: string
  description: string
}> = [
  {
    value: "vegetarian",
    label: "Vegetarian",
    description: "Plant foods and dairy (no meat, fish, or eggs).",
  },
  {
    value: "non_veg",
    label: "Non-Veg",
    description: "Includes chicken, fish, eggs, dairy, and plant foods.",
  },
  {
    value: "vegan",
    label: "Vegan",
    description: "100% plant-based meals with zero animal products.",
  },
  {
    value: "eggetarian",
    label: "Eggetarian",
    description: "Vegetarian meals plus whole eggs and egg whites.",
  },
]

const COMMON_ALLERGIES = [
  "Dairy",
  "Peanuts",
  "Tree Nuts",
  "Gluten",
  "Soy",
  "Eggs",
  "Shellfish",
  "Sesame",
]

/**
 * 5-step onboarding wizard that validates each step and computes daily
 * calorie and macro targets using /lib/nutrition.ts before saving.
 */
export function OnboardingWizard() {
  const router = useRouter()
  const { refreshUser } = useAuth()
  const [step, setStep] = React.useState(0)
  const [customAllergy, setCustomAllergy] = React.useState("")
  const [isSaving, setIsSaving] = React.useState(false)

  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileInputSchema),
    mode: "onTouched",
    defaultValues: {
      age: 24,
      gender: "male",
      heightCm: 175,
      weightKg: 72,
      activityLevel: "moderate",
      goal: "lose",
      dietType: "non_veg",
      allergies: [],
    },
  })

  const watchedValues = useWatch({ control: form.control })
  const allergies = watchedValues.allergies ?? []
  const activityLevel = watchedValues.activityLevel ?? "moderate"
  const progressPercent = ((step + 1) / STEP_TITLES.length) * 100

  async function handleNext() {
    const fields = STEP_FIELDS[step]
    const isStepValid =
      fields.length === 0 ? true : await form.trigger(fields, { shouldFocus: true })

    if (!isStepValid) {
      return
    }
    setStep((prev) => Math.min(STEP_TITLES.length - 1, prev + 1))
  }

  function handleBack() {
    setStep((prev) => Math.max(0, prev - 1))
  }

  function toggleAllergy(item: string) {
    const current = form.getValues("allergies")
    const exists = current.some(
      (existing) => existing.toLowerCase() === item.toLowerCase()
    )
    const next = exists
      ? current.filter((existing) => existing.toLowerCase() !== item.toLowerCase())
      : [...current, item]
    form.setValue("allergies", next, { shouldValidate: true })
  }

  function handleAddCustomAllergy() {
    const trimmed = customAllergy.trim()
    if (!trimmed) return

    const current = form.getValues("allergies")
    const exists = current.some(
      (item) => item.toLowerCase() === trimmed.toLowerCase()
    )
    if (!exists) {
      form.setValue("allergies", [...current, trimmed], { shouldValidate: true })
    }
    setCustomAllergy("")
  }

  async function handleFinish(values: ProfileInput) {
    setIsSaving(true)
    try {
      await api.profile.updateProfile(values)
      await refreshUser()
      toast.success("Profile saved! Your daily targets are ready.")
      router.push("/dashboard")
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not save your profile. Please try again."
      toast.error(message)
    } finally {
      setIsSaving(false)
    }
  }

  const liveTargets = React.useMemo(() => {
    const safeAge =
      typeof watchedValues.age === "number" && Number.isFinite(watchedValues.age)
        ? watchedValues.age
        : 25
    const safeHeight =
      typeof watchedValues.heightCm === "number" &&
      Number.isFinite(watchedValues.heightCm)
        ? watchedValues.heightCm
        : 170
    const safeWeight =
      typeof watchedValues.weightKg === "number" &&
      Number.isFinite(watchedValues.weightKg)
        ? watchedValues.weightKg
        : 70

    return computeNutritionTargets({
      age: safeAge,
      gender: watchedValues.gender ?? "male",
      heightCm: safeHeight,
      weightKg: safeWeight,
      activityLevel: watchedValues.activityLevel ?? "moderate",
      goal: watchedValues.goal ?? "lose",
    })
  }, [watchedValues])

  return (
    <Card className="mx-auto w-full max-w-2xl rounded-2xl shadow-sm">
      <CardHeader className="space-y-4 border-b border-border pb-6">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <span>
            Step {step + 1} of {STEP_TITLES.length}
          </span>
          <span className="text-green-600 dark:text-green-400">
            {STEP_TITLES[step]}
          </span>
        </div>

        <Progress
          value={progressPercent}
          aria-label={`Onboarding progress: step ${step + 1} of ${STEP_TITLES.length}`}
        />

        <div>
          <CardTitle className="text-xl font-bold sm:text-2xl">
            {step === 0 && "Tell us your basics"}
            {step === 1 && "What is your primary fitness goal?"}
            {step === 2 && "How active is your typical week?"}
            {step === 3 && "Diet preference & allergies"}
            {step === 4 && "Review your profile & daily targets"}
          </CardTitle>
          <CardDescription className="mt-1">
            {step === 0 &&
              "We use these measurements for the Mifflin-St Jeor calorie formula."}
            {step === 1 &&
              "Choose the direction that best matches your next 8 to 12 weeks."}
            {step === 2 &&
              "Select your usual weekly movement so we can estimate maintenance calories."}
            {step === 3 &&
              "FitCoach tailors meal suggestions and avoids foods you cannot eat."}
            {step === 4 &&
              "Confirm your details below, then save to unlock your personalized dashboard."}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        <Form {...form}>
          <form
            onSubmit={(event) => {
              if (step < STEP_TITLES.length - 1) {
                event.preventDefault()
                return
              }
              void form.handleSubmit(handleFinish)(event)
            }}
            noValidate
            className="space-y-6"
          >
            {/* STEP 1: BASICS */}
            {step === 0 && (
              <div className="space-y-5">
                <FormField
                  control={form.control}
                  name="gender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gender (used for BMR &amp; calorie floor)</FormLabel>
                      <div
                        role="radiogroup"
                        aria-label="Gender"
                        className="grid grid-cols-3 gap-3"
                      >
                        {GENDER_OPTIONS.map((option) => {
                          const selected = field.value === option.value
                          return (
                            <button
                              key={option.value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() =>
                                field.onChange(option.value)
                              }
                              className={cn(
                                "flex h-11 items-center justify-center rounded-xl border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                selected
                                  ? "border-green-600 bg-emerald-50 text-green-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "border-border bg-card text-foreground hover:bg-muted"
                              )}
                            >
                              {option.label}
                            </button>
                          )
                        })}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid gap-4 sm:grid-cols-3">
                  <FormField
                    control={form.control}
                    name="age"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Age (years)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            inputMode="numeric"
                            min={13}
                            max={100}
                            value={Number.isNaN(field.value) ? "" : field.value ?? ""}
                            onChange={(e) => {
                              const val = e.target.value
                              field.onChange(val === "" ? Number.NaN : Number(val))
                            }}
                            onBlur={field.onBlur}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="heightCm"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Height (cm)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            inputMode="decimal"
                            min={100}
                            max={250}
                            value={Number.isNaN(field.value) ? "" : field.value ?? ""}
                            onChange={(e) => {
                              const val = e.target.value
                              field.onChange(val === "" ? Number.NaN : Number(val))
                            }}
                            onBlur={field.onBlur}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="weightKg"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Weight (kg)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            inputMode="decimal"
                            step="0.5"
                            min={30}
                            max={300}
                            value={Number.isNaN(field.value) ? "" : field.value ?? ""}
                            onChange={(e) => {
                              const val = e.target.value
                              field.onChange(val === "" ? Number.NaN : Number(val))
                            }}
                            onBlur={field.onBlur}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            )}

            {/* STEP 2: GOAL */}
            {step === 1 && (
              <FormField
                control={form.control}
                name="goal"
                render={({ field }) => (
                  <FormItem>
                    <div
                      role="radiogroup"
                      aria-label="Fitness goal"
                      className="grid gap-3 sm:grid-cols-3"
                    >
                      {GOAL_OPTIONS.map((option) => {
                        const Icon = option.icon
                        const selected = field.value === option.value

                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => field.onChange(option.value)}
                            className={cn(
                              "flex flex-col items-start gap-3 rounded-2xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              selected
                                ? "border-green-600 bg-emerald-50/80 shadow-sm dark:bg-emerald-950/50"
                                : "border-border bg-card hover:bg-muted/60"
                            )}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span
                                className={cn(
                                  "flex size-10 items-center justify-center rounded-xl",
                                  selected
                                    ? "bg-green-600 text-white"
                                    : "bg-muted text-muted-foreground"
                                )}
                              >
                                <Icon className="size-5" aria-hidden="true" />
                              </span>
                              <Badge variant="secondary" className="text-[11px]">
                                {option.offsetText}
                              </Badge>
                            </div>
                            <div className="space-y-1">
                              <p className="font-semibold text-foreground">
                                {option.label}
                              </p>
                              <p className="text-xs leading-relaxed text-muted-foreground">
                                {option.description}
                              </p>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* STEP 3: ACTIVITY LEVEL */}
            {step === 2 && (
              <FormField
                control={form.control}
                name="activityLevel"
                render={({ field }) => (
                  <FormItem>
                    <div
                      role="radiogroup"
                      aria-label="Activity level"
                      className="space-y-2.5"
                    >
                      {ACTIVITY_OPTIONS.map((option) => {
                        const selected = field.value === option.value
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => field.onChange(option.value)}
                            className={cn(
                              "flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              selected
                                ? "border-green-600 bg-emerald-50/80 dark:bg-emerald-950/50"
                                : "border-border bg-card hover:bg-muted/60"
                            )}
                          >
                            <div className="space-y-0.5">
                              <p className="text-sm font-semibold text-foreground">
                                {option.label}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {option.description}
                              </p>
                            </div>
                            <Badge
                              variant={selected ? "default" : "secondary"}
                              className={cn(
                                "shrink-0",
                                selected ? "bg-green-600 text-white" : ""
                              )}
                            >
                              {ACTIVITY_FACTORS[option.value]}×
                            </Badge>
                          </button>
                        )
                      })}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* STEP 4: DIET & ALLERGIES */}
            {step === 3 && (
              <div className="space-y-6">
                <FormField
                  control={form.control}
                  name="dietType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Diet Preference</FormLabel>
                      <div
                        role="radiogroup"
                        aria-label="Diet preference"
                        className="grid gap-3 sm:grid-cols-2"
                      >
                        {DIET_OPTIONS.map((option) => {
                          const selected = field.value === option.value
                          return (
                            <button
                              key={option.value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => field.onChange(option.value)}
                              className={cn(
                                "flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                selected
                                  ? "border-green-600 bg-emerald-50/80 dark:bg-emerald-950/50"
                                  : "border-border bg-card hover:bg-muted/60"
                              )}
                            >
                              <span
                                className={cn(
                                  "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                                  selected
                                    ? "bg-green-600 text-white"
                                    : "bg-muted text-muted-foreground"
                                )}
                              >
                                {option.value === "non_veg" ? (
                                  <Utensils className="size-4" aria-hidden="true" />
                                ) : (
                                  <Leaf className="size-4" aria-hidden="true" />
                                )}
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-foreground">
                                  {option.label}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {option.description}
                                </p>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-3">
                  <FormLabel>Allergies or Foods to Avoid (optional)</FormLabel>
                  <div className="flex flex-wrap gap-2">
                    {COMMON_ALLERGIES.map((item) => {
                      const active = allergies.some(
                        (a) => a.toLowerCase() === item.toLowerCase()
                      )
                      return (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleAllergy(item)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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

                  {/* Custom allergy adder */}
                  <div className="flex gap-2 pt-1">
                    <Input
                      type="text"
                      value={customAllergy}
                      onChange={(e) => setCustomAllergy(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          handleAddCustomAllergy()
                        }
                      }}
                      placeholder="Add custom allergy (e.g. Mustard)"
                      aria-label="Custom allergy"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAddCustomAllergy}
                      className="shrink-0 rounded-xl"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      <span>Add</span>
                    </Button>
                  </div>

                  {allergies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {allergies.map((allergy) => (
                        <Badge
                          key={allergy}
                          variant="secondary"
                          className="gap-1 rounded-full py-1 pl-2.5 pr-1.5"
                        >
                          <span>{allergy}</span>
                          <button
                            type="button"
                            onClick={() => toggleAllergy(allergy)}
                            aria-label={`Remove ${allergy}`}
                            className="rounded-full p-0.5 hover:bg-muted-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <X className="size-3" aria-hidden="true" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 5: REVIEW & TARGETS */}
            {step === 4 && (
              <div className="space-y-5">
                {/* Summary grid */}
                <div className="grid gap-3 rounded-2xl border border-border bg-muted/40 p-4 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Basics
                    </p>
                    <p className="font-semibold text-foreground">
                      {watchedValues.age} yrs • {watchedValues.gender} •{" "}
                      {watchedValues.heightCm} cm • {watchedValues.weightKg} kg
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Goal
                    </p>
                    <p className="font-semibold text-foreground">
                      {GOAL_OPTIONS.find((g) => g.value === watchedValues.goal)?.label}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Activity Level
                    </p>
                    <p className="font-semibold text-foreground">
                      {
                        ACTIVITY_OPTIONS.find(
                          (a) => a.value === activityLevel
                        )?.label
                      }{" "}
                      ({ACTIVITY_FACTORS[activityLevel]}×)
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Diet &amp; Allergies
                    </p>
                    <p className="font-semibold text-foreground">
                      {DIET_OPTIONS.find((d) => d.value === watchedValues.dietType)
                        ?.label ?? watchedValues.dietType}
                      {allergies.length > 0
                        ? ` • Avoids ${allergies.join(", ")}`
                        : " • No allergies"}
                    </p>
                  </div>
                </div>

                {/* Live daily targets card */}
                <Card className="rounded-2xl border-green-600/30 bg-emerald-50/70 shadow-none dark:bg-emerald-950/35">
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-2">
                      <Flame
                        className="size-5 text-green-600 dark:text-green-400"
                        aria-hidden="true"
                      />
                      <CardTitle className="text-lg">
                        Your daily targets
                      </CardTitle>
                    </div>
                    <CardDescription>
                      Calculated live from your BMR ({liveTargets.bmr} kcal) and
                      TDEE ({liveTargets.tdee} kcal).
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl bg-card p-3 shadow-xs">
                        <p className="text-xs text-muted-foreground">Calories</p>
                        <p className="text-xl font-bold text-green-600 dark:text-green-400">
                          {liveTargets.targetKcal}
                        </p>
                        <p className="text-[11px] text-muted-foreground">kcal / day</p>
                      </div>
                      <div className="rounded-xl bg-card p-3 shadow-xs">
                        <p className="text-xs text-muted-foreground">Protein</p>
                        <p className="text-xl font-bold text-foreground">
                          {liveTargets.protein}g
                        </p>
                        <p className="text-[11px] text-muted-foreground">1.8 g/kg</p>
                      </div>
                      <div className="rounded-xl bg-card p-3 shadow-xs">
                        <p className="text-xs text-muted-foreground">Carbs</p>
                        <p className="text-xl font-bold text-foreground">
                          {liveTargets.carbs}g
                        </p>
                        <p className="text-[11px] text-muted-foreground">remaining kcal</p>
                      </div>
                      <div className="rounded-xl bg-card p-3 shadow-xs">
                        <p className="text-xs text-muted-foreground">Fat</p>
                        <p className="text-xl font-bold text-foreground">
                          {liveTargets.fat}g
                        </p>
                        <p className="text-[11px] text-muted-foreground">25% of kcal</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl bg-card/80 p-3 text-xs leading-relaxed text-muted-foreground">
                      <Info
                        className="mt-0.5 size-4 shrink-0 text-green-600 dark:text-green-400"
                        aria-hidden="true"
                      />
                      <p>
                        <strong>How this was computed:</strong> Mifflin-St Jeor
                        estimates your resting burn ({liveTargets.bmr} kcal),
                        multiplied by your activity factor (
                        {ACTIVITY_FACTORS[activityLevel]}× ={" "}
                        {liveTargets.tdee} kcal), adjusted for your goal, and
                        checked against safe minimum calorie floors.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Not medical advice disclaimer */}
                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                  <AlertTriangle
                    className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <p>
                    <strong>Not medical advice:</strong> FitCoach nutrition and
                    workout targets are general wellness estimates and do not
                    replace guidance from a doctor or registered dietitian.
                  </p>
                </div>
              </div>
            )}

            {/* Wizard navigation buttons */}
            <div className="flex items-center justify-between border-t border-border pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={step === 0 || isSaving}
                className="rounded-xl"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                <span>Back</span>
              </Button>

              {step < STEP_TITLES.length - 1 ? (
                <Button
                  key="wizard-next-button"
                  type="button"
                  onClick={() => void handleNext()}
                  className="rounded-xl bg-green-600 text-white hover:bg-green-700"
                >
                  <span>Next</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  key="wizard-finish-button"
                  type="submit"
                  disabled={isSaving}
                  className="rounded-xl bg-green-600 px-6 font-semibold text-white hover:bg-green-700"
                >
                  {isSaving ? (
                    <>
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="size-4" aria-hidden="true" />
                      <span>Finish</span>
                    </>
                  )}
                </Button>
              )}
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}
