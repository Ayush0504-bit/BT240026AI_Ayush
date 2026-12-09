import { z } from "zod"

export const progressRangeSchema = z.enum(["7d", "30d", "90d"])
export type ProgressRange = z.infer<typeof progressRangeSchema>

export const weightEntrySchema = z.object({
  id: z.string(),
  date: z.string(),
  weightKg: z
    .number({ error: "Enter a valid weight in kg" })
    .min(30, "Weight must be at least 30 kg")
    .max(300, "Weight must be 300 kg or less"),
  note: z.string().nullish(),
})
export type WeightEntry = z.infer<typeof weightEntrySchema>

export const addWeightInputSchema = z.object({
  weightKg: z
    .number({ error: "Enter a valid weight in kg" })
    .min(30, "Weight must be at least 30 kg")
    .max(300, "Weight must be 300 kg or less"),
  date: z.string().min(1, "Please select a date").optional(),
  note: z.string().max(160, "Note must be under 160 characters").optional(),
})
export type AddWeightInput = z.infer<typeof addWeightInputSchema>

export const dailyCaloriePointSchema = z.object({
  date: z.string(),
  consumedKcal: z.number().nonnegative(),
  targetKcal: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
})
export type DailyCaloriePoint = z.infer<typeof dailyCaloriePointSchema>

export const macroAveragesSchema = z.object({
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
})
export type MacroAverages = z.infer<typeof macroAveragesSchema>

export const progressResponseSchema = z.object({
  range: progressRangeSchema,
  weightEntries: z.array(weightEntrySchema),
  calorieHistory: z.array(dailyCaloriePointSchema),
  startingWeightKg: z.number().nonnegative(),
  currentWeightKg: z.number().nonnegative(),
  goalWeightKg: z.number().nonnegative().nullable(),
  weightChangeKg: z.number(),
  targetKcal: z.number().nonnegative().optional(),
  avgDailyKcal: z.number().nonnegative(),
  macroAverages: macroAveragesSchema,
  daysOnTarget: z.number().int().nonnegative(),
  totalDays: z.number().int().nonnegative(),
  currentStreak: z.number().int().nonnegative(),
  bestStreak: z.number().int().nonnegative(),
  workoutsCompleted: z.number().int().nonnegative(),
  weeklySummary: z.string(),
})
export type ProgressResponse = z.infer<typeof progressResponseSchema>
