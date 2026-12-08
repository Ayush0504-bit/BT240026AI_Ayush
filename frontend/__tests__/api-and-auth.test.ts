import { beforeEach, describe, expect, it } from "vitest"
import { api, ApiError, resetMockDatabase } from "@/lib/api"
import { getAuthRedirectTarget, isAdmin } from "@/lib/auth"
import type { User } from "@/types"

const baseUser: User = {
  id: "u1",
  name: "Test User",
  email: "test@fitcoach.app",
  role: "user",
  hasProfile: true,
  createdAt: new Date().toISOString(),
}

describe("Auth route guard and admin role helpers", () => {
  it("redirects unauthenticated users to /login", () => {
    expect(getAuthRedirectTarget(null)).toBe("/login")
  })

  it("redirects authenticated users without a profile to /onboarding", () => {
    expect(getAuthRedirectTarget({ ...baseUser, hasProfile: false })).toBe(
      "/onboarding"
    )
    expect(
      getAuthRedirectTarget(
        { ...baseUser, hasProfile: false },
        { allowMissingProfile: true }
      )
    ).toBeNull()
  })

  it("checks admin role and protects admin routes", () => {
    expect(isAdmin(baseUser)).toBe(false)
    expect(isAdmin({ ...baseUser, role: "admin" })).toBe(true)

    expect(getAuthRedirectTarget(baseUser, { requireAdmin: true })).toBe(
      "/dashboard"
    )
    expect(
      getAuthRedirectTarget(
        { ...baseUser, role: "admin" },
        { requireAdmin: true }
      )
    ).toBeNull()
  })
})

describe("Mock API integration", () => {
  beforeEach(async () => {
    resetMockDatabase()
    await api.auth.login({
      email: "athlete@fitcoach.app",
      password: "password123",
    })
  })

  it("requires authentication before getMe succeeds", async () => {
    resetMockDatabase()
    await expect(api.auth.getMe()).rejects.toThrowError(
      new ApiError("Please sign in to continue", 401)
    )
  })

  it("seeds at least 30 foods including Indian staples", async () => {
    const foods = await api.admin.listFoods()
    expect(foods.length).toBeGreaterThanOrEqual(30)

    const names = foods.map((f) => f.name.toLowerCase()).join(" | ")
    for (const staple of [
      "roti",
      "dal",
      "paneer butter masala",
      "rice",
      "idli",
      "dosa",
      "sambar",
      "poha",
      "chole",
      "curd",
      "banana",
      "egg",
    ]) {
      expect(names).toContain(staple)
    }
  })

  it("throws 'Email already registered' on duplicate registration", async () => {
    await expect(
      api.auth.register({
        name: "Duplicate",
        email: "athlete@fitcoach.app",
        password: "password123",
      })
    ).rejects.toThrowError(new ApiError("Email already registered", 409))
  })

  it("analyzes a meal image into 2-4 plausible food items", async () => {
    const file = new File(["mock-image-bytes"], "lunch.jpg", {
      type: "image/jpeg",
    })
    const result = await api.meals.analyzeMeal(file)
    expect(result.items.length).toBeGreaterThanOrEqual(2)
    expect(result.items.length).toBeLessThanOrEqual(4)
    expect(result.totals.kcal).toBeGreaterThan(0)
  })

  it("updates dashboard water and meals when endpoints are called", async () => {
    const before = await api.dashboard.getDashboardToday()
    const water = await api.dashboard.addWater(250)
    expect(water.waterMl).toBe(before.waterMl + 250)

    const created = await api.meals.createMeal({
      photoUrl: "",
      mealType: "snack",
      items: [
        {
          name: "Banana",
          grams: 100,
          kcal: 89,
          protein: 1.1,
          carbs: 22.8,
          fat: 0.3,
          confidence: 0.95,
        },
      ],
    })
    const after = await api.dashboard.getDashboardToday()
    expect(after.consumedKcal).toBe(before.consumedKcal + 89)

    await api.meals.deleteMeal(created.id)
  })
})
