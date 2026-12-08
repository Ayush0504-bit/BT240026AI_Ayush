import * as React from "react"
import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MealReviewStep } from "@/components/meal/meal-review-step"
import { SEED_FOODS } from "@/lib/api/mock"
import { validateMealImageFile } from "@/lib/image"
import type { FoodItem } from "@/types"

const INITIAL_ITEMS: FoodItem[] = [
  {
    id: "food_dal",
    name: "Dal Tadka",
    grams: 100,
    kcal: 118,
    protein: 6.4,
    carbs: 15.2,
    fat: 3.6,
    confidence: 0.91,
  },
  {
    id: "food_roti",
    name: "Roti (Whole Wheat)",
    grams: 100,
    kcal: 297,
    protein: 9.8,
    carbs: 56.0,
    fat: 3.7,
    confidence: 0.88,
  },
]

function ReviewHarness({
  initialItems = INITIAL_ITEMS,
}: {
  initialItems?: FoodItem[]
}) {
  const [items, setItems] = React.useState<FoodItem[]>(initialItems)
  return (
    <MealReviewStep
      previewUrl=""
      mealType="lunch"
      items={items}
      foods={SEED_FOODS}
      remainingTodayKcal={1000}
      isSaving={false}
      onItemsChange={setItems}
      onSave={vi.fn()}
      onDiscard={vi.fn()}
    />
  )
}

describe("Part 5 Log Meal validation and editable review", () => {
  it("validates image file type and 5 MB max size", () => {
    const validJpg = new File(["ok"], "meal.jpg", { type: "image/jpeg" })
    expect(validateMealImageFile(validJpg)).toBeNull()

    const invalidPdf = new File(["pdf"], "menu.pdf", {
      type: "application/pdf",
    })
    expect(validateMealImageFile(invalidPdf)).toMatch(/jpg, png, or webp/i)

    const oversized = new File([new Uint8Array(6 * 1024 * 1024)], "huge.png", {
      type: "image/png",
    })
    expect(validateMealImageFile(oversized)).toMatch(/larger than 5 mb/i)
  })

  it("recalculates item and summary totals immediately when grams change", async () => {
    const user = userEvent.setup()
    render(<ReviewHarness />)

    // Initial total: 118 + 297 = 415 kcal -> 1000 - 415 = 585 kcal left
    expect(screen.getByText("415 kcal")).toBeInTheDocument()
    expect(
      screen.getByText(/585 kcal left after this meal/i)
    ).toBeInTheDocument()

    // Increase Dal Tadka by 10g (100g -> 110g => 118 -> 130 kcal, total 427 kcal)
    await user.click(
      screen.getByRole("button", { name: /increase dal tadka by 10g/i })
    )

    expect(screen.getByText("130 kcal")).toBeInTheDocument()
    expect(screen.getByText("427 kcal")).toBeInTheDocument()
    expect(
      screen.getByText(/573 kcal left after this meal/i)
    ).toBeInTheDocument()
  })

  it("deletes an item and updates total calories", async () => {
    const user = userEvent.setup()
    render(<ReviewHarness />)

    await user.click(
      screen.getByRole("button", { name: /remove dal tadka/i })
    )

    expect(screen.queryByDisplayValue("Dal Tadka")).not.toBeInTheDocument()
    expect(screen.getAllByText("297 kcal")).toHaveLength(2)
    expect(
      screen.getByText(/703 kcal left after this meal/i)
    ).toBeInTheDocument()
  })

  it("adds an item manually from the food search dialog", async () => {
    const user = userEvent.setup()
    render(<ReviewHarness />)

    await user.click(
      screen.getByRole("button", { name: /add item manually/i })
    )

    await user.type(screen.getByLabelText(/search foods/i), "Banana")
    await user.click(screen.getByRole("option", { name: /banana/i }))
    await user.click(screen.getByRole("button", { name: /add to meal/i }))

    expect(screen.getByDisplayValue("Banana")).toBeInTheDocument()
    // 415 + Math.round(89 * 118 / 100) = 415 + 105 = 520 kcal
    expect(screen.getByText("520 kcal")).toBeInTheDocument()
  })

  it("disables Save meal button when all items are removed", async () => {
    const user = userEvent.setup()
    render(<ReviewHarness initialItems={[INITIAL_ITEMS[0]]} />)

    const saveBtn = screen.getByRole("button", { name: /save meal/i })
    expect(saveBtn).toBeEnabled()

    await user.click(
      screen.getByRole("button", { name: /remove dal tadka/i })
    )

    expect(saveBtn).toBeDisabled()
    expect(screen.getByText(/no food items in this meal/i)).toBeInTheDocument()
  })
})
