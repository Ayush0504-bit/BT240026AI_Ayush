import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { GettingStartedChecklist } from "@/components/dashboard/getting-started-checklist"
import { LandingView } from "@/components/landing/landing-view"
import type { User } from "@/types"

let mockUser: User | null = null

vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: "light",
    setTheme: vi.fn(),
  }),
}))

vi.mock("@/components/auth-provider", () => ({
  useAuth: () => ({
    user: mockUser,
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
      plans: {
        ...actual.api.plans,
        getCurrentPlan: vi.fn().mockResolvedValue(null),
      },
      progress: {
        ...actual.api.progress,
        getProgress: vi.fn().mockResolvedValue({
          weightEntries: [],
        }),
      },
    },
  }
})

describe("Part 11 Landing Page & Dashboard Polish", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    mockUser = null
  })

  it("renders guest navbar, real-component preview, 3-step workflow, and FAQ", async () => {
    const user = userEvent.setup()
    render(<LandingView />)

    const header = screen.getByRole("banner")
    expect(within(header).getByRole("link", { name: /^login$/i })).toBeInTheDocument()
    expect(within(header).getByRole("link", { name: /^get started$/i })).toBeInTheDocument()
    expect(screen.getByText(/live app preview/i)).toBeInTheDocument()
    expect(screen.getByText("Snap")).toBeInTheDocument()
    expect(screen.getByText("Analyze")).toBeInTheDocument()
    expect(screen.getByText("Plan")).toBeInTheDocument()
    expect(screen.getByText(/lunch plate analysis/i)).toBeInTheDocument()

    // Toggle FAQ item
    const medicalFaq = screen.getByRole("button", {
      name: /is fitcoach medical/i,
    })
    await user.click(medicalFaq)
    expect(
      await screen.findByText(/educational and general wellness tool, not medical advice/i)
    ).toBeInTheDocument()
  })

  it("shows 'Go to dashboard' in landing navbar when user is logged in", () => {
    mockUser = {
      id: "u1",
      name: "Aarav",
      email: "athlete@fitcoach.app",
      role: "user",
      hasProfile: true,
      createdAt: new Date().toISOString(),
    }

    render(<LandingView />)

    const header = screen.getByRole("banner")
    expect(
      within(header).getByRole("link", { name: /go to dashboard/i })
    ).toBeInTheDocument()
  })

  it("renders GettingStartedChecklist and persists dismissal", async () => {
    const user = userEvent.setup()
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <QueryClientProvider client={client}>
        <GettingStartedChecklist mealsTodayCount={1} />
      </QueryClientProvider>
    )

    expect(screen.getByText(/getting started/i)).toBeInTheDocument()
    expect(screen.getByText(/log your first meal/i)).toBeInTheDocument()
    expect(screen.getByText(/generate your weekly plan/i)).toBeInTheDocument()
    expect(screen.getByText(/add a weight check-in/i)).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", { name: /dismiss getting started checklist/i })
    )
    expect(screen.queryByText(/getting started/i)).not.toBeInTheDocument()
  })
})
