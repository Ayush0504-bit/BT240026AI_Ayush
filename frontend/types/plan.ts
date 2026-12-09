import { z } from "zod"
import { dietTypeSchema, fitnessGoalSchema } from "@/types/user"
import { mealTypeSchema } from "@/types/meal"

export const planExerciseSchema = z.object({
  name: z.string(),
  sets: z.number().int().positive(),
  reps: z.string(),
  restSeconds: z.number().int().nonnegative(),
})
export type PlanExercise = z.infer<typeof planExerciseSchema>

export const planWorkoutSchema = z.object({
  id: z.string().optional(),
  title: z.string(),
  focus: z.string(),
  durationMin: z.number().int().nonnegative(),
  isRestDay: z.boolean(),
  exercises: z.array(planExerciseSchema),
  completedIndexes: z.array(z.number().int().nonnegative()).optional(),
  completedAt: z.string().nullish(),
})
export type PlanWorkout = z.infer<typeof planWorkoutSchema>

export const planIngredientItemSchema = z.object({
  foodId: z.string().nullish(),
  name: z.string(),
  grams: z.number().positive(),
  kcal: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
  confidence: z.number().min(0).max(1).optional(),
})
export type PlanIngredientItem = z.infer<typeof planIngredientItemSchema>

export const planMealSchema = z.object({
  id: z.string().optional(),
  mealType: mealTypeSchema,
  title: z.string(),
  description: z.string(),
  ingredients: z.array(z.string()),
  items: z.array(planIngredientItemSchema).optional(),
  kcal: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
})
export type PlanMeal = z.infer<typeof planMealSchema>

export const planDaySchema = z.object({
  id: z.string().optional(),
  dayName: z.string(),
  dayIndex: z.number().int().min(0).max(6),
  meals: z.array(planMealSchema),
  workout: planWorkoutSchema,
  totalKcal: z.number().nonnegative(),
  withinTarget: z.boolean().optional(),
  kcalDifferencePercent: z.number().optional(),
})
export type PlanDay = z.infer<typeof planDaySchema>

export const weeklyPlanSchema = z.object({
  id: z.string(),
  weekStart: z.string(),
  status: z.enum(["active", "archived"]).optional(),
  goal: fitnessGoalSchema,
  dailyTargetKcal: z.number().nonnegative(),
  source: z.enum(["llm", "fallback"]).optional(),
  days: z.array(planDaySchema),
  createdAt: z.string(),
})
export type WeeklyPlan = z.infer<typeof weeklyPlanSchema>

export const equipmentTypeSchema = z.enum(["none", "home", "gym"])
export type EquipmentType = z.infer<typeof equipmentTypeSchema>

export const generatePlanInputSchema = z.object({
  dietType: dietTypeSchema.optional(),
  allergies: z.array(z.string()).optional(),
  cuisine: z.string().optional(),
  workoutDaysPerWeek: z.number().int().min(2).max(6).optional(),
  equipment: equipmentTypeSchema.optional(),
})
export type GeneratePlanInput = z.infer<typeof generatePlanInputSchema>
