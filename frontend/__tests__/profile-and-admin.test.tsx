import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { AdminView } from "@/components/admin/admin-view"
import { ProfileView } from "@/components/profile/profile-view"
import { UnitsProvider } from "@/components/units-provider"
import type { Profile, User } from "@/types"

const mockRegularUser: User = {
  id: "u1",
  name: "Aarav Sharma",
  email: "athlete@fitcoach.app",
  role: "user",
  hasProfile: true,
  createdAt: new Date().toISOString(),
}

const mockAdminUser: User = {
  ...mockRegularUser,
  id: "a1",
  name: "FitCoach Admin",
  email: "admin@fitcoach.app",
  role: "admin",
}

const mockProfile: Profile = {
  userId: "u1",
  age: 26,
  gender: "female",
  heightCm: 162,
  weightKg: 65,
  activityLevel: "moderate",
  goal: "maintain",
  dietType: "vegetarian",
  allergies: [],
  targetKcal: 2127,
  targetProtein: 117,
  targetCarbs: 280,
  targetFat: 59,
  updatedAt: "2026-12-06T00:00:00.000Z",
}

let activeUser: User = mockRegularUser

const getProfileMock = vi.fn()
const updateProfileMock = vi.fn()
const getAdminStatsMock = vi.fn()
const listFoodsMock = vi.fn()
const addFoodMock = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}))

vi.mock("@/components/auth-provider", () => ({
  useAuth: () => ({
    user: activeUser,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}))

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api")
  return {
    ...actual,
    api: {
      ...actual.api,
      profile: {
        getProfile: () => getProfileMock(),
        updateProfile: (input: unknown) => updateProfileMock(input),
      },
      admin: {
        ...actual.api.admin,
        getAdminStats: () => getAdminStatsMock(),
        listFoods: (search?: string) => listFoodsMock(search),
        addFood: (input: unknown) => addFoodMock(input),
      },
    },
  }
})

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <UnitsProvider>{ui}</UnitsProvider>
    </QueryClientProvider>
  )
}

describe("Part 10 Profile & Admin", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    activeUser = mockRegularUser
    getProfileMock.mockResolvedValue(mockProfile)
    updateProfileMock.mockResolvedValue(mockProfile)
    getAdminStatsMock.mockResolvedValue({
      totalUsers: 2,
      totalMealsLogged: 5,
      activePlansCount: 1,
      totalFoods: 30,
      avgDailyCalories: 410,
    })
    listFoodsMock.mockResolvedValue([
      {
        id: "f1",
        name: "Roti (Whole Wheat)",
        category: "Indian Breads",
        kcalPer100g: 297,
        proteinPer100g: 9.8,
        carbsPer100g: 56,
        fatPer100g: 3.7,
        defaultServingGrams: 70,
      },
    ])
  })

  it("updates the live 'New daily targets' preview when profile measurements change", async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProfileView />)

    expect(
      await screen.findByText(/new daily targets/i)
    ).toBeInTheDocument()

    expect(screen.getByText("2127 kcal")).toBeInTheDocument()

    const weightInput = screen.getByLabelText(/weight \(kg\)/i)
    await user.clear(weightInput)
    await user.type(weightInput, "80")

    // With 80kg: BMR = 800 + 1012.5 - 130 - 161 = 1522; TDEE = 1522 * 1.55 = 2359 kcal
    expect(await screen.findByText("2359 kcal")).toBeInTheDocument()
  })

  it("shows calorie floor warning dialog when saving a low-calorie target", async () => {
    const user = userEvent.setup()
    getProfileMock.mockResolvedValueOnce({
      ...mockProfile,
      weightKg: 42,
      activityLevel: "sedentary",
      goal: "lose",
    })

    renderWithProviders(<ProfileView />)

    expect(
      await screen.findByText(/new daily targets/i)
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /save changes/i }))

    expect(
      await screen.findByText(/calorie floor applied/i)
    ).toBeInTheDocument()
    expect(updateProfileMock).not.toHaveBeenCalled()

    await user.click(
      screen.getByRole("button", { name: /save at 1200 kcal/i })
    )
    await waitFor(() => {
      expect(updateProfileMock).toHaveBeenCalledTimes(1)
    })
  })

  it("renders 403 Forbidden for non-admin users and Admin Console for admins", async () => {
    activeUser = mockRegularUser
    const { unmount } = renderWithProviders(<AdminView />)

    expect(await screen.findByText(/403 — forbidden/i)).toBeInTheDocument()
    expect(screen.getByText(/admin access required/i)).toBeInTheDocument()
    unmount()

    activeUser = mockAdminUser
    renderWithProviders(<AdminView />)

    expect(await screen.findByText(/admin console/i)).toBeInTheDocument()
    expect(await screen.findByText("Roti (Whole Wheat)")).toBeInTheDocument()
  })

  it("validates Add Food dialog inputs and blocks invalid submission", async () => {
    const user = userEvent.setup()
    activeUser = mockAdminUser
    renderWithProviders(<AdminView />)

    const addFoodBtn = await screen.findByRole("button", { name: /^add food$/i })
    await user.click(addFoodBtn)

    expect(await screen.findByText(/add food item/i)).toBeInTheDocument()

    const kcalInput = screen.getByLabelText(/kcal \/ 100g/i)
    await user.clear(kcalInput)
    await user.type(kcalInput, "-50")

    // Submit inside modal (button labeled "Add food")
    const submitButtons = screen.getAllByRole("button", { name: /^add food$/i })
    await user.click(submitButtons[submitButtons.length - 1])

    expect(
      await screen.findByText(/food name must be at least 2 characters/i)
    ).toBeInTheDocument()
    expect(
      await screen.findByText(/calories cannot be negative/i)
    ).toBeInTheDocument()
    expect(addFoodMock).not.toHaveBeenCalled()
  })
})
