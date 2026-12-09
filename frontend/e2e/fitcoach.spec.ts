import { expect, test } from "@playwright/test"

// Valid 1x1 transparent PNG bytes for testing photo upload + canvas resize
const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="

test.describe("FitCoach End-to-End Flows (Mock API)", () => {
  test("(a) register -> onboarding -> dashboard", async ({ page }) => {
    await page.goto("/register")

    await page.getByLabel(/full name/i).fill("Priya Nair")
    await page.getByLabel(/email/i).fill("priya.e2e@fitcoach.app")
    await page
      .getByRole("textbox", { name: "Password", exact: true })
      .fill("StrongPass1")
    await page
      .getByRole("textbox", { name: "Confirm Password", exact: true })
      .fill("StrongPass1")
    await page.getByRole("button", { name: /create account/i }).click()

    await expect(page).toHaveURL(/\/onboarding/, { timeout: 15000 })
    await expect(page.getByText(/step 1 of 5/i)).toBeVisible()

    // Step 1 -> Step 2
    await page.getByRole("button", { name: /^next$/i }).click()
    await expect(page.getByText(/step 2 of 5/i)).toBeVisible()

    // Step 2 (Goal) -> Step 3
    await page.getByRole("radio", { name: /maintain/i }).click()
    await page.getByRole("button", { name: /^next$/i }).click()
    await expect(page.getByText(/step 3 of 5/i)).toBeVisible()

    // Step 3 (Activity) -> Step 4
    await page.getByRole("button", { name: /^next$/i }).click()
    await expect(page.getByText(/step 4 of 5/i)).toBeVisible()

    // Step 4 (Diet) -> Step 5 (Review)
    await page.getByRole("button", { name: /^next$/i }).click()
    await expect(page.getByText(/step 5 of 5/i)).toBeVisible()
    await expect(page.getByText(/your daily targets/i)).toBeVisible()

    await page.getByRole("button", { name: /finish/i }).click()
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 })
    await expect(page.getByRole("heading", { name: /priya/i })).toBeVisible()
    await expect(page.getByText(/daily calories/i)).toBeVisible()
  })

  test("(b) log a meal from photo upload to dashboard update", async ({
    page,
  }) => {
    await page.goto("/login")
    await page.getByRole("button", { name: /continue as demo user/i }).click()
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 })

    // Capture current consumed calories readout on dashboard
    const ring = page.getByRole("img", { name: /calorie progress:/i })
    await expect(ring).toBeVisible()
    const initialAria = await ring.getAttribute("aria-label")

    // Go to /log-meal
    await page.getByRole("link", { name: /^log meal$/i }).first().click()
    await expect(page).toHaveURL(/\/log-meal/)

    // Upload image file
    const fileInput = page.getByLabel(/meal photo file input/i)
    await fileInput.setInputFiles({
      name: "lunch-plate.png",
      mimeType: "image/png",
      buffer: Buffer.from(TINY_PNG_BASE64, "base64"),
    })

    await expect(page.getByText(/lunch-plate\.png/i)).toBeVisible()
    await page.getByRole("button", { name: /analyze meal/i }).click()

    // Wait for STATE 3 review
    await expect(page.getByText(/review your meal/i)).toBeVisible({
      timeout: 15000,
    })

    // Save meal and verify dashboard updated
    await page.getByRole("button", { name: /save meal/i }).click()
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 })

    const updatedRing = page.getByRole("img", { name: /calorie progress:/i })
    await expect(updatedRing).toBeVisible()
    const updatedAria = await updatedRing.getAttribute("aria-label")
    expect(updatedAria).not.toEqual(initialAria)
  })

  test("(c) generate weekly plan and switch days", async ({ page }) => {
    // Register & onboard a fresh user who has no weekly plan yet
    await page.goto("/register")
    await page.getByLabel(/full name/i).fill("Rohan Mehta")
    await page.getByLabel(/email/i).fill("rohan.plan@fitcoach.app")
    await page
      .getByRole("textbox", { name: "Password", exact: true })
      .fill("StrongPass1")
    await page
      .getByRole("textbox", { name: "Confirm Password", exact: true })
      .fill("StrongPass1")
    await page.getByRole("button", { name: /create account/i }).click()

    await expect(page).toHaveURL(/\/onboarding/, { timeout: 15000 })
    for (let i = 0; i < 4; i++) {
      await page.getByRole("button", { name: /^next$/i }).click()
    }
    await page.getByRole("button", { name: /finish/i }).click()
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 })

    // Navigate to /plan
    await page.getByRole("link", { name: /weekly plan/i }).first().click()
    await expect(page).toHaveURL(/\/plan/)

    await expect(page.getByText(/no weekly plan generated yet/i)).toBeVisible()
    await page
      .getByRole("button", { name: /generate my weekly plan/i })
      .click()
    await page.getByRole("button", { name: /build 7-day plan/i }).click()

    await expect(page.getByText(/planned meals/i)).toBeVisible({
      timeout: 15000,
    })

    // Switch to Wednesday and Monday tabs
    await page.getByRole("tab", { name: /^wed/i }).click()
    await expect(
      page.getByRole("heading", { name: /wednesday plan/i })
    ).toBeVisible()
    await expect(page.getByText(/within target/i)).toBeVisible()

    await page.getByRole("tab", { name: /^mon/i }).click()
    await expect(
      page.getByRole("heading", { name: /monday plan/i })
    ).toBeVisible()
  })
})
