import {
  buildFoodItemFromDatabase,
  computeNutritionTargets,
  sumMealTotals,
} from "@/lib/nutrition"
import { buildWeeklyPlanForProfile } from "@/lib/plan-utils"
import { ApiError } from "@/lib/api/client"
import type {
  AddWeightInput,
  AdminStats,
  AnalyzeMealResponse,
  AuthResponse,
  ChatMessage,
  CreateFoodInput,
  CreateMealInput,
  DailyCaloriePoint,
  DashboardToday,
  FoodDatabaseItem,
  FoodItem,
  GeneratePlanInput,
  LoginInput,
  MealLog,
  Profile,
  ProfileInput,
  ProgressRange,
  ProgressResponse,
  RegisterInput,
  SendChatResponse,
  UpdateMealInput,
  User,
  WaterStatus,
  WeeklyPlan,
  WeightEntry,
} from "@/types"

const MOCK_DB_KEY = "fitcoach_mock_db_v1"

interface MockUserRecord extends User {
  password: string
}

interface MockDatabase {
  users: MockUserRecord[]
  currentUserId: string | null
  profiles: Record<string, Profile>
  foods: FoodDatabaseItem[]
  mealsByUser: Record<string, MealLog[]>
  waterByUserDate: Record<string, Record<string, number>>
  plansByUser: Record<string, WeeklyPlan>
  weightsByUser: Record<string, WeightEntry[]>
  chatsByUser: Record<string, ChatMessage[]>
}

let memoryFallbackDb: MockDatabase | null = null

/**
 * Helper to return today's date in YYYY-MM-DD local format.
 */
function getTodayDateString(offsetDays = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function toLocalDateString(isoString: string): string {
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return isoString.slice(0, 10)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Artificial network latency helper (400-1200ms by default, ~1500ms for meal AI).
 * Skips delay during Vitest unit tests so test suites execute quickly.
 */
async function simulateLatency(minMs = 400, maxMs = 1200): Promise<void> {
  if (
    typeof process !== "undefined" &&
    (process.env.VITEST === "true" || process.env.NODE_ENV === "test")
  ) {
    return
  }

  const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs
  await new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * 30 seeded common foods (including Indian staples and everyday fitness foods).
 * All values are per 100g so portion calories follow: kcal = kcalPer100g * grams / 100.
 */
export const SEED_FOODS: FoodDatabaseItem[] = [
  {
    id: "food_roti",
    name: "Roti (Whole Wheat)",
    category: "Indian Breads",
    kcalPer100g: 297,
    proteinPer100g: 9.8,
    carbsPer100g: 56.0,
    fatPer100g: 3.7,
    defaultServingGrams: 70,
  },
  {
    id: "food_dal",
    name: "Dal Tadka",
    category: "Indian Lentils",
    kcalPer100g: 118,
    proteinPer100g: 6.4,
    carbsPer100g: 15.2,
    fatPer100g: 3.6,
    defaultServingGrams: 180,
  },
  {
    id: "food_paneer_butter_masala",
    name: "Paneer Butter Masala",
    category: "Indian Curries",
    kcalPer100g: 215,
    proteinPer100g: 8.5,
    carbsPer100g: 9.4,
    fatPer100g: 16.2,
    defaultServingGrams: 160,
  },
  {
    id: "food_rice",
    name: "Steamed Basmati Rice",
    category: "Grains",
    kcalPer100g: 130,
    proteinPer100g: 2.7,
    carbsPer100g: 28.2,
    fatPer100g: 0.3,
    defaultServingGrams: 150,
  },
  {
    id: "food_idli",
    name: "Idli",
    category: "South Indian",
    kcalPer100g: 146,
    proteinPer100g: 4.5,
    carbsPer100g: 30.2,
    fatPer100g: 0.7,
    defaultServingGrams: 120,
  },
  {
    id: "food_dosa",
    name: "Masala Dosa",
    category: "South Indian",
    kcalPer100g: 185,
    proteinPer100g: 4.4,
    carbsPer100g: 29.5,
    fatPer100g: 5.5,
    defaultServingGrams: 150,
  },
  {
    id: "food_sambar",
    name: "Sambar",
    category: "South Indian",
    kcalPer100g: 64,
    proteinPer100g: 2.9,
    carbsPer100g: 9.8,
    fatPer100g: 1.5,
    defaultServingGrams: 180,
  },
  {
    id: "food_poha",
    name: "Vegetable Poha",
    category: "Indian Breakfast",
    kcalPer100g: 138,
    proteinPer100g: 2.8,
    carbsPer100g: 25.0,
    fatPer100g: 3.1,
    defaultServingGrams: 160,
  },
  {
    id: "food_chole",
    name: "Chole (Chickpea Curry)",
    category: "Indian Curries",
    kcalPer100g: 164,
    proteinPer100g: 7.5,
    carbsPer100g: 21.8,
    fatPer100g: 5.2,
    defaultServingGrams: 180,
  },
  {
    id: "food_curd",
    name: "Curd (Plain Yogurt)",
    category: "Dairy",
    kcalPer100g: 61,
    proteinPer100g: 3.5,
    carbsPer100g: 4.7,
    fatPer100g: 3.3,
    defaultServingGrams: 150,
  },
  {
    id: "food_banana",
    name: "Banana",
    category: "Fruits",
    kcalPer100g: 89,
    proteinPer100g: 1.1,
    carbsPer100g: 22.8,
    fatPer100g: 0.3,
    defaultServingGrams: 118,
  },
  {
    id: "food_egg",
    name: "Boiled Egg",
    category: "Protein",
    kcalPer100g: 155,
    proteinPer100g: 12.6,
    carbsPer100g: 1.1,
    fatPer100g: 10.6,
    defaultServingGrams: 100,
  },
  {
    id: "food_chicken_breast",
    name: "Grilled Chicken Breast",
    category: "Protein",
    kcalPer100g: 165,
    proteinPer100g: 31.0,
    carbsPer100g: 0.0,
    fatPer100g: 3.6,
    defaultServingGrams: 150,
  },
  {
    id: "food_oats",
    name: "Oatmeal (Cooked)",
    category: "Breakfast",
    kcalPer100g: 71,
    proteinPer100g: 2.5,
    carbsPer100g: 12.0,
    fatPer100g: 1.5,
    defaultServingGrams: 220,
  },
  {
    id: "food_rajma",
    name: "Rajma (Kidney Bean Curry)",
    category: "Indian Curries",
    kcalPer100g: 134,
    proteinPer100g: 7.2,
    carbsPer100g: 19.6,
    fatPer100g: 2.8,
    defaultServingGrams: 180,
  },
  {
    id: "food_palak_paneer",
    name: "Palak Paneer",
    category: "Indian Curries",
    kcalPer100g: 170,
    proteinPer100g: 8.8,
    carbsPer100g: 6.4,
    fatPer100g: 12.1,
    defaultServingGrams: 170,
  },
  {
    id: "food_moong_chilla",
    name: "Moong Dal Chilla",
    category: "Indian Breakfast",
    kcalPer100g: 152,
    proteinPer100g: 9.2,
    carbsPer100g: 19.8,
    fatPer100g: 3.9,
    defaultServingGrams: 130,
  },
  {
    id: "food_upma",
    name: "Rava Upma",
    category: "South Indian",
    kcalPer100g: 148,
    proteinPer100g: 3.6,
    carbsPer100g: 24.5,
    fatPer100g: 4.1,
    defaultServingGrams: 160,
  },
  {
    id: "food_brown_rice",
    name: "Cooked Brown Rice",
    category: "Grains",
    kcalPer100g: 112,
    proteinPer100g: 2.6,
    carbsPer100g: 23.5,
    fatPer100g: 0.9,
    defaultServingGrams: 150,
  },
  {
    id: "food_greek_yogurt",
    name: "Greek Yogurt (Low Fat)",
    category: "Dairy",
    kcalPer100g: 73,
    proteinPer100g: 9.9,
    carbsPer100g: 3.9,
    fatPer100g: 1.9,
    defaultServingGrams: 150,
  },
  {
    id: "food_paneer_bhurji",
    name: "Paneer Bhurji",
    category: "Protein",
    kcalPer100g: 205,
    proteinPer100g: 13.4,
    carbsPer100g: 4.2,
    fatPer100g: 15.1,
    defaultServingGrams: 140,
  },
  {
    id: "food_sprouts_salad",
    name: "Moong Sprouts Salad",
    category: "Salads",
    kcalPer100g: 78,
    proteinPer100g: 6.8,
    carbsPer100g: 12.4,
    fatPer100g: 0.5,
    defaultServingGrams: 140,
  },
  {
    id: "food_almonds",
    name: "Roasted Almonds",
    category: "Nuts & Seeds",
    kcalPer100g: 579,
    proteinPer100g: 21.2,
    carbsPer100g: 21.6,
    fatPer100g: 49.9,
    defaultServingGrams: 25,
  },
  {
    id: "food_peanut_butter",
    name: "Natural Peanut Butter",
    category: "Nuts & Seeds",
    kcalPer100g: 588,
    proteinPer100g: 25.1,
    carbsPer100g: 20.0,
    fatPer100g: 50.0,
    defaultServingGrams: 20,
  },
  {
    id: "food_apple",
    name: "Apple",
    category: "Fruits",
    kcalPer100g: 52,
    proteinPer100g: 0.3,
    carbsPer100g: 13.8,
    fatPer100g: 0.2,
    defaultServingGrams: 160,
  },
  {
    id: "food_whole_wheat_bread",
    name: "Whole Wheat Bread",
    category: "Bread & Grains",
    kcalPer100g: 247,
    proteinPer100g: 12.9,
    carbsPer100g: 41.3,
    fatPer100g: 3.4,
    defaultServingGrams: 60,
  },
  {
    id: "food_whey_shake",
    name: "Whey Protein Shake (Water)",
    category: "Supplements",
    kcalPer100g: 40,
    proteinPer100g: 8.2,
    carbsPer100g: 1.0,
    fatPer100g: 0.4,
    defaultServingGrams: 300,
  },
  {
    id: "food_salmon",
    name: "Grilled Salmon Fillet",
    category: "Protein",
    kcalPer100g: 208,
    proteinPer100g: 20.4,
    carbsPer100g: 0.0,
    fatPer100g: 13.4,
    defaultServingGrams: 140,
  },
  {
    id: "food_mixed_sabzi",
    name: "Mixed Vegetable Sabzi",
    category: "Vegetables",
    kcalPer100g: 88,
    proteinPer100g: 2.6,
    carbsPer100g: 10.5,
    fatPer100g: 4.1,
    defaultServingGrams: 150,
  },
  {
    id: "food_tofu_stir_fry",
    name: "Spiced Tofu Bhurji",
    category: "Protein",
    kcalPer100g: 124,
    proteinPer100g: 12.5,
    carbsPer100g: 3.8,
    fatPer100g: 6.7,
    defaultServingGrams: 150,
  },
]

function buildSeedWeeklyPlan(
  profile: Profile,
  options?: GeneratePlanInput
): WeeklyPlan {
  return buildWeeklyPlanForProfile(profile, options)
}

function createInitialDatabase(): MockDatabase {
  const defaultUserId = "user_athlete_1"
  const adminUserId = "user_admin_1"

  const profileInput: ProfileInput = {
    age: 24,
    gender: "male",
    heightCm: 175,
    weightKg: 74,
    activityLevel: "moderate",
    goal: "lose",
    dietType: "non_veg",
    allergies: [],
  }
  const computed = computeNutritionTargets(profileInput)
  const athleteProfile: Profile = {
    userId: defaultUserId,
    ...profileInput,
    targetKcal: computed.targetKcal,
    targetProtein: computed.protein,
    targetCarbs: computed.carbs,
    targetFat: computed.fat,
    updatedAt: new Date().toISOString(),
  }

  const today = getTodayDateString(0)
  const yesterday = getTodayDateString(-1)

  const breakfastItems: FoodItem[] = [
    buildFoodItemFromDatabase(SEED_FOODS[7], 170, 0.94), // Poha
    buildFoodItemFromDatabase(SEED_FOODS[11], 100, 0.96), // Boiled Egg
  ]
  const lunchItems: FoodItem[] = [
    buildFoodItemFromDatabase(SEED_FOODS[0], 75, 0.92), // Roti
    buildFoodItemFromDatabase(SEED_FOODS[1], 180, 0.91), // Dal Tadka
    buildFoodItemFromDatabase(SEED_FOODS[9], 120, 0.89), // Curd
  ]
  const yesterdayDinnerItems: FoodItem[] = [
    buildFoodItemFromDatabase(SEED_FOODS[4], 150, 0.93), // Idli
    buildFoodItemFromDatabase(SEED_FOODS[6], 200, 0.88), // Sambar
  ]

  const meals: MealLog[] = [
    {
      id: "meal_seed_1",
      photoUrl: "",
      mealType: "breakfast",
      loggedAt: `${today}T08:30:00.000Z`,
      items: breakfastItems,
      totals: sumMealTotals(breakfastItems),
    },
    {
      id: "meal_seed_2",
      photoUrl: "",
      mealType: "lunch",
      loggedAt: `${today}T13:15:00.000Z`,
      items: lunchItems,
      totals: sumMealTotals(lunchItems),
    },
    {
      id: "meal_seed_3",
      photoUrl: "",
      mealType: "dinner",
      loggedAt: `${yesterday}T20:10:00.000Z`,
      items: yesterdayDinnerItems,
      totals: sumMealTotals(yesterdayDinnerItems),
    },
  ]

  const weightEntries: WeightEntry[] = [
    { id: "wt_1", date: getTodayDateString(-30), weightKg: 76.6, note: "Month start" },
    { id: "wt_2", date: getTodayDateString(-28), weightKg: 76.4 },
    { id: "wt_3", date: getTodayDateString(-25), weightKg: 76.1 },
    { id: "wt_4", date: getTodayDateString(-23), weightKg: 76.2 },
    { id: "wt_5", date: getTodayDateString(-21), weightKg: 75.8, note: "Consistent week" },
    { id: "wt_6", date: getTodayDateString(-18), weightKg: 75.6 },
    { id: "wt_7", date: getTodayDateString(-16), weightKg: 75.3 },
    { id: "wt_8", date: getTodayDateString(-14), weightKg: 75.1 },
    { id: "wt_9", date: getTodayDateString(-12), weightKg: 74.9 },
    { id: "wt_10", date: getTodayDateString(-10), weightKg: 74.7 },
    { id: "wt_11", date: getTodayDateString(-8), weightKg: 74.6 },
    { id: "wt_12", date: getTodayDateString(-6), weightKg: 74.4, note: "Post-cardio" },
    { id: "wt_13", date: getTodayDateString(-4), weightKg: 74.2 },
    { id: "wt_14", date: getTodayDateString(-2), weightKg: 74.1 },
    { id: "wt_15", date: today, weightKg: 74.0, note: "Morning weigh-in" },
  ]

  const chats: ChatMessage[] = []

  return {
    users: [
      {
        id: defaultUserId,
        name: "Aarav Sharma",
        email: "athlete@fitcoach.app",
        password: "password123",
        role: "user",
        hasProfile: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: adminUserId,
        name: "FitCoach Admin",
        email: "admin@fitcoach.app",
        password: "admin123",
        role: "admin",
        hasProfile: true,
        createdAt: new Date().toISOString(),
      },
    ],
    currentUserId: null,
    profiles: {
      [defaultUserId]: athleteProfile,
      [adminUserId]: { ...athleteProfile, userId: adminUserId },
    },
    foods: [...SEED_FOODS],
    mealsByUser: {
      [defaultUserId]: meals,
    },
    waterByUserDate: {
      [defaultUserId]: {
        [today]: 1250,
      },
    },
    plansByUser: {
      [defaultUserId]: buildSeedWeeklyPlan(athleteProfile),
    },
    weightsByUser: {
      [defaultUserId]: weightEntries,
    },
    chatsByUser: {
      [defaultUserId]: chats,
    },
  }
}

function loadDb(): MockDatabase {
  if (typeof window === "undefined") {
    if (!memoryFallbackDb) {
      memoryFallbackDb = createInitialDatabase()
    }
    return memoryFallbackDb
  }

  const raw = window.localStorage.getItem(MOCK_DB_KEY)
  if (!raw) {
    const initial = createInitialDatabase()
    saveDb(initial)
    return initial
  }

  try {
    return JSON.parse(raw) as MockDatabase
  } catch {
    const reset = createInitialDatabase()
    saveDb(reset)
    return reset
  }
}

function saveDb(db: MockDatabase): void {
  if (typeof window === "undefined") {
    memoryFallbackDb = db
    return
  }
  window.localStorage.setItem(MOCK_DB_KEY, JSON.stringify(db))
}

function stripPassword(record: MockUserRecord): User {
  const { password: _password, ...user } = record
  void _password
  return user
}

function requireCurrentUser(db: MockDatabase): MockUserRecord {
  if (!db.currentUserId) {
    throw new ApiError("Please sign in to continue", 401)
  }
  const found = db.users.find((user) => user.id === db.currentUserId)
  if (!found) {
    throw new ApiError("Session expired. Please sign in again.", 401)
  }
  return found
}

function maybeSimulateTransientError(): void {
  if (
    typeof window !== "undefined" &&
    window.localStorage.getItem("fitcoach_simulate_network_error") === "true"
  ) {
    throw new ApiError(
      "Temporary server timeout while contacting FitCoach. Please retry.",
      503
    )
  }
}

/**
 * Resets all localStorage mock data back to the initial seeded state.
 */
export function resetMockDatabase(): void {
  const initial = createInitialDatabase()
  saveDb(initial)
}

export const mockApi = {
  // ---------------- AUTH ----------------
  async register(input: RegisterInput): Promise<AuthResponse> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const normalizedEmail = input.email.trim().toLowerCase()
    const exists = db.users.some(
      (u) => u.email.toLowerCase() === normalizedEmail
    )

    if (exists) {
      throw new ApiError("Email already registered", 409)
    }

    const newUser: MockUserRecord = {
      id: createId("user"),
      name: input.name.trim(),
      email: normalizedEmail,
      password: input.password,
      role: "user",
      hasProfile: false,
      createdAt: new Date().toISOString(),
    }

    db.users.push(newUser)
    db.currentUserId = newUser.id
    db.mealsByUser[newUser.id] = []
    db.weightsByUser[newUser.id] = []
    db.chatsByUser[newUser.id] = []
    saveDb(db)

    return {
      user: stripPassword(newUser),
      token: `mock-token-${newUser.id}`,
    }
  },

  async login(input: LoginInput): Promise<AuthResponse> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const normalizedEmail = input.email.trim().toLowerCase()
    const found = db.users.find(
      (u) =>
        u.email.toLowerCase() === normalizedEmail &&
        u.password === input.password
    )

    if (!found) {
      throw new ApiError("Invalid email or password", 401)
    }

    db.currentUserId = found.id
    saveDb(db)

    return {
      user: stripPassword(found),
      token: `mock-token-${found.id}`,
    }
  },

  async logout(): Promise<void> {
    await simulateLatency(200, 450)
    const db = loadDb()
    db.currentUserId = null
    saveDb(db)
  },

  async getMe(): Promise<User> {
    await simulateLatency(250, 550)
    const db = loadDb()
    const current = requireCurrentUser(db)
    return stripPassword(current)
  },

  async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const current = requireCurrentUser(db)
    if (current.password !== currentPassword) {
      throw new ApiError("Current password is incorrect", 400)
    }
    current.password = newPassword
    saveDb(db)
  },

  async deleteAccount(): Promise<void> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const current = requireCurrentUser(db)
    db.users = db.users.filter((u) => u.id !== current.id)
    delete db.profiles[current.id]
    delete db.mealsByUser[current.id]
    delete db.waterByUserDate[current.id]
    delete db.plansByUser[current.id]
    delete db.weightsByUser[current.id]
    delete db.chatsByUser[current.id]
    db.currentUserId = null
    saveDb(db)
  },

  // ---------------- PROFILE ----------------
  async getProfile(): Promise<Profile | null> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    return db.profiles[user.id] ?? null
  },

  async updateProfile(input: ProfileInput): Promise<Profile> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    const targets = computeNutritionTargets(input)

    const updated: Profile = {
      userId: user.id,
      ...input,
      targetKcal: targets.targetKcal,
      targetProtein: targets.protein,
      targetCarbs: targets.carbs,
      targetFat: targets.fat,
      updatedAt: new Date().toISOString(),
    }

    db.profiles[user.id] = updated
    user.hasProfile = true
    saveDb(db)

    return updated
  },

  // ---------------- MEALS ----------------
  async analyzeMeal(file: File): Promise<AnalyzeMealResponse> {
    // Realistic AI vision analysis latency (~1.5s)
    await simulateLatency(1400, 1650)
    maybeSimulateTransientError()

    const db = loadDb()
    requireCurrentUser(db)

    const isImage =
      file.type.startsWith("image/") ||
      /\.(png|jpe?g|webp|gif)$/i.test(file.name)

    if (!isImage) {
      throw new ApiError(
        "Please upload a valid meal image (JPG, PNG, or WEBP).",
        400
      )
    }

    // Pick 2 to 4 unique foods from the database
    const itemCount = Math.floor(Math.random() * 3) + 2
    const shuffled = [...db.foods].sort(() => Math.random() - 0.5)
    const selected = shuffled.slice(0, itemCount)

    const items: FoodItem[] = selected.map((food) => {
      // Vary portion size around default serving (+/- 20%)
      const factor = 0.8 + Math.random() * 0.4
      const grams = Math.max(
        20,
        Math.round((food.defaultServingGrams * factor) / 5) * 5
      )
      const confidence = Math.round((0.78 + Math.random() * 0.19) * 100) / 100
      return buildFoodItemFromDatabase(food, grams, confidence)
    })

    const photoUrl =
      typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : ""

    return {
      photoUrl,
      items,
      totals: sumMealTotals(items),
    }
  },

  async createMeal(input: CreateMealInput): Promise<MealLog> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    const items = input.items.map((item) => ({
      ...item,
      id: item.id ?? createId("item"),
    }))

    const meal: MealLog = {
      id: createId("meal"),
      photoUrl: input.photoUrl ?? "",
      mealType: input.mealType,
      loggedAt: input.loggedAt ?? new Date().toISOString(),
      items,
      totals: sumMealTotals(items),
    }

    const existing = db.mealsByUser[user.id] ?? []
    db.mealsByUser[user.id] = [meal, ...existing]
    saveDb(db)

    return meal
  },

  async getMeals(date?: string): Promise<MealLog[]> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    const allMeals = db.mealsByUser[user.id] ?? []

    const filtered = date
      ? allMeals.filter((meal) => toLocalDateString(meal.loggedAt) === date)
      : allMeals

    return [...filtered].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))
  },

  async updateMeal(id: string, input: UpdateMealInput): Promise<MealLog> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    const meals = db.mealsByUser[user.id] ?? []
    const index = meals.findIndex((m) => m.id === id)

    if (index === -1) {
      throw new ApiError("Meal log not found", 404)
    }

    const current = meals[index]
    const nextItems = input.items ?? current.items
    const updated: MealLog = {
      ...current,
      mealType: input.mealType ?? current.mealType,
      loggedAt: input.loggedAt ?? current.loggedAt,
      items: nextItems,
      totals: sumMealTotals(nextItems),
    }

    meals[index] = updated
    db.mealsByUser[user.id] = meals
    saveDb(db)

    return updated
  },

  async deleteMeal(id: string): Promise<void> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    const meals = db.mealsByUser[user.id] ?? []
    const nextMeals = meals.filter((m) => m.id !== id)

    if (nextMeals.length === meals.length) {
      throw new ApiError("Meal log not found", 404)
    }

    db.mealsByUser[user.id] = nextMeals
    saveDb(db)
  },

  // ---------------- DASHBOARD ----------------
  async getDashboardToday(): Promise<DashboardToday> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    const today = getTodayDateString(0)
    const profile = db.profiles[user.id]

    const targetKcal = profile?.targetKcal ?? 2000
    const targetProtein = profile?.targetProtein ?? 130
    const targetCarbs = profile?.targetCarbs ?? 220
    const targetFat = profile?.targetFat ?? 56

    const mealsToday = (db.mealsByUser[user.id] ?? []).filter(
      (meal) => toLocalDateString(meal.loggedAt) === today
    )

    const consumedTotals = mealsToday.reduce(
      (acc, meal) => ({
        kcal: acc.kcal + meal.totals.kcal,
        protein: acc.protein + meal.totals.protein,
        carbs: acc.carbs + meal.totals.carbs,
        fat: acc.fat + meal.totals.fat,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    )

    const waterMl = db.waterByUserDate[user.id]?.[today] ?? 0
    const plan = db.plansByUser[user.id]
    const jsDay = new Date().getDay()
    const mondayFirstIndex = (jsDay + 6) % 7
    const todayPlanDay = plan?.days.find((d) => d.dayIndex === mondayFirstIndex)

    return {
      date: today,
      targetKcal,
      consumedKcal: Math.round(consumedTotals.kcal),
      remainingKcal: Math.round(targetKcal - consumedTotals.kcal),
      protein: {
        consumed: Math.round(consumedTotals.protein * 10) / 10,
        target: targetProtein,
      },
      carbs: {
        consumed: Math.round(consumedTotals.carbs * 10) / 10,
        target: targetCarbs,
      },
      fat: {
        consumed: Math.round(consumedTotals.fat * 10) / 10,
        target: targetFat,
      },
      waterMl,
      waterTargetMl: 2500,
      mealsToday,
      streakDays: mealsToday.length > 0 ? 4 : 3,
      todayWorkoutTitle: todayPlanDay?.workout.title,
      todayWorkoutDurationMin: todayPlanDay?.workout.durationMin,
    }
  },

  async addWater(ml: number): Promise<WaterStatus> {
    await simulateLatency(300, 650)
    maybeSimulateTransientError()

    if (ml === 0 || !Number.isFinite(ml)) {
      throw new ApiError("Water adjustment must be a non-zero number", 400)
    }

    const db = loadDb()
    const user = requireCurrentUser(db)
    const today = getTodayDateString(0)

    if (!db.waterByUserDate[user.id]) {
      db.waterByUserDate[user.id] = {}
    }

    const currentMl = db.waterByUserDate[user.id][today] ?? 0
    const nextMl = Math.max(0, Math.min(8000, currentMl + Math.round(ml)))
    db.waterByUserDate[user.id][today] = nextMl
    saveDb(db)

    return {
      id: createId("wtlog"),
      amountMl: Math.round(ml),
      date: today,
      waterMl: nextMl,
      waterTargetMl: 2500,
    }
  },

  async deleteWater(_waterId: string, amountMl = 250): Promise<WaterStatus> {
    await simulateLatency(200, 400)
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    const today = getTodayDateString(0)

    if (!db.waterByUserDate[user.id]) {
      db.waterByUserDate[user.id] = {}
    }

    const currentMl = db.waterByUserDate[user.id][today] ?? 0
    const nextMl = Math.max(0, currentMl - Math.abs(Math.round(amountMl)))
    db.waterByUserDate[user.id][today] = nextMl
    saveDb(db)

    return {
      date: today,
      waterMl: nextMl,
      waterTargetMl: 2500,
    }
  },

  // ---------------- PLANS ----------------
  async generatePlan(input?: GeneratePlanInput): Promise<WeeklyPlan> {
    await simulateLatency(700, 1200)
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    const profile = db.profiles[user.id]

    if (!profile) {
      throw new ApiError(
        "Complete your profile onboarding before generating a plan.",
        400
      )
    }

    const plan = buildSeedWeeklyPlan(profile, input)
    db.plansByUser[user.id] = plan
    saveDb(db)

    return plan
  },

  async getCurrentPlan(): Promise<WeeklyPlan | null> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    return db.plansByUser[user.id] ?? null
  },

  // ---------------- PROGRESS ----------------
  async addWeight(input: AddWeightInput): Promise<WeightEntry> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)

    const entry: WeightEntry = {
      id: createId("wt"),
      date: input.date ?? getTodayDateString(0),
      weightKg: Math.round(input.weightKg * 10) / 10,
      note: input.note?.trim() || undefined,
    }

    const list = db.weightsByUser[user.id] ?? []
    db.weightsByUser[user.id] = [...list, entry].sort((a, b) =>
      a.date.localeCompare(b.date)
    )
    saveDb(db)

    return entry
  },

  async getProgress(range: ProgressRange = "30d"): Promise<ProgressResponse> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    const profile = db.profiles[user.id]
    const targetKcal = profile?.targetKcal ?? 2000
    const targetProtein = profile?.targetProtein ?? 130
    const targetCarbs = profile?.targetCarbs ?? 220
    const targetFat = profile?.targetFat ?? 56

    const daysCount = range === "7d" ? 7 : range === "30d" ? 30 : 90
    const cutoffDate = getTodayDateString(-daysCount)

    const allWeights = db.weightsByUser[user.id] ?? []
    const weightEntries = allWeights.filter((w) => w.date >= cutoffDate)

    const userMeals = db.mealsByUser[user.id] ?? []
    const isSeededDemoUser = user.id === "user_athlete_1"
    const hasAnyActivity = userMeals.length > 0 || allWeights.length > 0

    const calorieHistory: DailyCaloriePoint[] = []

    if (isSeededDemoUser || hasAnyActivity) {
      const pointsCount = range === "7d" ? 7 : range === "30d" ? 30 : 30
      const stepDays = range === "90d" ? 3 : 1

      for (let i = pointsCount - 1; i >= 0; i--) {
        const offset = i * stepDays
        const dateStr = getTodayDateString(-offset)
        const dayMeals = userMeals.filter(
          (m) => toLocalDateString(m.loggedAt) === dateStr
        )

        if (dayMeals.length > 0) {
          const totals = dayMeals.reduce(
            (acc, m) => ({
              kcal: acc.kcal + m.totals.kcal,
              protein: acc.protein + m.totals.protein,
              carbs: acc.carbs + m.totals.carbs,
              fat: acc.fat + m.totals.fat,
            }),
            { kcal: 0, protein: 0, carbs: 0, fat: 0 }
          )
          calorieHistory.push({
            date: dateStr,
            consumedKcal: Math.round(totals.kcal),
            targetKcal,
            protein: Math.round(totals.protein),
            carbs: Math.round(totals.carbs),
            fat: Math.round(totals.fat),
          })
        } else if (isSeededDemoUser) {
          // Deterministic realistic variation including occasional slightly over-target days
          const pattern = [0.92, 0.96, 1.07, 0.89, 0.98, 1.04, 0.94]
          const ratio = pattern[i % pattern.length]
          calorieHistory.push({
            date: dateStr,
            consumedKcal: Math.round(targetKcal * ratio),
            targetKcal,
            protein: Math.round(targetProtein * (0.88 + (i % 3) * 0.08)),
            carbs: Math.round(targetCarbs * ratio),
            fat: Math.round(targetFat * (0.9 + (i % 4) * 0.05)),
          })
        }
      }
    }

    const startingWeightKg =
      weightEntries[0]?.weightKg ?? profile?.weightKg ?? 74
    const currentWeightKg =
      weightEntries[weightEntries.length - 1]?.weightKg ??
      profile?.weightKg ??
      74
    const goalWeightKg =
      profile?.goal === "lose"
        ? Math.round((startingWeightKg - 4) * 10) / 10
        : profile?.goal === "gain"
          ? Math.round((startingWeightKg + 4) * 10) / 10
          : startingWeightKg

    const totalDays = calorieHistory.length
    const avgDailyKcal =
      totalDays > 0
        ? Math.round(
            calorieHistory.reduce((sum, p) => sum + p.consumedKcal, 0) /
              totalDays
          )
        : 0

    const macroAverages =
      totalDays > 0
        ? {
            protein: Math.round(
              calorieHistory.reduce((s, p) => s + p.protein, 0) / totalDays
            ),
            carbs: Math.round(
              calorieHistory.reduce((s, p) => s + p.carbs, 0) / totalDays
            ),
            fat: Math.round(
              calorieHistory.reduce((s, p) => s + p.fat, 0) / totalDays
            ),
          }
        : { protein: 0, carbs: 0, fat: 0 }

    const daysOnTarget = calorieHistory.filter(
      (p) => p.consumedKcal > 0 && p.consumedKcal <= p.targetKcal * 1.03
    ).length
    const proteinHits = calorieHistory.filter(
      (p) => p.protein >= targetProtein * 0.9
    ).length

    const currentStreak = totalDays > 0 ? Math.min(totalDays, isSeededDemoUser ? 5 : userMeals.length) : 0
    const bestStreak = totalDays > 0 ? Math.max(currentStreak, isSeededDemoUser ? 9 : currentStreak) : 0
    const workoutsCompleted =
      totalDays > 0 ? Math.max(1, Math.round((daysCount / 7) * 4)) : 0

    const weeklySummary =
      totalDays > 0
        ? `Over the last ${range === "7d" ? "7 days" : range === "30d" ? "30 days" : "90 days"}, you averaged ${avgDailyKcal.toLocaleString()} kcal/day, hit your protein goal on ${proteinHits} of ${totalDays} days, stayed on target ${daysOnTarget} days, and completed ${workoutsCompleted} workouts.`
        : "Log meals and weigh-ins to unlock your personalized FitCoach weekly progress summary."

    return {
      range,
      weightEntries,
      calorieHistory,
      startingWeightKg,
      currentWeightKg,
      goalWeightKg,
      weightChangeKg:
        Math.round((currentWeightKg - startingWeightKg) * 10) / 10,
      avgDailyKcal,
      macroAverages,
      daysOnTarget,
      totalDays,
      currentStreak,
      bestStreak,
      workoutsCompleted,
      weeklySummary,
    }
  },

  // ---------------- COACH ----------------
  async getChatHistory(): Promise<ChatMessage[]> {
    await simulateLatency(200, 450)
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    return [...(db.chatsByUser[user.id] ?? [])]
  },

  async clearChat(): Promise<void> {
    await simulateLatency(200, 450)
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    db.chatsByUser[user.id] = []
    saveDb(db)
  },

  async submitFeedback(
    messageId: string,
    value: "up" | "down"
  ): Promise<ChatMessage> {
    await simulateLatency(150, 300)
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    const list = db.chatsByUser[user.id] ?? []
    let updated: ChatMessage | null = null
    db.chatsByUser[user.id] = list.map((msg) => {
      if (msg.id !== messageId) return msg
      updated = { ...msg, feedback: value }
      return updated
    })
    if (!updated) {
      throw new ApiError("Message not found", 404)
    }
    saveDb(db)
    return updated
  },

  async sendChatMessage(message: string): Promise<SendChatResponse> {
    await simulateLatency(500, 1100)
    maybeSimulateTransientError()

    const trimmed = message.trim()
    if (!trimmed) {
      throw new ApiError("Message cannot be empty", 400)
    }

    const db = loadDb()
    const user = requireCurrentUser(db)
    const profile = db.profiles[user.id]
    const today = getTodayDateString(0)
    const todayMeals = (db.mealsByUser[user.id] ?? []).filter(
      (m) => toLocalDateString(m.loggedAt) === today
    )

    const consumedKcal = todayMeals.reduce((sum, m) => sum + m.totals.kcal, 0)
    const consumedProtein =
      Math.round(
        todayMeals.reduce((sum, m) => sum + m.totals.protein, 0) * 10
      ) / 10
    const targetKcal = profile?.targetKcal ?? 2000
    const targetProtein = profile?.targetProtein ?? 130
    const remainingKcal = Math.max(0, Math.round(targetKcal - consumedKcal))
    const proteinLeft = Math.max(
      0,
      Math.round((targetProtein - consumedProtein) * 10) / 10
    )

    const userMessage: ChatMessage = {
      id: createId("msg"),
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    }

    const lower = trimmed.toLowerCase()
    let replyText = ""
    let sources: string[] = [
      "FitCoach Nutrition Profile & Daily Targets",
      `Today's Meal Log (${consumedKcal} / ${targetKcal} kcal)`,
    ]

    if (lower.includes("tonight") || lower.includes("600") || lower.includes("eat")) {
      const budget = remainingKcal > 0 ? remainingKcal : 550
      const dinnerOption =
        profile?.dietType === "vegan"
          ? "Spiced Tofu Bhurji (150g) with 2 Idlis & Sambar"
          : profile?.dietType === "vegetarian" || profile?.dietType === "eggetarian"
            ? "Palak Paneer (150g) with 2 Whole Wheat Rotis & Cucumber Salad"
            : "Grilled Chicken Breast (150g), Dal Tadka (150g) & 1 Roti"
      replyText = `You currently have ${remainingKcal} kcal left for today (${consumedKcal} eaten of your ${targetKcal} kcal target). For around ${Math.min(budget, 600)} kcal tonight, try ${dinnerOption} — it fits your ${profile?.dietType ?? "balanced"} plan and adds ~30-35g protein.`
      sources = [
        `Today's Calorie Budget (${remainingKcal} kcal remaining)`,
        "FitCoach Indian & Global Meal Database",
        "Your Active Weekly Plan",
      ]
    } else if (lower.includes("snack") || lower.includes("vegetarian")) {
      replyText = `For a high-protein vegetarian snack (~220-260 kcal), try 150g Moong Sprouts Salad with lemon + 150g low-fat Greek Yogurt (~17g protein), or 2 Moong Dal Chillas with mint chutney (~20g protein).`
      sources = [
        "ICMR-NIN Indian Food Composition Tables",
        "FitCoach High-Protein Vegetarian Library",
      ]
    } else if (lower.includes("enough protein") || lower.includes("protein")) {
      replyText = `So far today you have logged ${consumedProtein}g of protein toward your ${targetProtein}g target (${proteinLeft}g remaining). ${
        proteinLeft > 40
          ? "Try adding paneer bhurji, tofu, eggs, or grilled chicken at your next meal to close the gap comfortably."
          : "You are right on track — one balanced dinner will easily hit your daily protein goal."
      }`
      sources = [
        `Today's Macro Log (${consumedProtein}g / ${targetProtein}g protein)`,
        "ISSN Protein Intake Position Stand (1.6-2.0 g/kg)",
      ]
    } else if (lower.includes("swap") || lower.includes("lighter") || lower.includes("dinner")) {
      replyText =
        "To lighten a heavy dinner while keeping protein high, swap Paneer Butter Masala + Naan (~780 kcal) for 3 Steamed Idlis + Sambar + Spiced Tofu (~520 kcal), or Dal Tadka + 2 Rotis + Curd (~540 kcal)."
      sources = [
        "FitCoach Meal Swap Equivalency Guide",
        "Your Active Weekly Plan",
      ]
    } else if (lower.includes("workout") || lower.includes("tired")) {
      replyText =
        "If energy feels low today, reduce your main compound lifts by 1 set, focus on controlled reps, and finish with a 20-minute Zone 2 walk."
      sources = [
        "FitCoach Recovery & Autoregulation Guide",
        "Your Weekly Workout Schedule",
      ]
    } else {
      replyText = `Based on your ${profile?.goal ?? "fitness"} goal (${targetKcal} kcal/day, ${profile?.dietType ?? "balanced"} diet), you have ${remainingKcal} kcal and ${proteinLeft}g protein left today. Aim for balanced whole-food meals and 2.5L hydration.`
      sources = [
        "FitCoach Profile & Nutrition Engine",
        `Today's Progress (${consumedKcal} kcal logged)`,
      ]
    }

    const assistantMessage: ChatMessage = {
      id: createId("msg"),
      role: "assistant",
      content: replyText,
      createdAt: new Date().toISOString(),
      sources,
    }

    const history = [...(db.chatsByUser[user.id] ?? []), userMessage, assistantMessage]
    db.chatsByUser[user.id] = history
    saveDb(db)

    return {
      userMessage,
      assistantMessage,
      messages: history,
    }
  },

  // ---------------- ADMIN ----------------
  async getAdminStats(): Promise<AdminStats> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    if (user.role !== "admin") {
      throw new ApiError("Admin permissions required", 403)
    }

    const allMeals = Object.values(db.mealsByUser).flat()
    const totalCalories = allMeals.reduce((sum, m) => sum + m.totals.kcal, 0)

    return {
      totalUsers: db.users.length,
      totalMealsLogged: allMeals.length,
      activePlansCount: Object.keys(db.plansByUser).length,
      totalFoods: db.foods.length,
      avgDailyCalories:
        allMeals.length > 0 ? Math.round(totalCalories / allMeals.length) : 0,
    }
  },

  async listFoods(search?: string): Promise<FoodDatabaseItem[]> {
    await simulateLatency(300, 700)
    maybeSimulateTransientError()

    const db = loadDb()
    requireCurrentUser(db)

    if (!search?.trim()) {
      return [...db.foods]
    }

    const q = search.trim().toLowerCase()
    return db.foods.filter(
      (food) =>
        food.name.toLowerCase().includes(q) ||
        food.category.toLowerCase().includes(q)
    )
  },

  async addFood(input: CreateFoodInput): Promise<FoodDatabaseItem> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    if (user.role !== "admin") {
      throw new ApiError("Admin permissions required", 403)
    }

    const duplicate = db.foods.some(
      (f) => f.name.toLowerCase() === input.name.trim().toLowerCase()
    )
    if (duplicate) {
      throw new ApiError("Food already exists in the database", 409)
    }

    const created: FoodDatabaseItem = {
      id: createId("food"),
      ...input,
      name: input.name.trim(),
      category: input.category.trim(),
    }

    db.foods.unshift(created)
    saveDb(db)

    return created
  },

  async updateFood(
    id: string,
    input: CreateFoodInput
  ): Promise<FoodDatabaseItem> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    if (user.role !== "admin") {
      throw new ApiError("Admin permissions required", 403)
    }

    const index = db.foods.findIndex((f) => f.id === id)
    if (index === -1) {
      throw new ApiError("Food item not found", 404)
    }

    const updated: FoodDatabaseItem = {
      id,
      ...input,
      name: input.name.trim(),
      category: input.category.trim(),
    }
    db.foods[index] = updated
    saveDb(db)

    return updated
  },

  async deleteFood(id: string): Promise<void> {
    await simulateLatency()
    maybeSimulateTransientError()

    const db = loadDb()
    const user = requireCurrentUser(db)
    if (user.role !== "admin") {
      throw new ApiError("Admin permissions required", 403)
    }

    const next = db.foods.filter((f) => f.id !== id)
    if (next.length === db.foods.length) {
      throw new ApiError("Food item not found", 404)
    }

    db.foods = next
    saveDb(db)
  },
}
