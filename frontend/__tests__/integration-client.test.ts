import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

describe("Real-mode API client integration (NEXT_PUBLIC_USE_MOCK=false)", () => {
  const originalEnv = process.env.NEXT_PUBLIC_USE_MOCK

  beforeEach(() => {
    vi.resetModules()
    vi.restoreAllMocks()
    window.localStorage.clear()
    process.env.NEXT_PUBLIC_USE_MOCK = "false"
    process.env.NEXT_PUBLIC_API_URL = "/api"
  })

  afterEach(() => {
    process.env.NEXT_PUBLIC_USE_MOCK = originalEnv
    vi.unstubAllGlobals()
  })

  it("sends credentials: include, X-Timezone, omits Content-Type for FormData, and parses detail errors", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          detail: [{ loc: ["body", "weightKg"], msg: "must be <= 300" }],
        }),
        { status: 422, headers: { "Content-Type": "application/json" } }
      )
    )
    vi.stubGlobal("fetch", fetchMock)

    const { apiRequest } = await import("@/lib/api/client")
    await expect(
      apiRequest("/progress/weight", {
        method: "POST",
        body: JSON.stringify({ weightKg: 999 }),
      })
    ).rejects.toMatchObject({
      message: "weightKg: must be <= 300",
      status: 422,
    })

    const [, init] = fetchMock.mock.calls[0]
    expect(init.credentials).toBe("include")
    const headers = init.headers as Headers
    expect(headers.get("X-Timezone")).toBeTruthy()
    expect(headers.get("Content-Type")).toBe("application/json")

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ photoUrl: "/uploads/meal.jpg", items: [], totals: { kcal: 0, protein: 0, carbs: 0, fat: 0 } }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    )
    const { api } = await import("@/lib/api")
    const file = new File(["img"], "meal.jpg", { type: "image/jpeg" })
    await api.meals.analyzeMeal(file)

    const [, uploadInit] = fetchMock.mock.calls[1]
    const uploadHeaders = uploadInit.headers as Headers
    expect(uploadHeaders.get("Content-Type")).toBeNull()
  })

  it("attempts POST /api/auth/refresh once on 401 and retries original request", async () => {
    const fetchMock = vi
      .fn()
      // Initial 401
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "Expired" }), { status: 401 })
      )
      // Refresh 200
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ token: "fresh-token" }), { status: 200 })
      )
      // Retry 200
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "u1", name: "Test", email: "t@a.com", role: "user", hasProfile: true, createdAt: "2026-01-01" }), { status: 200 })
      )
    vi.stubGlobal("fetch", fetchMock)

    const { api } = await import("@/lib/api")
    const me = await api.auth.getMe()
    expect(me.id).toBe("u1")
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1][0]).toBe("/api/auth/refresh")
    expect(fetchMock.mock.calls[1][1].credentials).toBe("include")
  })

  it("maps real-mode endpoints and response shapes (foods, water, meals PUT, plans, coach, account, admin)", async () => {
    const fetchMock = vi
      .fn()
      // GET /foods
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: "f1",
              name: "Dal Tadka",
              category: "Lentils",
              source: "seed",
              kcal100g: 118,
              protein100g: 6.4,
              carbs100g: 15.2,
              fat100g: 3.6,
              defaultServingGrams: 180,
            },
          ]),
          { status: 200 }
        )
      )
      // POST /water
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: "w1", amountMl: 250, totalMl: 1250 }),
          { status: 200 }
        )
      )
      // DELETE /water/w1
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ detail: "Removed", totalMl: 1000 }),
          { status: 200 }
        )
      )
      // PUT /meals/m1
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "m1",
            photoUrl: "",
            mealType: "lunch",
            loggedAt: "2026-12-08T00:00:00Z",
            items: [],
            totals: { kcal: 200, protein: 10, carbs: 20, fat: 5 },
          }),
          { status: 200 }
        )
      )
      // GET /admin/foods
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: "af1",
                name: "Roti",
                nameNormalized: "roti",
                category: "Bread",
                source: "seed",
                kcalPer100G: 297,
                proteinPer100G: 9.8,
                carbsPer100G: 56,
                fatPer100G: 3.7,
                kcal100g: 297,
                protein100g: 9.8,
                carbs100g: 56,
                fat100g: 3.7,
                defaultServingGrams: 70,
                createdAt: "2026-12-08T00:00:00Z",
              },
            ],
            total: 1,
            page: 1,
            pageSize: 100,
          }),
          { status: 200 }
        )
      )
      // POST /plans/generate
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "p1",
            weekStart: "2026-12-07",
            goal: "lose",
            dailyTargetKcal: 2000,
            days: [],
            createdAt: "2026-12-08T00:00:00Z",
          }),
          { status: 200 }
        )
      )
      // DELETE /account
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "Deleted" }), { status: 200 })
      )

    vi.stubGlobal("fetch", fetchMock)
    const { api } = await import("@/lib/api")

    const foods = await api.foods.searchFoods("dal")
    expect(foods[0].kcalPer100g).toBe(118)
    expect(fetchMock.mock.calls[0][0]).toContain("/api/foods?search=dal&limit=25")

    const waterAdded = await api.dashboard.addWater(250)
    expect(waterAdded).toEqual({ id: "w1", amountMl: 250, waterMl: 1250 })
    expect(fetchMock.mock.calls[1][0]).toBe("/api/water")
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toEqual({
      amountMl: 250,
    })

    const waterDeleted = await api.dashboard.deleteWater("w1")
    expect(waterDeleted).toEqual({ waterMl: 1000 })
    expect(fetchMock.mock.calls[2][0]).toBe("/api/water/w1")
    expect(fetchMock.mock.calls[2][1].method).toBe("DELETE")

    await api.meals.updateMeal("m1", { mealType: "lunch" })
    expect(fetchMock.mock.calls[3][1].method).toBe("PUT")

    const adminFoods = await api.admin.listFoods()
    expect(adminFoods[0].kcalPer100g).toBe(297)

    await api.plans.generatePlan({ workoutDaysPerWeek: 5, equipment: "gym" })
    expect(JSON.parse(fetchMock.mock.calls[5][1].body as string)).toEqual({
      workoutDays: 5,
      equipment: "gym",
    })

    await api.account.deleteAccount()
    expect(fetchMock.mock.calls[6][0]).toBe("/api/account")
    expect(JSON.parse(fetchMock.mock.calls[6][1].body as string)).toEqual({
      confirm: "DELETE",
    })
  })
})
