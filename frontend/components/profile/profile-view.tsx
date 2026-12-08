"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Ruler,
  Save,
  User,
  X,
} from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { cn } from "cn"
import { AccountTab } from "@/components/profile/account-tab"
import { TargetPreviewCard } from "@/components/profile/target-preview-card"
import { useUnits } from "@/components/units-provider"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, ApiError } from "@/lib/api"
import {
  ACTIVITY_FACTORS,
  applyGoal,
  CALORIE_FLOORS,
  calculateBMR,
  calculateTDEE,
  computeNutritionTargets,
} from "@/lib/nutrition"
import {
  cmToFeetInches,
  feetInchesToCm,
  formatHeightDisplay,
  formatWeightDisplay,
  kgToLb,
  lbToKg,
} from "@/lib/units"
import {
  profileInputSchema,
  type ActivityLevel,
  type DietType,
  type FitnessGoal,
  type Gender,
  type Profile,
  type ProfileInput,
} from "@/types"

const GENDER_OPTIONS: Array<{ value: Gender; label: string }> = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
]

const GOAL_OPTIONS: Array<{ value: FitnessGoal; label: string }> = [
  { value: "lose", label: "Lose weight (-450 kcal)" },
  { value: "maintain", label: "Maintain (0 kcal)" },
  { value: "gain", label: "Gain muscle (+300 kcal)" },
]

const ACTIVITY_OPTIONS: Array<{ value: ActivityLevel; label: string }> = [
  { value: "sedentary", label: "Sedentary (1.2×)" },
  { value: "light", label: "Lightly active (1.375×)" },
  { value: "moderate", label: "Moderately active (1.55×)" },
  { value: "active", label: "Very active (1.725×)" },
  { value: "very_active", label: "Extra active (1.9×)" },
]

const DIET_OPTIONS: Array<{ value: DietType; label: string }> = [
  { value: "vegetarian", label: "Vegetarian" },
  { value: "non_veg", label: "Non-Veg" },
  { value: "vegan", label: "Vegan" },
  { value: "eggetarian", label: "Eggetarian" },
]

const COMMON_ALLERGIES = ["Dairy", "Peanuts", "Gluten", "Soy", "Eggs"]

function ProfileFormTabs({
  profile,
  isSaving,
  onSaveProfile,
}: {
  profile: Profile
  isSaving: boolean
  onSaveProfile: (values: ProfileInput) => void
}) {
  const { units } = useUnits()
  const [activeTab, setActiveTab] = React.useState("personal")
  const [customAllergy, setCustomAllergy] = React.useState("")
  const [floorWarningOpen, setFloorWarningOpen] = React.useState(false)
  const [pendingSubmitValues, setPendingSubmitValues] =
    React.useState<ProfileInput | null>(null)

  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileInputSchema),
    defaultValues: {
      age: profile.age,
      gender: profile.gender,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      activityLevel: profile.activityLevel,
      goal: profile.goal,
      dietType:
        profile.dietType === "balanced" ||
        profile.dietType === "high_protein" ||
        profile.dietType === "keto"
          ? "non_veg"
          : profile.dietType,
      allergies: profile.allergies,
    },
  })

  const watched = useWatch({ control: form.control })
  const safeAge =
    typeof watched.age === "number" && Number.isFinite(watched.age)
      ? watched.age
      : profile.age
  const safeHeightCm =
    typeof watched.heightCm === "number" && Number.isFinite(watched.heightCm)
      ? watched.heightCm
      : profile.heightCm
  const safeWeightKg =
    typeof watched.weightKg === "number" && Number.isFinite(watched.weightKg)
      ? watched.weightKg
      : profile.weightKg
  const safeGender = watched.gender ?? profile.gender
  const safeActivity = watched.activityLevel ?? profile.activityLevel
  const safeGoal = watched.goal ?? profile.goal
  const allergies = watched.allergies ?? []

  const liveTargets = React.useMemo(
    () =>
      computeNutritionTargets({
        age: safeAge,
        gender: safeGender,
        heightCm: safeHeightCm,
        weightKg: safeWeightKg,
        activityLevel: safeActivity,
        goal: safeGoal,
      }),
    [safeAge, safeGender, safeHeightCm, safeWeightKg, safeActivity, safeGoal]
  )

  const rawAdjustedKcal = React.useMemo(() => {
    const bmr = calculateBMR({
      age: safeAge,
      gender: safeGender,
      heightCm: safeHeightCm,
      weightKg: safeWeightKg,
    })
    const tdee = calculateTDEE(bmr, safeActivity)
    return applyGoal(tdee, safeGoal)
  }, [safeAge, safeGender, safeHeightCm, safeWeightKg, safeActivity, safeGoal])

  const floorKcal = CALORIE_FLOORS[safeGender]
  const isBelowFloor = rawAdjustedKcal < floorKcal

  function toggleAllergy(item: string) {
    const current = form.getValues("allergies")
    const exists = current.some((a) => a.toLowerCase() === item.toLowerCase())
    form.setValue(
      "allergies",
      exists
        ? current.filter((a) => a.toLowerCase() !== item.toLowerCase())
        : [...current, item],
      { shouldDirty: true }
    )
  }

  function handleAddAllergy() {
    const trimmed = customAllergy.trim()
    if (!trimmed) return
    const current = form.getValues("allergies")
    if (!current.some((a) => a.toLowerCase() === trimmed.toLowerCase())) {
      form.setValue("allergies", [...current, trimmed], { shouldDirty: true })
    }
    setCustomAllergy("")
  }

  function handleValidSubmit(values: ProfileInput) {
    const bmr = calculateBMR({
      age: values.age,
      gender: values.gender,
      heightCm: values.heightCm,
      weightKg: values.weightKg,
    })
    const tdee = calculateTDEE(bmr, values.activityLevel)
    const raw = applyGoal(tdee, values.goal)
    const floor = CALORIE_FLOORS[values.gender]

    if (raw < floor) {
      setPendingSubmitValues(values)
      setFloorWarningOpen(true)
      return
    }

    onSaveProfile(values)
  }

  const imperialHeight = cmToFeetInches(safeHeightCm)

  return (
    <>
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="personal">Personal info</TabsTrigger>
          <TabsTrigger value="goals">Goals &amp; Diet</TabsTrigger>
          <TabsTrigger value="account">Account</TabsTrigger>
        </TabsList>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleValidSubmit)}
            noValidate
            className="space-y-6"
          >
            {/* TAB 1: PERSONAL INFO */}
            <TabsContent value="personal" className="space-y-6">
              <Card className="rounded-2xl shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg font-bold">
                    Personal Measurements
                  </CardTitle>
                  <CardDescription>
                    Currently viewing in{" "}
                    <strong>
                      {units === "metric" ? "Metric (kg, cm)" : "Imperial (lb, ft/in)"}
                    </strong>{" "}
                    ({formatHeightDisplay(safeHeightCm, units)} •{" "}
                    {formatWeightDisplay(safeWeightKg, units)}).
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="age"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Age (years)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min={13}
                              max={100}
                              value={Number.isNaN(field.value) ? "" : field.value ?? ""}
                              onChange={(e) =>
                                field.onChange(
                                  e.target.value === ""
                                    ? Number.NaN
                                    : Number(e.target.value)
                                )
                              }
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="gender"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Gender</FormLabel>
                          <FormControl>
                            <select
                              value={field.value}
                              onChange={(e) =>
                                field.onChange(e.target.value as Gender)
                              }
                              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {GENDER_OPTIONS.map((g) => (
                                <option key={g.value} value={g.value}>
                                  {g.label}
                                </option>
                              ))}
                            </select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {units === "metric" ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormField
                        control={form.control}
                        name="heightCm"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Height (cm)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min={100}
                                max={250}
                                value={
                                  Number.isNaN(field.value) ? "" : field.value ?? ""
                                }
                                onChange={(e) =>
                                  field.onChange(
                                    e.target.value === ""
                                      ? Number.NaN
                                      : Number(e.target.value)
                                  )
                                }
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
                                step="0.5"
                                min={30}
                                max={300}
                                value={
                                  Number.isNaN(field.value) ? "" : field.value ?? ""
                                }
                                onChange={(e) =>
                                  field.onChange(
                                    e.target.value === ""
                                      ? Number.NaN
                                      : Number(e.target.value)
                                  )
                                }
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-3">
                      <FormField
                        control={form.control}
                        name="heightCm"
                        render={({ field }) => (
                          <>
                            <FormItem>
                              <FormLabel>Height (ft)</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  min={3}
                                  max={8}
                                  value={imperialHeight.feet}
                                  onChange={(e) => {
                                    const ft = Number(e.target.value) || 0
                                    field.onChange(
                                      feetInchesToCm(ft, imperialHeight.inches)
                                    )
                                  }}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>

                            <FormItem>
                              <FormLabel>Height (in)</FormLabel>
                              <Input
                                type="number"
                                min={0}
                                max={11}
                                aria-label="Height (in)"
                                value={imperialHeight.inches}
                                onChange={(e) => {
                                  const inches = Number(e.target.value) || 0
                                  field.onChange(
                                    feetInchesToCm(imperialHeight.feet, inches)
                                  )
                                }}
                              />
                            </FormItem>
                          </>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="weightKg"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Weight (lb)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                step="0.5"
                                min={66}
                                max={660}
                                value={
                                  Number.isNaN(field.value)
                                    ? ""
                                    : kgToLb(field.value ?? 70)
                                }
                                onChange={(e) => {
                                  const val = e.target.value
                                  field.onChange(
                                    val === "" ? Number.NaN : lbToKg(Number(val))
                                  )
                                }}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>

              <TargetPreviewCard
                targets={liveTargets}
                floorApplied={isBelowFloor}
                floorKcal={floorKcal}
              />

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-xl bg-green-600 px-5 font-semibold text-white hover:bg-green-700"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="size-4" aria-hidden="true" />
                      <span>Save changes</span>
                    </>
                  )}
                </Button>
              </div>
            </TabsContent>

            {/* TAB 2: GOALS & DIET */}
            <TabsContent value="goals" className="space-y-6">
              <Card className="rounded-2xl shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg font-bold">
                    Goals, Activity &amp; Diet
                  </CardTitle>
                  <CardDescription>
                    Updating your goal or activity level recalculates your daily
                    calories and macros.
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="goal"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Fitness Goal</FormLabel>
                          <FormControl>
                            <select
                              value={field.value}
                              onChange={(e) =>
                                field.onChange(e.target.value as FitnessGoal)
                              }
                              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {GOAL_OPTIONS.map((g) => (
                                <option key={g.value} value={g.value}>
                                  {g.label}
                                </option>
                              ))}
                            </select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="activityLevel"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Activity Level</FormLabel>
                          <FormControl>
                            <select
                              value={field.value}
                              onChange={(e) =>
                                field.onChange(e.target.value as ActivityLevel)
                              }
                              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {ACTIVITY_OPTIONS.map((a) => (
                                <option key={a.value} value={a.value}>
                                  {a.label} — {ACTIVITY_FACTORS[a.value]}×
                                </option>
                              ))}
                            </select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="dietType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Diet Preference</FormLabel>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {DIET_OPTIONS.map((d) => (
                            <button
                              key={d.value}
                              type="button"
                              onClick={() => field.onChange(d.value)}
                              className={cn(
                                "h-9 rounded-xl border text-xs font-medium transition-colors",
                                field.value === d.value
                                  ? "border-green-600 bg-green-600 text-white"
                                  : "border-border bg-card text-foreground hover:bg-muted"
                              )}
                            >
                              {d.label}
                            </button>
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="space-y-2.5">
                    <FormLabel>Allergies</FormLabel>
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
                              "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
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
                        placeholder="Add custom allergy"
                        aria-label="Custom allergy"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleAddAllergy}
                        className="rounded-xl"
                      >
                        <Plus className="size-4" aria-hidden="true" />
                        <span>Add</span>
                      </Button>
                    </div>

                    {allergies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {allergies.map((a) => (
                          <Badge key={a} variant="secondary" className="gap-1 rounded-full">
                            <span>{a}</span>
                            <button
                              type="button"
                              onClick={() => toggleAllergy(a)}
                              aria-label={`Remove ${a}`}
                            >
                              <X className="size-3" aria-hidden="true" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <TargetPreviewCard
                targets={liveTargets}
                floorApplied={isBelowFloor}
                floorKcal={floorKcal}
              />

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-xl bg-green-600 px-5 font-semibold text-white hover:bg-green-700"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="size-4" aria-hidden="true" />
                      <span>Save changes</span>
                    </>
                  )}
                </Button>
              </div>
            </TabsContent>
          </form>
        </Form>

        {/* TAB 3: ACCOUNT */}
        <TabsContent value="account">
          <AccountTab />
        </TabsContent>
      </Tabs>

      {/* Calorie floor warning dialog */}
      <Dialog open={floorWarningOpen} onOpenChange={setFloorWarningOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </div>
            <DialogTitle>Calorie Floor Applied</DialogTitle>
            <DialogDescription>
              Your estimated calorie target ({rawAdjustedKcal} kcal) is below
              the safe minimum of <strong>{floorKcal} kcal/day</strong> for your
              profile. FitCoach will automatically keep your daily target at{" "}
              <strong>{floorKcal} kcal</strong>. Do you want to save these
              changes?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFloorWarningOpen(false)}
              className="rounded-xl"
            >
              Adjust settings
            </Button>
            <Button
              type="button"
              onClick={() => {
                setFloorWarningOpen(false)
                if (pendingSubmitValues) {
                  onSaveProfile(pendingSubmitValues)
                }
              }}
              className="rounded-xl bg-green-600 text-white hover:bg-green-700"
            >
              Save at {floorKcal} kcal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/**
 * Full Profile & Settings screen (/profile) with Personal info, Goals & Diet,
 * Account tab, persistent metric/imperial units toggle, and live target preview.
 */
export function ProfileView() {
  const queryClient = useQueryClient()
  const { units, toggleUnits } = useUnits()

  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: () => api.profile.getProfile(),
  })

  const updateMutation = useMutation({
    mutationFn: (values: ProfileInput) => api.profile.updateProfile(values),
    onSuccess: async (updated) => {
      queryClient.setQueryData<Profile | null>(["profile"], updated)
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "today"] })
      await queryClient.invalidateQueries({ queryKey: ["progress"] })
      toast.success(
        `Profile saved! New target: ${updated.targetKcal} kcal/day.`
      )
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Could not save profile changes."
      toast.error(msg)
    },
  })

  return (
    <section aria-labelledby="profile-heading" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1
            id="profile-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Profile &amp; Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage measurements, nutrition goals, units, and account controls.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => {
            toggleUnits()
            toast.info(
              `Switched units to ${units === "metric" ? "Imperial (lb / ft)" : "Metric (kg / cm)"}`
            )
          }}
          className="w-fit rounded-xl"
        >
          <Ruler className="size-4 text-green-600 dark:text-green-400" aria-hidden="true" />
          <span>
            Units: {units === "metric" ? "kg / cm" : "lb / ft"}
          </span>
        </Button>
      </div>

      {profileQuery.isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading profile">
          <Skeleton className="h-10 w-72 rounded-lg" />
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      ) : profileQuery.isError ? (
        <Card className="mx-auto max-w-lg rounded-2xl border-destructive/30 shadow-sm">
          <CardHeader className="items-center pt-8 text-center">
            <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
              <AlertCircle className="size-6" aria-hidden="true" />
            </div>
            <CardTitle>Unable to load profile</CardTitle>
            <CardDescription>
              {profileQuery.error instanceof Error
                ? profileQuery.error.message
                : "Something went wrong fetching your profile."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center pb-8">
            <Button
              type="button"
              onClick={() => void profileQuery.refetch()}
              className="rounded-xl bg-green-600 text-white hover:bg-green-700"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      ) : !profileQuery.data ? (
        <Card className="rounded-2xl border-dashed shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <User className="mb-3 size-8 text-muted-foreground" aria-hidden="true" />
            <p className="text-base font-semibold text-foreground">
              Profile not configured yet
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Complete the quick onboarding wizard to set your daily targets.
            </p>
            <Link
              href="/onboarding"
              className="mt-4 inline-flex h-10 items-center rounded-xl bg-green-600 px-5 text-sm font-semibold text-white hover:bg-green-700"
            >
              Start Onboarding
            </Link>
          </CardContent>
        </Card>
      ) : (
        <ProfileFormTabs
          key={profileQuery.data.updatedAt ?? "profile"}
          profile={profileQuery.data}
          isSaving={updateMutation.isPending}
          onSaveProfile={(values) => updateMutation.mutate(values)}
        />
      )}
    </section>
  )
}
