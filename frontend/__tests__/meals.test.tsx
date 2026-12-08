import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MealsView } from "@/components/meals/meals-view"
import { getTodayDateKey, shiftDateKey } from "@/lib/date"
import type { MealLog } from "@/types"

const todayKey = getTodayDateKey()
const yesterdayKey = shiftDateKey(todayKey, -1)

const todayMeals: MealLog[] = [
  {
    id: "m_breakfast",
    photoUrl: "",
    mealType: "breakfast",
    loggedAt: `${todayKey}T08:30:00.000Z`,
    items: [
      {
        id: "i1",
        name: "Vegetable Poha",
        grams: 160,
        kcal: 221,
        protein: 4.5,
        carbs: 40,
        fat: 5,
        confidence: 0.94,
      },
    ],
    totals: { kcal: 221, protein: 4.5, carbs: 40, fat: 5 },
  },
  {
    id: "m_lunch",
    photoUrl: "",
    mealType: "lunch",
    loggedAt: `${todayKey}T13:15:00.000Z`,
    items: [
      {
        id: "i2",
        name: "Dal Tadka",
        grams: 180,
        kcal: 212,
        protein: 11.5,
        carbs: 27.4,
        fat: 6.5,
        confidence: 0.91,
      },
    ],
    totals: { kcal: 212, protein: 11.5, carbs: 27.4, fat: 6.5 },
  },
]

const yesterdayMeals: MealLog[] = [
  {
    id: "m_yest",
    photoUrl: "",
    mealType: "dinner",
    loggedAt: `${yesterdayKey}T20:00:00.000Z`,
    items: [
      {
        id: "i3",
        name: "Masala Dosa",
        grams: 150,
        kcal: 278,
        protein: 6.6,
        carbs: 44.3,
        fat: 8.3,
        confidence: 0.9,
      },
    ],
    totals: { kcal: 278, protein: 6.6, carbs: 44.3, fat: 8.3 },
  },
]

const getMealsMock = vi.fn()
const deleteMealMock = vi.fn()

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api")
  return {
    ...actual,
    api: {
      ...actual.api,
      meals: {
        ...actual.api.meals,
        getMeals: (date?: string) => getMealsMock(date),
        deleteMeal: (id: string) => deleteMealMock(id),
      },
      profile: {
        ...actual.api.profile,
        getProfile: vi.fn().mockResolvedValue({
          age: 24,
          gender: "male",
          heightCm: 175,
          weightKg: 74,
          activityLevel: "moderate",
          goal: "lose",
          dietType: "non_veg",
          allergies: [],
          targetKcal: 2000,
          targetProtein: 133,
          targetCarbs: 242,
          targetFat: 56,
        }),
      },
      admin: {
        ...actual.api.admin,
        listFoods: vi.fn().mockResolvedValue([]),
      },
    },
  }
})

function renderMealsView() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MealsView />
    </QueryClientProvider>
  )
}

describe("Part 6 Meal History (/meals)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getMealsMock.mockImplementation((date?: string) => {
      if (date === yesterdayKey) return Promise.resolve(yesterdayMeals)
      return Promise.resolve(todayMeals)
    })
    deleteMealMock.mockResolvedValue(undefined)
  })

  it("refetches meals when navigating to the previous day", async () => {
    const user = userEvent.setup()
    renderMealsView()

    expect(await screen.findByText("Vegetable Poha")).toBeInTheDocument()
    expect(getMealsMock).toHaveBeenCalledWith(todayKey)

    await user.click(screen.getByRole("button", { name: /previous day/i }))

    await waitFor(() => {
      expect(getMealsMock).toHaveBeenCalledWith(yesterdayKey)
    })
    expect(await screen.findByText("Masala Dosa")).toBeInTheDocument()
  })

  it("requires confirmation before calling deleteMeal", async () => {
    const user = userEvent.setup()
    renderMealsView()

    expect(await screen.findByText("Vegetable Poha")).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", { name: /delete vegetable poha/i })
    )

    expect(await screen.findByText(/delete this meal\?/i)).toBeInTheDocument()
    expect(deleteMealMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: /confirm delete/i }))

    await waitFor(() => {
      expect(deleteMealMock).toHaveBeenCalledWith("m_breakfast")
    })
  })

  it("filters meals by meal type tab and food name search", async () => {
    const user = userEvent.setup()
    renderMealsView()

    expect(await screen.findByText("Vegetable Poha")).toBeInTheDocument()
    expect(screen.getByText("Dal Tadka")).toBeInTheDocument()

    // Filter by Breakfast tab
    await user.click(screen.getByRole("tab", { name: /breakfast/i }))
    expect(screen.getByText("Vegetable Poha")).toBeInTheDocument()
    expect(screen.queryByText("Dal Tadka")).not.toBeInTheDocument()

    // Switch back to All and search for "Dal"
    await user.click(screen.getByRole("tab", { name: /all/i }))
    await user.type(
      screen.getByLabelText(/search meals by food name/i),
      "Dal"
    )
    expect(screen.getByText("Dal Tadka")).toBeInTheDocument()
    expect(screen.queryByText("Vegetable Poha")).not.toBeInTheDocument()
  })
})
