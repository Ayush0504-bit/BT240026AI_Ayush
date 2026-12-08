import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  isNavItemActive,
  MOBILE_MORE_NAV,
  MOBILE_PRIMARY_NAV,
  NAV_ITEMS,
} from "@/lib/navigation"

const setThemeMock = vi.fn()

vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: "light",
    setTheme: setThemeMock,
  }),
}))

describe("FitCoach navigation config", () => {
  it("defines all 7 desktop routes and splits mobile tabs into 4 primary + 3 more", () => {
    expect(NAV_ITEMS).toHaveLength(7)
    expect(MOBILE_PRIMARY_NAV).toHaveLength(4)
    expect(MOBILE_MORE_NAV).toHaveLength(3)
  })

  it("matches exact and nested routes for active link highlighting", () => {
    expect(isNavItemActive("/dashboard", "/dashboard")).toBe(true)
    expect(isNavItemActive("/meals/123", "/meals")).toBe(true)
    expect(isNavItemActive("/plan", "/progress")).toBe(false)
  })
})

describe("ThemeToggle", () => {
  it("switches from light to dark theme when clicked", async () => {
    const user = userEvent.setup()
    render(<ThemeToggle />)

    const button = screen.getByRole("button", { name: /switch to dark mode/i })
    await user.click(button)

    expect(setThemeMock).toHaveBeenCalledWith("dark")
  })
})
