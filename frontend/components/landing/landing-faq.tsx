"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "cn"

const FAQ_ITEMS = [
  {
    id: "accuracy",
    question: "How accurate are the meal photo calorie and macro estimates?",
    answer:
      "AI estimates give you a fast, practical starting point in seconds. Before saving any meal, you can edit food names and adjust gram weights with instant calorie and macro recalculation.",
  },
  {
    id: "medical",
    question: "Is FitCoach medical or clinical nutrition advice?",
    answer:
      "No. FitCoach is an educational and general wellness tool, not medical advice. Calorie and macro targets use standard Mifflin-St Jeor formulas with safety floors, and do not replace guidance from a physician or registered dietitian.",
  },
  {
    id: "privacy",
    question: "How is my personal data stored and kept private?",
    answer:
      "In mock mode, all profile, meal, weight, and chat data stays privately inside your own browser's localStorage. From Profile -> Account, you can export your full JSON data or permanently delete your account anytime.",
  },
  {
    id: "indian-foods",
    question: "Does FitCoach support Indian home-cooked meals and vegetarian diets?",
    answer:
      "Yes. Our food database includes everyday Indian staples like roti, dal tadka, paneer butter masala, idli, dosa, sambar, poha, chole, and curd alongside global fitness foods, with support for vegetarian, vegan, eggetarian, and non-veg plans.",
  },
  {
    id: "swaps",
    question: "Can I swap meals in my weekly plan or log them in one click?",
    answer:
      "Yes. Every planned meal on your 7-day schedule has a Swap button to substitute a similar-calorie alternative and a Log this meal button that adds it directly to today's tracker.",
  },
]

/**
 * Accessible FAQ accordion for the FitCoach landing page.
 */
export function LandingFaq() {
  const [openId, setOpenId] = React.useState<string | null>("accuracy")

  return (
    <div className="space-y-3">
      {FAQ_ITEMS.map((item) => {
        const isOpen = openId === item.id
        const panelId = `faq-panel-${item.id}`

        return (
          <div
            key={item.id}
            className="rounded-2xl border border-border bg-card shadow-xs transition-colors"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-base"
            >
              <span>{item.question}</span>
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                  isOpen && "rotate-180 text-green-600 dark:text-green-400"
                )}
                aria-hidden="true"
              />
            </button>

            {isOpen && (
              <div
                id={panelId}
                className="border-t border-border px-5 py-3.5 text-sm leading-relaxed text-muted-foreground"
              >
                {item.answer}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
