import { z } from "zod"

export const mealTypeSchema = z.enum(["breakfast", "lunch", "dinner", "snack"])
export type MealType = z.infer<typeof mealTypeSchema>

export const macroTotalsSchema = z.object({
  kcal: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
})
export type MacroTotals = z.infer<typeof macroTotalsSchema>

export const foodItemSchema = z.object({
  id: z.string().optional(),
  foodId: z.string().nullish(),
  name: z.string().min(1, "Food name is required"),
  grams: z.number().positive("Portion must be greater than 0g"),
  kcal: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
  confidence: z.number().min(0).max(1),
  unmatched: z.boolean().optional(),
  kcal100g: z.number().nonnegative().optional(),
  protein100g: z.number().nonnegative().optional(),
  carbs100g: z.number().nonnegative().optional(),
  fat100g: z.number().nonnegative().optional(),
})
export type FoodItem = z.infer<typeof foodItemSchema>

export const foodDatabaseItemSchema = z.object({
  id: z.string(),
  name: z.string().min(2, "Food name must be at least 2 characters"),
  category: z.string().min(2, "Category is required"),
  kcalPer100g: z
    .number({ error: "Enter valid calories per 100g" })
    .min(0, "Calories cannot be negative")
    .max(900, "Calories per 100g cannot exceed 900"),
  proteinPer100g: z
    .number({ error: "Enter valid protein per 100g" })
    .min(0, "Protein cannot be negative")
    .max(100, "Protein cannot exceed 100g per 100g"),
  carbsPer100g: z
    .number({ error: "Enter valid carbs per 100g" })
    .min(0, "Carbs cannot be negative")
    .max(100, "Carbs cannot exceed 100g per 100g"),
  fatPer100g: z
    .number({ error: "Enter valid fat per 100g" })
    .min(0, "Fat cannot be negative")
    .max(100, "Fat cannot exceed 100g per 100g"),
  defaultServingGrams: z
    .number({ error: "Enter valid default serving in grams" })
    .positive("Serving size must be greater than 0g")
    .max(2000),
})
export type FoodDatabaseItem = z.infer<typeof foodDatabaseItemSchema>

export const createFoodInputSchema = foodDatabaseItemSchema.omit({ id: true })
export type CreateFoodInput = z.infer<typeof createFoodInputSchema>

export const mealLogSchema = z.object({
  id: z.string(),
  photoUrl: z.string(),
  mealType: mealTypeSchema,
  loggedAt: z.string(),
  items: z.array(foodItemSchema),
  totals: macroTotalsSchema,
})
export type MealLog = z.infer<typeof mealLogSchema>

export const createMealInputSchema = z.object({
  photoUrl: z.string().default(""),
  mealType: mealTypeSchema,
  loggedAt: z.string().optional(),
  items: z.array(foodItemSchema).min(1, "Add at least one food item"),
})
export type CreateMealInput = z.infer<typeof createMealInputSchema>

export const updateMealInputSchema = z.object({
  mealType: mealTypeSchema.optional(),
  loggedAt: z.string().optional(),
  items: z.array(foodItemSchema).min(1).optional(),
})
export type UpdateMealInput = z.infer<typeof updateMealInputSchema>

export const analyzeMealResponseSchema = z.object({
  photoUrl: z.string(),
  items: z.array(foodItemSchema),
  totals: macroTotalsSchema,
})
export type AnalyzeMealResponse = z.infer<typeof analyzeMealResponseSchema>

export const macroProgressSchema = z.object({
  consumed: z.number().nonnegative(),
  target: z.number().nonnegative(),
})
export type MacroProgress = z.infer<typeof macroProgressSchema>

export const dashboardTodaySchema = z.object({
  userName: z.string().optional(),
  date: z.string(),
  targetKcal: z.number().nonnegative(),
  consumedKcal: z.number().nonnegative(),
  remainingKcal: z.number(),
  overTarget: z.boolean().optional(),
  protein: macroProgressSchema,
  carbs: macroProgressSchema,
  fat: macroProgressSchema,
  waterMl: z.number().nonnegative(),
  waterTargetMl: z.number().positive(),
  mealsToday: z.array(mealLogSchema),
  mealsGrouped: z.record(mealTypeSchema, z.array(mealLogSchema)).optional(),
  streakDays: z.number().int().nonnegative(),
  todayWorkoutTitle: z.string().nullish(),
  todayWorkoutDurationMin: z.number().nonnegative().nullish(),
})
export type DashboardToday = z.infer<typeof dashboardTodaySchema>

export const waterStatusSchema = z.object({
  id: z.string().optional(),
  amountMl: z.number().optional(),
  date: z.string().optional(),
  waterMl: z.number().nonnegative(),
  waterTargetMl: z.number().positive().optional(),
})
export type WaterStatus = z.infer<typeof waterStatusSchema>
