import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ProgressView } from "@/components/progress/progress-view"
import type { ProgressRange, ProgressResponse } from "@/types"

const sampleProgress: ProgressResponse = {
  range: "30d",
  weightEntries: [
    { id: "w1", date: "2026-11-10", weightKg: 76.0 },
    { id: "w2", date: "2026-12-06", weightKg: 74.0 },
  ],
  calorieHistory: [
    {
      date: "2026-12-05",
      consumedKcal: 1850,
      targetKcal: 2000,
      protein: 130,
      carbs: 200,
      fat: 55,
    },
    {
      date: "2026-12-06",
      consumedKcal: 2150,
      targetKcal: 2000,
      protein: 135,
      carbs: 245,
      fat: 62,
    },
  ],
  startingWeightKg: 76.0,
  currentWeightKg: 74.0,
  goalWeightKg: 72.0,
  weightChangeKg: -2.0,
  avgDailyKcal: 2000,
  macroAverages: { protein: 133, carbs: 223, fat: 59 },
  daysOnTarget: 1,
  totalDays: 2,
  currentStreak: 4,
  bestStreak: 9,
  workoutsCompleted: 12,
  weeklySummary: "You averaged 2,000 kcal/day over the last 30 days.",
}

const emptyProgress: ProgressResponse = {
  range: "30d",
  weightEntries: [],
  calorieHistory: [],
  startingWeightKg: 74,
  currentWeightKg: 74,
  goalWeightKg: 70,
  weightChangeKg: 0,
  avgDailyKcal: 0,
  macroAverages: { protein: 0, carbs: 0, fat: 0 },
  daysOnTarget: 0,
  totalDays: 0,
  currentStreak: 0,
  bestStreak: 0,
  workoutsCompleted: 0,
  weeklySummary: "Log meals and weigh-ins to unlock your progress summary.",
}

const getProgressMock = vi.fn()
const addWeightMock = vi.fn()

vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts")
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 240 }}>{children}</div>
    ),
  }
})

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api")
  return {
    ...actual,
    api: {
      ...actual.api,
      progress: {
        ...actual.api.progress,
        getProgress: (range: ProgressRange) => getProgressMock(range),
        addWeight: (input: unknown) => addWeightMock(input),
      },
    },
  }
})

function renderProgressView() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <ProgressView />
    </QueryClientProvider>
  )
}

describe("Part 8 Progress (/progress)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getProgressMock.mockResolvedValue(sampleProgress)
    addWeightMock.mockResolvedValue({
      id: "wt_new",
      date: "2026-12-06",
      weightKg: 73.8,
    })
  })

  it("refetches progress data when switching range tabs (7d / 30d / 90d)", async () => {
    const user = userEvent.setup()
    renderProgressView()

    expect(await screen.findByText(/weekly summary/i)).toBeInTheDocument()
    expect(getProgressMock).toHaveBeenCalledWith("30d")

    await user.click(screen.getByRole("tab", { name: /7 days/i }))
    await waitFor(() => {
      expect(getProgressMock).toHaveBeenCalledWith("7d")
    })

    await user.click(screen.getByRole("tab", { name: /90 days/i }))
    await waitFor(() => {
      expect(getProgressMock).toHaveBeenCalledWith("90d")
    })
  })

  it("validates Add weight dialog input and blocks invalid submission", async () => {
    const user = userEvent.setup()
    renderProgressView()

    const addBtn = await screen.findByRole("button", { name: /add weight/i })
    await user.click(addBtn)
    expect(await screen.findByText(/log weight check-in/i)).toBeInTheDocument()

    const weightInput = screen.getByLabelText(/weight \(kg\)/i)
    await user.clear(weightInput)
    await user.type(weightInput, "10")

    await user.click(screen.getByRole("button", { name: /save weight/i }))

    expect(
      await screen.findByText(/weight must be at least 30 kg/i)
    ).toBeInTheDocument()
    expect(addWeightMock).not.toHaveBeenCalled()
  })

  it("renders friendly empty states when there is no weight or calorie data", async () => {
    getProgressMock.mockResolvedValueOnce(emptyProgress)
    renderProgressView()

    expect(
      await screen.findByText(/no weight check-ins in this range/i)
    ).toBeInTheDocument()
    expect(screen.getByText(/no calorie history yet/i)).toBeInTheDocument()
    expect(screen.getByText(/not enough macro data yet/i)).toBeInTheDocument()
  })
})
