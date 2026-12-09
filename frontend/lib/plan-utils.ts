import type {
  DietType,
  EquipmentType,
  GeneratePlanInput,
  MealType,
  PlanDay,
  PlanMeal,
  PlanWorkout,
  Profile,
  WeeklyPlan,
} from "@/types"

interface MealTemplate {
  id: string
  mealType: MealType
  title: string
  description: string
  ingredients: string[]
  /** Base calories before scaling to user's daily target */
  kcal: number
  protein: number
  carbs: number
  fat: number
  /** Diet types allowed to eat this meal */
  diets: DietType[]
  /** Allergen keywords (lowercase) to exclude when present in profile.allergies */
  allergens: string[]
}

const ALL_DIETS: DietType[] = [
  "non_veg",
  "balanced",
  "high_protein",
  "keto",
  "eggetarian",
  "vegetarian",
  "vegan",
]

const VEG_FRIENDLY: DietType[] = [
  "non_veg",
  "balanced",
  "high_protein",
  "eggetarian",
  "vegetarian",
]

const EGG_FRIENDLY: DietType[] = [
  "non_veg",
  "balanced",
  "high_protein",
  "eggetarian",
]

export const MEAL_TEMPLATES: MealTemplate[] = [
  // ---- BREAKFAST ----
  {
    id: "bf_chilla",
    mealType: "breakfast",
    title: "Moong Dal Chilla & Mint Chutney",
    description: "2 savory lentil pancakes with fresh coriander-mint chutney.",
    ingredients: ["Moong Dal", "Onion", "Tomato", "Fresh Coriander", "Olive Oil"],
    kcal: 420,
    protein: 24,
    carbs: 54,
    fat: 11,
    diets: ALL_DIETS,
    allergens: [],
  },
  {
    id: "bf_poha_eggs",
    mealType: "breakfast",
    title: "Vegetable Poha & Boiled Eggs",
    description: "Flattened rice cooked with peas, turmeric, and 2 boiled eggs.",
    ingredients: ["Poha (Flattened Rice)", "Green Peas", "Onion", "Eggs", "Lemon"],
    kcal: 440,
    protein: 22,
    carbs: 52,
    fat: 14,
    diets: EGG_FRIENDLY,
    allergens: ["eggs"],
  },
  {
    id: "bf_oats_curd",
    mealType: "breakfast",
    title: "Oats, Banana & Curd Bowl",
    description: "Warm rolled oats topped with sliced banana and chilled curd.",
    ingredients: ["Rolled Oats", "Banana", "Curd (Plain Yogurt)", "Chia Seeds"],
    kcal: 430,
    protein: 18,
    carbs: 64,
    fat: 10,
    diets: VEG_FRIENDLY,
    allergens: ["dairy"],
  },
  {
    id: "bf_idli_sambar",
    mealType: "breakfast",
    title: "Steamed Idli & Vegetable Sambar",
    description: "3 soft steamed rice-lentil cakes with hot drumstick sambar.",
    ingredients: ["Idli Batter", "Toor Dal", "Mixed Vegetables", "Sambar Masala"],
    kcal: 410,
    protein: 16,
    carbs: 72,
    fat: 6,
    diets: ALL_DIETS,
    allergens: [],
  },
  {
    id: "bf_tofu_scramble",
    mealType: "breakfast",
    title: "Spiced Tofu Bhurji & Rice Toast",
    description: "Crumbled tofu sautéed with peppers, turmeric, and gluten-free toast.",
    ingredients: ["Firm Tofu", "Bell Peppers", "Onion", "Tomato", "Olive Oil"],
    kcal: 425,
    protein: 26,
    carbs: 36,
    fat: 18,
    diets: ALL_DIETS,
    allergens: ["soy"],
  },

  // ---- LUNCH ----
  {
    id: "ln_roti_dal_paneer",
    mealType: "lunch",
    title: "Whole Wheat Roti, Dal Tadka & Paneer",
    description: "2 whole wheat rotis with yellow dal tadka and grilled paneer.",
    ingredients: ["Whole Wheat Flour", "Toor Dal", "Paneer", "Tomato", "Spinach"],
    kcal: 680,
    protein: 36,
    carbs: 78,
    fat: 22,
    diets: VEG_FRIENDLY,
    allergens: ["gluten", "dairy"],
  },
  {
    id: "ln_chicken_rice",
    mealType: "lunch",
    title: "Grilled Chicken Breast, Brown Rice & Dal",
    description: "Herb-spiced chicken breast paired with brown rice and dal.",
    ingredients: ["Chicken Breast", "Brown Rice", "Toor Dal", "Cucumber", "Olive Oil"],
    kcal: 690,
    protein: 48,
    carbs: 72,
    fat: 18,
    diets: ["non_veg", "balanced", "high_protein"],
    allergens: [],
  },
  {
    id: "ln_chole_rice",
    mealType: "lunch",
    title: "Chole, Steamed Basmati Rice & Salad",
    description: "Spiced chickpea curry served with basmati rice and cucumber kachumber.",
    ingredients: ["Chickpeas", "Basmati Rice", "Onion", "Tomato", "Cucumber"],
    kcal: 670,
    protein: 24,
    carbs: 102,
    fat: 14,
    diets: ALL_DIETS,
    allergens: [],
  },
  {
    id: "ln_rajma_rice",
    mealType: "lunch",
    title: "Rajma Masala & Steamed Rice Bowl",
    description: "Slow-simmered red kidney beans with fragrant rice and greens.",
    ingredients: ["Kidney Beans (Rajma)", "Basmati Rice", "Tomato", "Onion", "Spinach"],
    kcal: 660,
    protein: 25,
    carbs: 100,
    fat: 13,
    diets: ALL_DIETS,
    allergens: [],
  },

  // ---- SNACK ----
  {
    id: "sn_apple_almonds",
    mealType: "snack",
    title: "Crisp Apple & Roasted Almonds",
    description: "Fresh sliced apple paired with lightly salted almonds.",
    ingredients: ["Apple", "Roasted Almonds"],
    kcal: 250,
    protein: 7,
    carbs: 28,
    fat: 13,
    diets: ALL_DIETS,
    allergens: ["tree nuts"],
  },
  {
    id: "sn_banana_sprouts",
    mealType: "snack",
    title: "Banana & Moong Sprouts Chaat",
    description: "Fresh banana plus lemon-spiced sprouted moong salad.",
    ingredients: ["Banana", "Moong Sprouts", "Tomato", "Lemon"],
    kcal: 245,
    protein: 11,
    carbs: 48,
    fat: 2,
    diets: ALL_DIETS,
    allergens: [],
  },
  {
    id: "sn_curd_berries",
    mealType: "snack",
    title: "Greek Yogurt & Chia Seed Cup",
    description: "Thick low-fat yogurt with chia seeds and sliced apple.",
    ingredients: ["Greek Yogurt", "Chia Seeds", "Apple"],
    kcal: 240,
    protein: 19,
    carbs: 24,
    fat: 6,
    diets: VEG_FRIENDLY,
    allergens: ["dairy"],
  },
  {
    id: "sn_eggs_fruit",
    mealType: "snack",
    title: "2 Boiled Eggs & Banana",
    description: "Quick post-workout protein and potassium recovery snack.",
    ingredients: ["Eggs", "Banana"],
    kcal: 255,
    protein: 14,
    carbs: 26,
    fat: 11,
    diets: EGG_FRIENDLY,
    allergens: ["eggs"],
  },

  // ---- DINNER ----
  {
    id: "dn_palak_paneer_roti",
    mealType: "dinner",
    title: "Palak Paneer, 2 Rotis & Cucumber Salad",
    description: "Creamy spinach paneer curry with whole wheat rotis.",
    ingredients: ["Spinach", "Paneer", "Whole Wheat Flour", "Cucumber", "Tomato"],
    kcal: 610,
    protein: 30,
    carbs: 64,
    fat: 24,
    diets: VEG_FRIENDLY,
    allergens: ["dairy", "gluten"],
  },
  {
    id: "dn_salmon_rice",
    mealType: "dinner",
    title: "Grilled Salmon, Brown Rice & Mixed Veg",
    description: "Omega-rich salmon fillet with steamed veggies and brown rice.",
    ingredients: ["Salmon Fillet", "Brown Rice", "Bell Peppers", "Spinach", "Olive Oil"],
    kcal: 620,
    protein: 40,
    carbs: 54,
    fat: 24,
    diets: ["non_veg", "balanced", "high_protein"],
    allergens: ["fish", "shellfish"],
  },
  {
    id: "dn_dosa_sambar",
    mealType: "dinner",
    title: "Crispy Masala Dosa & Sambar",
    description: "Fermented lentil-rice crepe with spiced potato filling and sambar.",
    ingredients: ["Dosa Batter", "Potatoes", "Toor Dal", "Mixed Vegetables", "Sambar Masala"],
    kcal: 600,
    protein: 18,
    carbs: 96,
    fat: 14,
    diets: ALL_DIETS,
    allergens: [],
  },
  {
    id: "dn_tofu_quinoa_bowl",
    mealType: "dinner",
    title: "Herb Tofu & Chickpea Rice Bowl",
    description: "Pan-seared tofu, roasted chickpeas, brown rice, and greens.",
    ingredients: ["Firm Tofu", "Chickpeas", "Brown Rice", "Spinach", "Olive Oil"],
    kcal: 595,
    protein: 32,
    carbs: 72,
    fat: 18,
    diets: ALL_DIETS,
    allergens: ["soy"],
  },
]

function matchesDietAndAllergies(
  template: MealTemplate,
  dietType: DietType,
  allergies: string[]
): boolean {
  const normalizedDiet: DietType =
    dietType === "balanced" || dietType === "high_protein" || dietType === "keto"
      ? dietType
      : dietType

  if (!template.diets.includes(normalizedDiet)) {
    return false
  }

  const lowerAllergies = allergies.map((a) => a.trim().toLowerCase()).filter(Boolean)
  if (lowerAllergies.length === 0) return true

  for (const allergy of lowerAllergies) {
    if (template.allergens.some((a) => a.includes(allergy) || allergy.includes(a))) {
      return false
    }
    if (
      template.ingredients.some((ing) => ing.toLowerCase().includes(allergy))
    ) {
      return false
    }
  }

  return true
}

function getPoolForMealType(
  mealType: MealType,
  dietType: DietType,
  allergies: string[]
): MealTemplate[] {
  const strict = MEAL_TEMPLATES.filter(
    (t) =>
      t.mealType === mealType &&
      matchesDietAndAllergies(t, dietType, allergies)
  )

  if (strict.length > 0) return strict

  // Fallback keeping diet intact if overly restrictive allergy combo
  const dietOnly = MEAL_TEMPLATES.filter(
    (t) => t.mealType === mealType && t.diets.includes(dietType)
  )
  return dietOnly.length > 0
    ? dietOnly
    : MEAL_TEMPLATES.filter((t) => t.mealType === mealType)
}

function scaleTemplateToKcal(
  template: MealTemplate,
  targetMealKcal: number
): PlanMeal {
  const factor = targetMealKcal / Math.max(1, template.kcal)
  return {
    mealType: template.mealType,
    title: template.title,
    description: template.description,
    ingredients: [...template.ingredients],
    kcal: Math.round(template.kcal * factor),
    protein: Math.round(template.protein * factor),
    carbs: Math.round(template.carbs * factor),
    fat: Math.round(template.fat * factor),
  }
}

function buildWorkoutsForWeek(
  workoutDaysPerWeek: number,
  equipment: EquipmentType
): PlanWorkout[] {
  const clampedDays = Math.min(6, Math.max(2, workoutDaysPerWeek))

  const strengthTemplates: Record<EquipmentType, PlanWorkout[]> = {
    none: [
      {
        title: "Bodyweight Upper Body",
        focus: "Push-ups, Rows & Core",
        durationMin: 35,
        isRestDay: false,
        exercises: [
          { name: "Incline or Standard Push-Ups", sets: 3, reps: "10-15", restSeconds: 60 },
          { name: "Inverted / Towel Rows", sets: 3, reps: "10-12", restSeconds: 60 },
          { name: "Pike Shoulder Push-Ups", sets: 3, reps: "8-10", restSeconds: 60 },
          { name: "Forearm Plank", sets: 3, reps: "45 sec", restSeconds: 45 },
        ],
      },
      {
        title: "Bodyweight Lower & Glutes",
        focus: "Quads, Hamstrings & Balance",
        durationMin: 35,
        isRestDay: false,
        exercises: [
          { name: "Tempo Bodyweight Squats", sets: 3, reps: "15", restSeconds: 60 },
          { name: "Reverse Lunges", sets: 3, reps: "12 / leg", restSeconds: 60 },
          { name: "Single-Leg Glute Bridges", sets: 3, reps: "12 / leg", restSeconds: 45 },
        ],
      },
      {
        title: "Full-Body Conditioning",
        focus: "Stamina & Core Stability",
        durationMin: 30,
        isRestDay: false,
        exercises: [
          { name: "Jumping Jacks / Step-Jacks", sets: 3, reps: "40 sec", restSeconds: 30 },
          { name: "Mountain Climbers", sets: 3, reps: "30 sec", restSeconds: 45 },
          { name: "Dead Bugs", sets: 3, reps: "12 / side", restSeconds: 45 },
        ],
      },
    ],
    home: [
      {
        title: "Upper Body Dumbbells",
        focus: "Chest, Back & Shoulders",
        durationMin: 45,
        isRestDay: false,
        exercises: [
          { name: "Dumbbell Floor Press", sets: 3, reps: "10-12", restSeconds: 60 },
          { name: "Single-Arm Dumbbell Row", sets: 3, reps: "10-12", restSeconds: 60 },
          { name: "Seated Overhead Press", sets: 3, reps: "10", restSeconds: 60 },
        ],
      },
      {
        title: "Lower Body & Core",
        focus: "Quads, Hamstrings & Abs",
        durationMin: 45,
        isRestDay: false,
        exercises: [
          { name: "Dumbbell Goblet Squats", sets: 3, reps: "12", restSeconds: 75 },
          { name: "Dumbbell Romanian Deadlifts", sets: 3, reps: "10-12", restSeconds: 75 },
          { name: "Forearm Plank", sets: 3, reps: "45 sec", restSeconds: 45 },
        ],
      },
      {
        title: "Full Body Circuit",
        focus: "Strength & Conditioning",
        durationMin: 40,
        isRestDay: false,
        exercises: [
          { name: "Dumbbell Thrusters", sets: 3, reps: "12", restSeconds: 60 },
          { name: "Walking Lunges", sets: 3, reps: "10 / leg", restSeconds: 60 },
          { name: "Hammer Curls", sets: 3, reps: "12", restSeconds: 45 },
        ],
      },
    ],
    gym: [
      {
        title: "Push Strength (Chest & Shoulders)",
        focus: "Pressing & Triceps",
        durationMin: 50,
        isRestDay: false,
        exercises: [
          { name: "Barbell or Dumbbell Bench Press", sets: 4, reps: "8-10", restSeconds: 90 },
          { name: "Incline Dumbbell Press", sets: 3, reps: "10", restSeconds: 60 },
          { name: "Cable Tricep Pushdowns", sets: 3, reps: "12", restSeconds: 45 },
        ],
      },
      {
        title: "Pull Strength (Back & Biceps)",
        focus: "Upper Back & Posture",
        durationMin: 50,
        isRestDay: false,
        exercises: [
          { name: "Lat Pulldown or Pull-Ups", sets: 4, reps: "8-10", restSeconds: 75 },
          { name: "Seated Cable Row", sets: 3, reps: "10-12", restSeconds: 60 },
          { name: "Face Pulls", sets: 3, reps: "15", restSeconds: 45 },
        ],
      },
      {
        title: "Leg Day & Core",
        focus: "Squats, Posterior Chain & Abs",
        durationMin: 50,
        isRestDay: false,
        exercises: [
          { name: "Barbell / Leg Press Squat", sets: 4, reps: "8-10", restSeconds: 90 },
          { name: "Romanian Deadlift", sets: 3, reps: "10", restSeconds: 75 },
          { name: "Hanging Knee Raises", sets: 3, reps: "12", restSeconds: 45 },
        ],
      },
    ],
  }

  const restDay: PlanWorkout = {
    title: "Rest & Active Recovery",
    focus: "Light walk, stretching & hydration",
    durationMin: 20,
    isRestDay: true,
    exercises: [],
  }

  const cardioDay: PlanWorkout = {
    title: "Zone 2 Cardio & Mobility",
    focus: "Aerobic base & hip mobility",
    durationMin: 35,
    isRestDay: false,
    exercises: [
      { name: "Brisk Walk, Cycling, or Jog", sets: 1, reps: "30 min", restSeconds: 0 },
      { name: "Full-Body Mobility Flow", sets: 1, reps: "5 min", restSeconds: 0 },
    ],
  }

  const activeTemplates = strengthTemplates[equipment]
  const activeDaySlots = new Set<number>()
  // Spread active workout days evenly across Monday (0) .. Sunday (6)
  const preferredOrder = [0, 1, 3, 4, 5, 2, 6]
  for (let i = 0; i < clampedDays; i++) {
    activeDaySlots.add(preferredOrder[i])
  }

  let workoutCursor = 0
  return Array.from({ length: 7 }, (_, dayIdx) => {
    if (!activeDaySlots.has(dayIdx)) {
      return restDay
    }
    const workout =
      workoutCursor === 3 || workoutCursor === 5
        ? cardioDay
        : activeTemplates[workoutCursor % activeTemplates.length]
    workoutCursor++
    return workout
  })
}

const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
]

function formatTodayLocal(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const d = String(now.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/**
 * Generates a full 7-day meal + workout plan tailored to the user's calorie target,
 * diet type, allergies, workout frequency, and equipment.
 */
export function buildWeeklyPlanForProfile(
  profile: Profile,
  options: GeneratePlanInput = {}
): WeeklyPlan {
  const dietType = options.dietType ?? profile.dietType
  const allergies = options.allergies ?? profile.allergies
  const workoutDaysPerWeek = options.workoutDaysPerWeek ?? 5
  const equipment = options.equipment ?? "home"

  const targetKcal = profile.targetKcal
  // Standard daily calorie distribution across 4 meals
  const mealShares: Record<MealType, number> = {
    breakfast: 0.23,
    lunch: 0.34,
    snack: 0.13,
    dinner: 0.30,
  }

  const breakfastPool = getPoolForMealType("breakfast", dietType, allergies)
  const lunchPool = getPoolForMealType("lunch", dietType, allergies)
  const snackPool = getPoolForMealType("snack", dietType, allergies)
  const dinnerPool = getPoolForMealType("dinner", dietType, allergies)
  const workouts = buildWorkoutsForWeek(workoutDaysPerWeek, equipment)

  const days: PlanDay[] = DAY_NAMES.map((dayName, idx) => {
    const meals: PlanMeal[] = [
      scaleTemplateToKcal(
        breakfastPool[idx % breakfastPool.length],
        targetKcal * mealShares.breakfast
      ),
      scaleTemplateToKcal(
        lunchPool[idx % lunchPool.length],
        targetKcal * mealShares.lunch
      ),
      scaleTemplateToKcal(
        snackPool[idx % snackPool.length],
        targetKcal * mealShares.snack
      ),
      scaleTemplateToKcal(
        dinnerPool[idx % dinnerPool.length],
        targetKcal * mealShares.dinner
      ),
    ]

    const totalKcal = meals.reduce((sum, meal) => sum + meal.kcal, 0)

    return {
      dayName,
      dayIndex: idx,
      meals,
      workout: workouts[idx],
      totalKcal,
    }
  })

  return {
    id: `plan_${Math.random().toString(36).slice(2, 10)}`,
    weekStart: formatTodayLocal(),
    goal: profile.goal,
    dailyTargetKcal: targetKcal,
    days,
    createdAt: new Date().toISOString(),
  }
}

/**
 * Returns an alternative meal of the same mealType and similar calories,
 * respecting the user's diet and allergies.
 */
export function getAlternativePlanMeal(
  currentMeal: PlanMeal,
  dietType: DietType = "non_veg",
  allergies: string[] = []
): PlanMeal {
  const pool = getPoolForMealType(currentMeal.mealType, dietType, allergies)
  const candidates = pool.filter((item) => item.title !== currentMeal.title)
  const chosen =
    candidates.length > 0
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : pool[0]

  return scaleTemplateToKcal(chosen, currentMeal.kcal)
}

/**
 * Checks whether a day's total calories fall within +/-10% of the daily target.
 */
export function isDayWithinTarget(
  totalKcal: number,
  targetKcal: number
): boolean {
  if (targetKcal <= 0) return false
  return Math.abs(totalKcal - targetKcal) <= targetKcal * 0.1
}

export type GroceryCategory =
  | "Produce"
  | "Proteins & Dairy"
  | "Grains & Legumes"
  | "Pantry & Spices"

export interface GroceryItem {
  key: string
  name: string
  count: number
  category: GroceryCategory
}

const PRODUCE_KEYWORDS = [
  "onion",
  "tomato",
  "spinach",
  "cucumber",
  "pepper",
  "lemon",
  "apple",
  "banana",
  "coriander",
  "peas",
  "potato",
  "vegetable",
  "sprout",
]

const PROTEIN_DAIRY_KEYWORDS = [
  "paneer",
  "curd",
  "yogurt",
  "egg",
  "chicken",
  "salmon",
  "tofu",
]

const GRAIN_LEGUME_KEYWORDS = [
  "rice",
  "roti",
  "flour",
  "dal",
  "oat",
  "poha",
  "idli",
  "dosa",
  "chickpea",
  "rajma",
  "bean",
]

function categorizeIngredient(name: string): GroceryCategory {
  const lower = name.toLowerCase()
  if (PRODUCE_KEYWORDS.some((kw) => lower.includes(kw))) return "Produce"
  if (PROTEIN_DAIRY_KEYWORDS.some((kw) => lower.includes(kw)))
    return "Proteins & Dairy"
  if (GRAIN_LEGUME_KEYWORDS.some((kw) => lower.includes(kw)))
    return "Grains & Legumes"
  return "Pantry & Spices"
}

/**
 * Aggregates and deduplicates ingredients across all 7 days of a WeeklyPlan,
 * returning them grouped by grocery aisle category.
 */
export function buildGroceryList(
  plan: WeeklyPlan
): Record<GroceryCategory, GroceryItem[]> {
  const counts = new Map<string, GroceryItem>()

  for (const day of plan.days) {
    for (const meal of day.meals) {
      for (const ingredient of meal.ingredients) {
        const clean = ingredient.trim()
        if (!clean) continue
        const key = clean.toLowerCase()
        const existing = counts.get(key)
        if (existing) {
          existing.count += 1
        } else {
          counts.set(key, {
            key,
            name: clean,
            count: 1,
            category: categorizeIngredient(clean),
          })
        }
      }
    }
  }

  const grouped: Record<GroceryCategory, GroceryItem[]> = {
    Produce: [],
    "Proteins & Dairy": [],
    "Grains & Legumes": [],
    "Pantry & Spices": [],
  }

  for (const item of counts.values()) {
    grouped[item.category].push(item)
  }

  for (const category of Object.keys(grouped) as GroceryCategory[]) {
    grouped[category].sort((a, b) => a.name.localeCompare(b.name))
  }

  return grouped
}
