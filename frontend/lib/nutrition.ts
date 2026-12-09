import type {
  ActivityLevel,
  FitnessGoal,
  FoodDatabaseItem,
  FoodItem,
  Gender,
  MacroTotals,
  ProfileInput,
} from "@/types"

/**
 * Standard Physical Activity Level (PAL) multipliers for TDEE estimation.
 */
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
}

/**
 * Calorie adjustments applied on top of TDEE based on fitness goal.
 */
export const GOAL_CALORIE_OFFSETS: Record<FitnessGoal, number> = {
  lose: -450,
  maintain: 0,
  gain: 300,
}

/**
 * Minimum safe daily calorie floors by gender.
 */
export const CALORIE_FLOORS: Record<Gender, number> = {
  female: 1200,
  male: 1500,
  other: 1350,
}

export interface BmrParams {
  weightKg: number
  heightCm: number
  age: number
  gender: Gender
}

export interface MacroTargets {
  protein: number
  carbs: number
  fat: number
}

export interface ComputedNutritionTargets extends MacroTargets {
  bmr: number
  tdee: number
  targetKcal: number
}

/**
 * Calculates Basal Metabolic Rate (BMR) using the Mifflin-St Jeor equation.
 * - Male:   (10 * weightKg) + (6.25 * heightCm) - (5 * age) + 5
 * - Female: (10 * weightKg) + (6.25 * heightCm) - (5 * age) - 161
 * - Other:  midpoint offset (-78)
 */
export function calculateBMR({
  weightKg,
  heightCm,
  age,
  gender,
}: BmrParams): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age
  const genderOffset =
    gender === "male" ? 5 : gender === "female" ? -161 : -78

  return Math.round(base + genderOffset)
}

/**
 * Multiplies BMR by the user's activity factor to estimate
 * Total Daily Energy Expenditure (TDEE).
 */
export function calculateTDEE(
  bmr: number,
  activityLevel: ActivityLevel
): number {
  const factor = ACTIVITY_FACTORS[activityLevel]
  return Math.round(bmr * factor)
}

/**
 * Adjusts TDEE for weight loss (-450 kcal), gain (+300 kcal), or maintenance (0).
 */
export function applyGoal(tdee: number, goal: FitnessGoal): number {
  return Math.round(tdee + GOAL_CALORIE_OFFSETS[goal])
}

/**
 * Ensures daily calories never drop below safe minimum thresholds
 * (1200 kcal for female, 1500 kcal for male, 1350 kcal for other).
 */
export function enforceCalorieFloor(calories: number, gender: Gender): number {
  const floor = CALORIE_FLOORS[gender]
  return Math.max(floor, Math.round(calories))
}

/**
 * Splits a daily calorie target into macronutrient gram targets:
 * - Protein: 1.8 g per kg of body weight (4 kcal/g)
 * - Fat: 25% of target calories (9 kcal/g)
 * - Carbs: remaining calories (4 kcal/g)
 */
export function splitMacros(targetKcal: number, weightKg: number): MacroTargets {
  const protein = Math.max(0, Math.round(weightKg * 1.8))
  const proteinCalories = protein * 4

  const fat = Math.max(0, Math.round((targetKcal * 0.25) / 9))
  const fatCalories = fat * 9

  const remainingCalories = Math.max(0, targetKcal - proteinCalories - fatCalories)
  const carbs = Math.round(remainingCalories / 4)

  return { protein, carbs, fat }
}

/**
 * Convenience pipeline that computes BMR, TDEE, goal-adjusted target calories
 * (with floor enforcement), and daily macro targets from a profile form input.
 */
export function computeNutritionTargets(
  profile: Pick<
    ProfileInput,
    "age" | "gender" | "heightCm" | "weightKg" | "activityLevel" | "goal"
  >
): ComputedNutritionTargets {
  const bmr = calculateBMR({
    weightKg: profile.weightKg,
    heightCm: profile.heightCm,
    age: profile.age,
    gender: profile.gender,
  })
  const tdee = calculateTDEE(bmr, profile.activityLevel)
  const adjusted = applyGoal(tdee, profile.goal)
  const targetKcal = enforceCalorieFloor(adjusted, profile.gender)
  const macros = splitMacros(targetKcal, profile.weightKg)

  return {
    bmr,
    tdee,
    targetKcal,
    ...macros,
  }
}

/**
 * Scales a per-100g nutrition value to a specific gram portion.
 * Formula: kcal = kcalPer100g * grams / 100
 */
export function scalePer100g(valuePer100g: number, grams: number): number {
  return Math.round(((valuePer100g * grams) / 100) * 10) / 10
}

/**
 * Converts a food database entry and portion size in grams into a FoodItem
 * with computed calories and macronutrients.
 */
export function buildFoodItemFromDatabase(
  food: FoodDatabaseItem,
  grams: number,
  confidence = 0.9
): FoodItem {
  return {
    id: food.id,
    foodId: food.id,
    name: food.name,
    grams,
    kcal: Math.round((food.kcalPer100g * grams) / 100),
    protein: scalePer100g(food.proteinPer100g, grams),
    carbs: scalePer100g(food.carbsPer100g, grams),
    fat: scalePer100g(food.fatPer100g, grams),
    confidence,
    kcal100g: food.kcalPer100g,
    protein100g: food.proteinPer100g,
    carbs100g: food.carbsPer100g,
    fat100g: food.fatPer100g,
  }
}

/**
 * Sums calories and macronutrients across an array of food items.
 */
export function sumMealTotals(items: FoodItem[]): MacroTotals {
  const raw = items.reduce(
    (acc, item) => ({
      kcal: acc.kcal + item.kcal,
      protein: acc.protein + item.protein,
      carbs: acc.carbs + item.carbs,
      fat: acc.fat + item.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  )

  return {
    kcal: Math.round(raw.kcal),
    protein: Math.round(raw.protein * 10) / 10,
    carbs: Math.round(raw.carbs * 10) / 10,
    fat: Math.round(raw.fat * 10) / 10,
  }
}
