import { describe, expect, it } from "vitest"
import {
  ACTIVITY_FACTORS,
  applyGoal,
  buildFoodItemFromDatabase,
  calculateBMR,
  calculateTDEE,
  computeNutritionTargets,
  enforceCalorieFloor,
  splitMacros,
} from "@/lib/nutrition"
import type { ActivityLevel, FoodDatabaseItem } from "@/types"

describe("calculateBMR (Mifflin-St Jeor)", () => {
  it("calculates male BMR accurately", () => {
    // 10 * 75 + 6.25 * 175 - 5 * 25 + 5 = 750 + 1093.75 - 125 + 5 = 1723.75 -> 1724
    const bmr = calculateBMR({
      weightKg: 75,
      heightCm: 175,
      age: 25,
      gender: "male",
    })
    expect(bmr).toBe(1724)
  })

  it("calculates female BMR accurately", () => {
    // 10 * 60 + 6.25 * 162 - 5 * 28 - 161 = 600 + 1012.5 - 140 - 161 = 1311.5 -> 1312
    const bmr = calculateBMR({
      weightKg: 60,
      heightCm: 162,
      age: 28,
      gender: "female",
    })
    expect(bmr).toBe(1312)
  })
})

describe("calculateTDEE (activity factors)", () => {
  const bmr = 1600

  const expectedFactors: Array<[ActivityLevel, number]> = [
    ["sedentary", 1.2],
    ["light", 1.375],
    ["moderate", 1.55],
    ["active", 1.725],
    ["very_active", 1.9],
  ]

  it.each(expectedFactors)(
    "applies activity factor %s (%s) to BMR",
    (level, factor) => {
      expect(ACTIVITY_FACTORS[level]).toBe(factor)
      expect(calculateTDEE(bmr, level)).toBe(Math.round(bmr * factor))
    }
  )
})

describe("applyGoal and enforceCalorieFloor", () => {
  it("applies -450 for lose, +300 for gain, and 0 for maintain", () => {
    expect(applyGoal(2200, "lose")).toBe(1750)
    expect(applyGoal(2200, "maintain")).toBe(2200)
    expect(applyGoal(2200, "gain")).toBe(2500)
  })

  it("enforces 1200 kcal floor for females and 1500 kcal floor for males", () => {
    expect(enforceCalorieFloor(980, "female")).toBe(1200)
    expect(enforceCalorieFloor(1350, "female")).toBe(1350)
    expect(enforceCalorieFloor(1150, "male")).toBe(1500)
    expect(enforceCalorieFloor(1850, "male")).toBe(1850)
  })
})

describe("splitMacros", () => {
  it("computes protein at 1.8 g/kg, fat at 25%, and carbs from remaining calories", () => {
    const targetKcal = 2200
    const weightKg = 70
    const macros = splitMacros(targetKcal, weightKg)

    expect(macros.protein).toBe(Math.round(70 * 1.8)) // 126g -> 504 kcal
    expect(macros.fat).toBe(Math.round((2200 * 0.25) / 9)) // 61g -> 549 kcal

    const macroCalories =
      macros.protein * 4 + macros.carbs * 4 + macros.fat * 9
    expect(Math.abs(macroCalories - targetKcal)).toBeLessThanOrEqual(4)
  })

  it("sums macro calories back to target across multiple calorie levels", () => {
    const scenarios = [
      { targetKcal: 1500, weightKg: 62 },
      { targetKcal: 2000, weightKg: 74 },
      { targetKcal: 2800, weightKg: 82 },
    ]

    for (const { targetKcal, weightKg } of scenarios) {
      const { protein, carbs, fat } = splitMacros(targetKcal, weightKg)
      const totalFromMacros = protein * 4 + carbs * 4 + fat * 9
      expect(Math.abs(totalFromMacros - targetKcal)).toBeLessThanOrEqual(4)
    }
  })
})

describe("computeNutritionTargets and per-100g food scaling", () => {
  it("computes full daily targets from profile input", () => {
    const targets = computeNutritionTargets({
      age: 30,
      gender: "female",
      heightCm: 160,
      weightKg: 55,
      activityLevel: "sedentary",
      goal: "lose",
    })

    // BMR = 550 + 1000 - 150 - 161 = 1239; TDEE = 1487; lose (-450) = 1037 -> floor 1200
    expect(targets.bmr).toBe(1239)
    expect(targets.tdee).toBe(1487)
    expect(targets.targetKcal).toBe(1200)
    expect(targets.protein).toBe(99)
  })

  it("scales food item calories using kcal = kcalPer100g * grams / 100", () => {
    const roti: FoodDatabaseItem = {
      id: "food_roti",
      name: "Roti (Whole Wheat)",
      category: "Indian Breads",
      kcalPer100g: 300,
      proteinPer100g: 10,
      carbsPer100g: 56,
      fatPer100g: 4,
      defaultServingGrams: 70,
    }

    const item = buildFoodItemFromDatabase(roti, 50, 0.92)
    expect(item.kcal).toBe(150)
    expect(item.protein).toBe(5)
    expect(item.carbs).toBe(28)
    expect(item.fat).toBe(2)
    expect(item.confidence).toBe(0.92)
  })
})
