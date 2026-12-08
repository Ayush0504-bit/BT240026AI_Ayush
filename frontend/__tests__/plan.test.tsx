import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { PlanView } from "@/components/plan/plan-view"
import {
  buildGroceryList,
  buildWeeklyPlanForProfile,
  isDayWithinTarget,
} from "@/lib/plan-utils"
import type { Profile, WeeklyPlan } from "@/types"

const mockProfile: Profile = {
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
}

const seededPlan: WeeklyPlan = buildWeeklyPlanForProfile(mockProfile)

const getCurrentPlanMock = vi.fn()
const generatePlanMock = vi.fn()
const getProfileMock = vi.fn()

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api")
  return {
    ...actual,
    api: {
      ...actual.api,
      plans: {
        ...actual.api.plans,
        getCurrentPlan: () => getCurrentPlanMock(),
        generatePlan: (input?: unknown) => generatePlanMock(input),
      },
      profile: {
        ...actual.api.profile,
        getProfile: () => getProfileMock(),
      },
      meals: {
        ...actual.api.meals,
        createMeal: vi.fn().mockResolvedValue({}),
      },
    },
  }
})

function renderPlanView() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <PlanView />
    </QueryClientProvider>
  )
}

describe("Part 7 Weekly Plan (/plan)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    getCurrentPlanMock.mockResolvedValue(seededPlan)
    generatePlanMock.mockResolvedValue(seededPlan)
    getProfileMock.mockResolvedValue(mockProfile)
  })

  it("switches day tabs and renders the selected day's plan and validation badge", async () => {
    const user = userEvent.setup()
    renderPlanView()

    expect(await screen.findByText(/planned meals/i)).toBeInTheDocument()

    // Click Wednesday tab
    await user.click(screen.getByRole("tab", { name: /^wed/i }))
    expect(await screen.findByText(/wednesday plan/i)).toBeInTheDocument()

    // Click Monday tab
    await user.click(screen.getByRole("tab", { name: /^mon/i }))
    expect(await screen.findByText(/monday plan/i)).toBeInTheDocument()
    expect(screen.getByText(/within target/i)).toBeInTheDocument()
  })

  it("replaces a planned meal with an alternative when Swap is clicked", async () => {
    const user = userEvent.setup()
    renderPlanView()

    expect(await screen.findByText(/planned meals/i)).toBeInTheDocument()
    await user.click(screen.getByRole("tab", { name: /^mon/i }))

    const mondayBreakfastTitle = seededPlan.days[0].meals[0].title
    expect(screen.getByText(mondayBreakfastTitle)).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", { name: /swap breakfast meal/i })
    )

    await waitFor(() => {
      expect(screen.queryByText(mondayBreakfastTitle)).not.toBeInTheDocument()
    })
  })

  it("merges duplicate ingredients across the week in the grocery list dialog", async () => {
    const user = userEvent.setup()
    const grouped = buildGroceryList(seededPlan)
    const allItems = Object.values(grouped).flat()
    // Ensure deduplicated items have merged counts > 1
    expect(allItems.some((item) => item.count > 1)).toBe(true)

    renderPlanView()
    expect(await screen.findByText(/planned meals/i)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /grocery list/i }))
    expect(await screen.findByText(/weekly grocery list/i)).toBeInTheDocument()
    expect(screen.getAllByText(/meals$/i).length).toBeGreaterThan(0)
  })

  it("opens regenerate confirmation dialog and calls generatePlan only after confirmation", async () => {
    const user = userEvent.setup()
    renderPlanView()

    expect(await screen.findByText(/planned meals/i)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /regenerate plan/i }))
    expect(
      await screen.findByText(/regenerate weekly plan\?/i)
    ).toBeInTheDocument()
    expect(generatePlanMock).not.toHaveBeenCalled()

    await user.click(
      screen.getByRole("button", { name: /confirm regenerate/i })
    )

    await waitFor(() => {
      expect(generatePlanMock).toHaveBeenCalledTimes(1)
    })
  })

  it("respects vegetarian diet + dairy allergy and stays within 10% of daily target", () => {
    const vegDairyFreePlan = buildWeeklyPlanForProfile({
      ...mockProfile,
      dietType: "vegetarian",
      allergies: ["Dairy"],
    })

    for (const day of vegDairyFreePlan.days) {
      expect(isDayWithinTarget(day.totalKcal, vegDairyFreePlan.dailyTargetKcal)).toBe(
        true
      )
      const allText = day.meals
        .map((m) => `${m.title} ${m.ingredients.join(" ")}`.toLowerCase())
        .join(" ")
      expect(allText).not.toContain("chicken")
      expect(allText).not.toContain("salmon")
      expect(allText).not.toContain("paneer")
      expect(allText).not.toContain("curd")
    }
  })
})
