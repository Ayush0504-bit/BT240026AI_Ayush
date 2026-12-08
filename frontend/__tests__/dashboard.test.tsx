import * as React from "react"
import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { CalorieRing } from "@/components/dashboard/calorie-ring"
import { TodaysMeals } from "@/components/dashboard/todays-meals"
import { WaterTracker } from "@/components/dashboard/water-tracker"

describe("Dashboard components", () => {
  it("renders CalorieRing with correct eaten, target, and remaining values", () => {
    const { container } = render(
      <CalorieRing consumedKcal={1250} targetKcal={2000} />
    )

    expect(screen.getByText("750")).toBeInTheDocument()
    expect(screen.getByText(/kcal remaining/i)).toBeInTheDocument()
    expect(screen.getByText(/1,250 kcal/i)).toBeInTheDocument()
    expect(screen.getByText(/2,000 kcal/i)).toBeInTheDocument()
    expect(screen.getByText("On Track")).toBeInTheDocument()
    expect(container.querySelector("[data-status='normal']")).toBeInTheDocument()
  })

  it("switches CalorieRing to over-target state when consumed exceeds target", () => {
    const { container } = render(
      <CalorieRing consumedKcal={2320} targetKcal={2000} />
    )

    expect(screen.getByText("320")).toBeInTheDocument()
    expect(screen.getByText(/kcal over/i)).toBeInTheDocument()
    expect(screen.getByText("Over Limit")).toBeInTheDocument()
    expect(container.querySelector("[data-status='over']")).toBeInTheDocument()
  })

  it("increments WaterTracker when +250 ml and +500 ml buttons are clicked", async () => {
    const user = userEvent.setup()

    function WaterHarness() {
      const [ml, setMl] = React.useState(1000)
      return (
        <WaterTracker
          waterMl={ml}
          waterTargetMl={2500}
          onAddWater={(delta) => setMl((prev) => prev + delta)}
        />
      )
    }

    render(<WaterHarness />)

    expect(screen.getByText(/1,000 \/ 2,500 ml/i)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /\+250 ml/i }))
    expect(screen.getByText(/1,250 \/ 2,500 ml/i)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /\+500 ml/i }))
    expect(screen.getByText(/1,750 \/ 2,500 ml/i)).toBeInTheDocument()
  })

  it("shows empty state CTA when no meals are logged today", () => {
    render(<TodaysMeals meals={[]} />)

    expect(screen.getByText(/no meals logged today/i)).toBeInTheDocument()
    const cta = screen.getByRole("link", { name: /log your first meal/i })
    expect(cta).toHaveAttribute("href", "/log-meal")
  })
})
