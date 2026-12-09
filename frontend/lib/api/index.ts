import {
  apiDownload,
  apiRequest,
  ApiError,
  clearStoredToken,
  getBrowserTimezone,
  setStoredToken,
} from "@/lib/api/client"
import { USE_MOCK_API } from "@/lib/api/config"
import { mockApi, resetMockDatabase } from "@/lib/api/mock"
import { getTodayDateKey } from "@/lib/date"
import { getAlternativePlanMeal } from "@/lib/plan-utils"
import type { components } from "@/types/api.generated"
import type {
  AddWeightInput,
  AdminStats,
  AnalyzeMealResponse,
  AuthResponse,
  ChatFeedback,
  ChatMessage,
  CreateFoodInput,
  CreateMealInput,
  DashboardToday,
  DietType,
  FoodDatabaseItem,
  GeneratePlanInput,
  LoginInput,
  MealLog,
  PlanMeal,
  PlanWorkout,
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

export { ApiError, USE_MOCK_API, resetMockDatabase }

type ApiFoodLookup = components["schemas"]["FoodLookupItem"]
type ApiAdminFood = components["schemas"]["AdminFoodResponse"]
type ApiAdminFoodsPage = components["schemas"]["AdminFoodsPageResponse"]
type ApiWaterLog = components["schemas"]["WaterLogResponse"]
type ApiWaterDelete = components["schemas"]["WaterDeleteResponse"]
type ApiChatMessage = components["schemas"]["ChatMessageResponse"]
type ApiGeneratePlanRequest = components["schemas"]["GeneratePlanRequest"]

function mapFoodLookupToDatabaseItem(food: ApiFoodLookup): FoodDatabaseItem {
  return {
    id: food.id,
    name: food.name,
    category: food.category,
    kcalPer100g: food.kcal100g,
    proteinPer100g: food.protein100g,
    carbsPer100g: food.carbs100g,
    fatPer100g: food.fat100g,
    defaultServingGrams: food.defaultServingGrams,
  }
}

function mapAdminFoodToDatabaseItem(food: ApiAdminFood): FoodDatabaseItem {
  return {
    id: food.id,
    name: food.name,
    category: food.category,
    kcalPer100g: food.kcalPer100G ?? food.kcal100g,
    proteinPer100g: food.proteinPer100G ?? food.protein100g,
    carbsPer100g: food.carbsPer100G ?? food.carbs100g,
    fatPer100g: food.fatPer100G ?? food.fat100g,
    defaultServingGrams: food.defaultServingGrams,
  }
}

function normalizeChatMessage(raw: ApiChatMessage): ChatMessage {
  const sources = (raw.sources ?? []).map((src) =>
    src.snippet ? `${src.title} — ${src.snippet}` : src.title
  )
  return {
    id: raw.id,
    role: raw.role,
    content: raw.content,
    createdAt: raw.createdAt,
    sources: sources.length > 0 ? sources : undefined,
    feedback: raw.feedback ?? null,
  }
}

// ============================================================================
// AUTH & ACCOUNT ENDPOINTS
// ============================================================================

export async function register(input: RegisterInput): Promise<AuthResponse> {
  if (USE_MOCK_API) {
    const res = await mockApi.register(input)
    setStoredToken(res.token)
    return res
  }
  const res = await apiRequest<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  })
  setStoredToken(res.token)
  return res
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  if (USE_MOCK_API) {
    const res = await mockApi.login(input)
    setStoredToken(res.token)
    return res
  }
  const res = await apiRequest<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  })
  setStoredToken(res.token)
  return res
}

export async function logout(): Promise<void> {
  if (USE_MOCK_API) {
    await mockApi.logout()
    clearStoredToken()
    return
  }
  try {
    await apiRequest<void>("/auth/logout", { method: "POST" })
  } finally {
    clearStoredToken()
  }
}

export async function getMe(): Promise<User> {
  if (USE_MOCK_API) {
    return mockApi.getMe()
  }
  return apiRequest<User>("/auth/me")
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (USE_MOCK_API) {
    return mockApi.changePassword(currentPassword, newPassword)
  }
  await apiRequest<void>("/account/password", {
    method: "PUT",
    body: JSON.stringify({ currentPassword, newPassword }),
  })
}

export async function exportAccountData(): Promise<{
  blob: Blob
  filename: string
}> {
  if (USE_MOCK_API) {
    const [user, profile, meals, progress] = await Promise.all([
      mockApi.getMe(),
      mockApi.getProfile(),
      mockApi.getMeals(),
      mockApi.getProgress("90d"),
    ])
    const payload = {
      exportedAt: new Date().toISOString(),
      user,
      profile,
      meals,
      weightEntries: progress.weightEntries,
    }
    return {
      blob: new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      }),
      filename: `fitcoach-export-${getTodayDateKey()}.json`,
    }
  }

  const { blob, filename } = await apiDownload("/account/export")
  return {
    blob,
    filename: filename ?? `fitcoach-export-${getTodayDateKey()}.json`,
  }
}

export async function deleteAccount(): Promise<void> {
  if (USE_MOCK_API) {
    await mockApi.deleteAccount()
    clearStoredToken()
    return
  }
  try {
    await apiRequest<void>("/account", {
      method: "DELETE",
      body: JSON.stringify({ confirm: "DELETE" }),
    })
  } finally {
    clearStoredToken()
  }
}

// ============================================================================
// PROFILE ENDPOINTS
// ============================================================================

export async function getProfile(): Promise<Profile | null> {
  if (USE_MOCK_API) {
    return mockApi.getProfile()
  }
  try {
    return await apiRequest<Profile>("/profile")
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null
    }
    throw err
  }
}

export async function updateProfile(input: ProfileInput): Promise<Profile> {
  if (USE_MOCK_API) {
    return mockApi.updateProfile(input)
  }
  return apiRequest<Profile>("/profile", {
    method: "PUT",
    body: JSON.stringify({
      ...input,
      timezone: input.timezone ?? getBrowserTimezone(),
    }),
  })
}

// ============================================================================
// FOODS AUTOCOMPLETE ENDPOINTS
// ============================================================================

export async function searchFoods(
  search = "",
  limit = 25
): Promise<FoodDatabaseItem[]> {
  if (USE_MOCK_API) {
    const items = await mockApi.listFoods(search)
    return items.slice(0, limit)
  }
  const params = new URLSearchParams()
  if (search.trim()) {
    params.set("search", search.trim())
  }
  params.set("limit", String(Math.min(25, Math.max(1, limit))))
  const rows = await apiRequest<ApiFoodLookup[]>(`/foods?${params.toString()}`)
  return rows.map(mapFoodLookupToDatabaseItem)
}

// ============================================================================
// MEAL ENDPOINTS
// ============================================================================

export async function analyzeMeal(file: File): Promise<AnalyzeMealResponse> {
  if (USE_MOCK_API) {
    return mockApi.analyzeMeal(file)
  }
  const formData = new FormData()
  formData.append("file", file)
  return apiRequest<AnalyzeMealResponse>("/meals/analyze", {
    method: "POST",
    body: formData,
  })
}

export async function createMeal(input: CreateMealInput): Promise<MealLog> {
  if (USE_MOCK_API) {
    return mockApi.createMeal(input)
  }
  return apiRequest<MealLog>("/meals", {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function getMeals(date?: string): Promise<MealLog[]> {
  if (USE_MOCK_API) {
    return mockApi.getMeals(date)
  }
  const query = date ? `?date=${encodeURIComponent(date)}` : ""
  return apiRequest<MealLog[]>(`/meals${query}`)
}

export async function updateMeal(
  id: string,
  input: UpdateMealInput
): Promise<MealLog> {
  if (USE_MOCK_API) {
    return mockApi.updateMeal(id, input)
  }
  return apiRequest<MealLog>(`/meals/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(input),
  })
}

export async function deleteMeal(id: string): Promise<void> {
  if (USE_MOCK_API) {
    return mockApi.deleteMeal(id)
  }
  await apiRequest<void>(`/meals/${encodeURIComponent(id)}`, {
    method: "DELETE",
  })
}

// ============================================================================
// DASHBOARD & WATER ENDPOINTS
// ============================================================================

export async function getDashboardToday(): Promise<DashboardToday> {
  if (USE_MOCK_API) {
    return mockApi.getDashboardToday()
  }
  return apiRequest<DashboardToday>("/dashboard/today")
}

export async function addWater(ml: number): Promise<WaterStatus> {
  if (USE_MOCK_API) {
    return mockApi.addWater(ml)
  }
  const res = await apiRequest<ApiWaterLog>("/water", {
    method: "POST",
    body: JSON.stringify({ amountMl: ml }),
  })
  return {
    id: res.id,
    amountMl: res.amountMl,
    waterMl: res.totalMl,
  }
}

export async function deleteWater(
  waterId: string,
  fallbackAmountMl?: number
): Promise<WaterStatus> {
  if (USE_MOCK_API) {
    return mockApi.deleteWater(waterId, fallbackAmountMl)
  }
  const res = await apiRequest<ApiWaterDelete>(
    `/water/${encodeURIComponent(waterId)}`,
    { method: "DELETE" }
  )
  return {
    waterMl: res.totalMl,
  }
}

// ============================================================================
// WEEKLY PLAN ENDPOINTS
// ============================================================================

export async function generatePlan(
  input?: GeneratePlanInput
): Promise<WeeklyPlan> {
  if (USE_MOCK_API) {
    return mockApi.generatePlan(input)
  }
  const payload: Partial<ApiGeneratePlanRequest> = {}
  if (input) {
    if (input.dietType) payload.dietType = input.dietType
    if (input.allergies) payload.allergies = input.allergies
    if (input.cuisine) payload.cuisine = input.cuisine
    if (input.workoutDaysPerWeek !== undefined) {
      payload.workoutDays = input.workoutDaysPerWeek
    }
    if (input.equipment) payload.equipment = input.equipment
  }
  return apiRequest<WeeklyPlan>("/plans/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function getCurrentPlan(): Promise<WeeklyPlan | null> {
  if (USE_MOCK_API) {
    return mockApi.getCurrentPlan()
  }
  try {
    return await apiRequest<WeeklyPlan>("/plans/current")
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null
    }
    throw err
  }
}

export async function swapPlanMeal(
  planMealId: string,
  fallback?: {
    currentMeal: PlanMeal
    dietType: DietType
    allergies: string[]
  }
): Promise<PlanMeal> {
  if (USE_MOCK_API) {
    if (!fallback) {
      throw new ApiError("Meal context required in mock mode", 400)
    }
    return getAlternativePlanMeal(
      fallback.currentMeal,
      fallback.dietType,
      fallback.allergies
    )
  }
  return apiRequest<PlanMeal>(
    `/plans/meals/${encodeURIComponent(planMealId)}/swap`,
    { method: "POST" }
  )
}

export async function updateWorkoutProgress(
  workoutId: string,
  completedIndexes: number[],
  fallbackWorkout?: PlanWorkout
): Promise<PlanWorkout> {
  if (USE_MOCK_API) {
    return {
      ...(fallbackWorkout ?? {
        title: "Workout",
        focus: "",
        durationMin: 0,
        isRestDay: false,
        exercises: [],
      }),
      id: workoutId,
      completedIndexes,
    }
  }
  return apiRequest<PlanWorkout>(
    `/plans/workouts/${encodeURIComponent(workoutId)}/progress`,
    {
      method: "PATCH",
      body: JSON.stringify({ completedIndexes }),
    }
  )
}

export async function completeWorkout(
  workoutId: string,
  fallbackWorkout?: PlanWorkout
): Promise<PlanWorkout> {
  if (USE_MOCK_API) {
    return {
      ...(fallbackWorkout ?? {
        title: "Workout",
        focus: "",
        durationMin: 0,
        isRestDay: false,
        exercises: [],
      }),
      id: workoutId,
      completedAt: new Date().toISOString(),
    }
  }
  return apiRequest<PlanWorkout>(
    `/plans/workouts/${encodeURIComponent(workoutId)}/complete`,
    { method: "POST" }
  )
}

// ============================================================================
// PROGRESS ENDPOINTS
// ============================================================================

export async function addWeight(input: AddWeightInput): Promise<WeightEntry> {
  if (USE_MOCK_API) {
    return mockApi.addWeight(input)
  }
  return apiRequest<WeightEntry>("/progress/weight", {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function getProgress(
  range: ProgressRange = "30d"
): Promise<ProgressResponse> {
  if (USE_MOCK_API) {
    return mockApi.getProgress(range)
  }
  return apiRequest<ProgressResponse>(
    `/progress?range=${encodeURIComponent(range)}`
  )
}

// ============================================================================
// AI COACH ENDPOINTS
// ============================================================================

export async function getChatHistory(): Promise<ChatMessage[]> {
  if (USE_MOCK_API) {
    return mockApi.getChatHistory()
  }
  const rows = await apiRequest<ApiChatMessage[]>("/coach/history")
  return rows.map(normalizeChatMessage)
}

export async function clearChat(): Promise<void> {
  if (USE_MOCK_API) {
    return mockApi.clearChat()
  }
  await apiRequest<void>("/coach/history", {
    method: "DELETE",
  })
}

export async function sendChatMessage(
  message: string
): Promise<SendChatResponse> {
  if (USE_MOCK_API) {
    return mockApi.sendChatMessage(message)
  }
  const rawAssistant = await apiRequest<ApiChatMessage>("/coach/chat", {
    method: "POST",
    body: JSON.stringify({ message }),
  })
  const assistantMessage = normalizeChatMessage(rawAssistant)
  const messages = await getChatHistory()
  const userMessage =
    [...messages].reverse().find((m) => m.role === "user") ?? {
      id: `user-${Date.now()}`,
      role: "user" as const,
      content: message.trim(),
      createdAt: new Date().toISOString(),
    }

  return {
    userMessage,
    assistantMessage,
    messages,
  }
}

export async function submitCoachFeedback(
  messageId: string,
  value: ChatFeedback
): Promise<ChatMessage> {
  if (USE_MOCK_API) {
    return mockApi.submitFeedback(messageId, value)
  }
  const updated = await apiRequest<ApiChatMessage>(
    `/coach/messages/${encodeURIComponent(messageId)}/feedback`,
    {
      method: "POST",
      body: JSON.stringify({ value }),
    }
  )
  return normalizeChatMessage(updated)
}

// ============================================================================
// ADMIN ENDPOINTS
// ============================================================================

export async function getAdminStats(): Promise<AdminStats> {
  if (USE_MOCK_API) {
    return mockApi.getAdminStats()
  }
  return apiRequest<AdminStats>("/admin/stats")
}

export interface AdminFoodsPage {
  items: FoodDatabaseItem[]
  total: number
  page: number
  pageSize: number
}

export async function listFoodsPage(
  search = "",
  page = 1,
  pageSize = 25
): Promise<AdminFoodsPage> {
  if (USE_MOCK_API) {
    const all = await mockApi.listFoods(search)
    const start = (page - 1) * pageSize
    return {
      items: all.slice(start, start + pageSize),
      total: all.length,
      page,
      pageSize,
    }
  }
  const params = new URLSearchParams()
  if (search.trim()) params.set("search", search.trim())
  params.set("page", String(page))
  params.set("pageSize", String(pageSize))
  const res = await apiRequest<ApiAdminFoodsPage>(
    `/admin/foods?${params.toString()}`
  )
  return {
    items: res.items.map(mapAdminFoodToDatabaseItem),
    total: res.total,
    page: res.page,
    pageSize: res.pageSize,
  }
}

export async function listFoods(search?: string): Promise<FoodDatabaseItem[]> {
  if (USE_MOCK_API) {
    return mockApi.listFoods(search)
  }
  const pageResult = await listFoodsPage(search ?? "", 1, 100)
  return pageResult.items
}

export async function addFood(
  input: CreateFoodInput
): Promise<FoodDatabaseItem> {
  if (USE_MOCK_API) {
    return mockApi.addFood(input)
  }
  const created = await apiRequest<ApiAdminFood>("/admin/foods", {
    method: "POST",
    body: JSON.stringify(input),
  })
  return mapAdminFoodToDatabaseItem(created)
}

export async function updateFood(
  id: string,
  input: CreateFoodInput
): Promise<FoodDatabaseItem> {
  if (USE_MOCK_API) {
    return mockApi.updateFood(id, input)
  }
  const updated = await apiRequest<ApiAdminFood>(
    `/admin/foods/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    }
  )
  return mapAdminFoodToDatabaseItem(updated)
}

export async function deleteFood(id: string): Promise<void> {
  if (USE_MOCK_API) {
    return mockApi.deleteFood(id)
  }
  await apiRequest<void>(`/admin/foods/${encodeURIComponent(id)}`, {
    method: "DELETE",
  })
}

/**
 * Grouped API object convenient for console testing and hook imports.
 */
export const api = {
  auth: {
    register,
    login,
    logout,
    getMe,
    changePassword,
    exportAccountData,
    deleteAccount,
  },
  account: {
    changePassword,
    exportAccountData,
    deleteAccount,
  },
  foods: {
    searchFoods,
  },
  profile: { getProfile, updateProfile },
  meals: { analyzeMeal, createMeal, getMeals, updateMeal, deleteMeal },
  dashboard: { getDashboardToday, addWater, deleteWater },
  plans: {
    generatePlan,
    getCurrentPlan,
    swapPlanMeal,
    updateWorkoutProgress,
    completeWorkout,
  },
  progress: { addWeight, getProgress },
  coach: {
    getChatHistory,
    sendChatMessage,
    clearChat,
    submitCoachFeedback,
  },
  admin: {
    getAdminStats,
    listFoods,
    listFoodsPage,
    addFood,
    updateFood,
    deleteFood,
  },
}
