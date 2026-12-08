import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { LoginForm } from "@/components/login-form"
import { OnboardingWizard } from "@/components/onboarding-wizard"
import { RegisterForm } from "@/components/register-form"

const pushMock = vi.fn()
const replaceMock = vi.fn()
const loginMock = vi.fn()
const registerMock = vi.fn()
const refreshUserMock = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
  }),
}))

vi.mock("@/components/auth-provider", () => ({
  useAuth: () => ({
    user: null,
    isLoading: false,
    login: loginMock,
    register: registerMock,
    logout: vi.fn(),
    refreshUser: refreshUserMock,
  }),
}))

describe("Part 3 Auth & Onboarding Component Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("shows inline validation errors on invalid login submission", async () => {
    const user = userEvent.setup()
    render(<LoginForm />)

    await user.type(screen.getByLabelText(/email/i), "not-an-email")
    await user.type(screen.getByLabelText("Password"), "abcdefg")
    await user.click(screen.getByRole("button", { name: /^sign in$/i }))

    expect(
      await screen.findByText(/please enter a valid email address/i)
    ).toBeInTheDocument()
    expect(
      await screen.findByText(/password must be at least 8 characters/i)
    ).toBeInTheDocument()
    expect(loginMock).not.toHaveBeenCalled()
  })

  it("logs in with seeded demo credentials when clicking 'Continue as demo user'", async () => {
    const user = userEvent.setup()
    loginMock.mockResolvedValueOnce({
      id: "user_athlete_1",
      name: "Aarav Sharma",
      email: "athlete@fitcoach.app",
      role: "user",
      hasProfile: true,
      createdAt: new Date().toISOString(),
    })

    render(<LoginForm />)

    await user.click(
      screen.getByRole("button", { name: /continue as demo user/i })
    )

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith({
        email: "athlete@fitcoach.app",
        password: "password123",
      })
      expect(pushMock).toHaveBeenCalledWith("/dashboard")
    })
  })

  it("shows password mismatch error on register and blocks submission", async () => {
    const user = userEvent.setup()
    render(<RegisterForm />)

    await user.type(screen.getByLabelText(/full name/i), "Neha Verma")
    await user.type(screen.getByLabelText(/email/i), "neha@example.com")
    await user.type(screen.getByLabelText("Password"), "StrongPass1")
    await user.type(screen.getByLabelText("Confirm Password"), "Different1")

    await user.click(screen.getByRole("button", { name: /create account/i }))

    expect(
      await screen.findByText(/passwords do not match/i)
    ).toBeInTheDocument()
    expect(registerMock).not.toHaveBeenCalled()
  })

  it("blocks onboarding wizard Next button on invalid step and advances when valid", async () => {
    const user = userEvent.setup()
    render(<OnboardingWizard />)

    const ageInput = screen.getByLabelText(/age \(years\)/i)
    await user.clear(ageInput)
    await user.type(ageInput, "10")

    await user.click(screen.getByRole("button", { name: /next/i }))

    expect(
      await screen.findByText(/age must be at least 13/i)
    ).toBeInTheDocument()
    expect(screen.getByText(/step 1 of 5/i)).toBeInTheDocument()

    // Fix age and verify advancing to Step 2
    await user.clear(ageInput)
    await user.type(ageInput, "25")
    await user.click(screen.getByRole("button", { name: /next/i }))

    expect(await screen.findByText(/step 2 of 5/i)).toBeInTheDocument()
    expect(
      screen.getByText(/what is your primary fitness goal/i)
    ).toBeInTheDocument()
  })
})
