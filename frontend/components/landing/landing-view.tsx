"use client"

import Link from "next/link"
import {
  ArrowRight,
  Bot,
  CalendarDays,
  Camera,
  CheckCircle2,
  Dumbbell,
  LineChart,
  ShieldCheck,
  Sparkles,
  Utensils,
} from "lucide-react"
import { AppLogo } from "@/components/app-logo"
import { useAuth } from "@/components/auth-provider"
import { CalorieRing } from "@/components/dashboard/calorie-ring"
import { MacroBar } from "@/components/dashboard/macro-bar"
import { LandingFaq } from "@/components/landing/landing-faq"
import { LandingNavbar } from "@/components/landing/landing-navbar"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const STEPS = [
  {
    step: "01",
    title: "Snap",
    description:
      "Take a photo of your plate on mobile or drag and drop an image from your gallery.",
    icon: Camera,
  },
  {
    step: "02",
    title: "Analyze",
    description:
      "FitCoach identifies foods, estimates gram portions, and lets you fine-tune macros instantly.",
    icon: Sparkles,
  },
  {
    step: "03",
    title: "Plan",
    description:
      "Follow a tailored 7-day meal and workout schedule with grocery lists and progress charts.",
    icon: CalendarDays,
  },
]

const FEATURES = [
  {
    title: "Photo Calorie & Macro AI",
    description:
      "Skip tedious manual searching — upload any meal photo and review confidence-scored nutrition estimates.",
    icon: Camera,
  },
  {
    title: "Indian & Global Food Catalog",
    description:
      "Built for real home-cooked meals including roti, dal, paneer, idli, dosa, sambar, poha, and more.",
    icon: Utensils,
  },
  {
    title: "7-Day Meal & Workout Plans",
    description:
      "Balanced weekly menus respecting your allergies and diet, paired with equipment-matched workouts.",
    icon: Dumbbell,
  },
  {
    title: "Progress & Weight Trends",
    description:
      "Interactive Recharts visualizations track weight check-ins, calorie consistency, and macro averages.",
    icon: LineChart,
  },
  {
    title: "Context-Aware AI Coach",
    description:
      "Ask for meal swaps or high-protein snack ideas tailored to your remaining calories for the day.",
    icon: Bot,
  },
  {
    title: "Private & Exportable Data",
    description:
      "Your data stays in your control — export a complete JSON copy or delete your account anytime.",
    icon: ShieldCheck,
  },
]

const EXAMPLE_MEAL_ITEMS = [
  { name: "Roti (Whole Wheat)", grams: 75, kcal: 223, p: 7.4, c: 42.0, f: 2.8, conf: 94 },
  { name: "Dal Tadka", grams: 180, kcal: 212, p: 11.5, c: 27.4, f: 6.5, conf: 91 },
  { name: "Paneer Bhurji", grams: 120, kcal: 246, p: 16.1, c: 5.0, f: 18.1, conf: 88 },
]

/**
 * Public landing page (/) showcasing FitCoach with a live component preview,
 * 3-step workflow, 6-card features grid, example meal analysis, FAQ, and footer.
 */
export function LandingView() {
  const { user } = useAuth()
  const primaryHref = user ? "/dashboard" : "/register"
  const primaryLabel = user ? "Go to dashboard" : "Get started free"

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <LandingNavbar />

      <main>
        {/* HERO SECTION */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-12">
            <div className="animate-fade-up space-y-6">
              <Badge
                variant="secondary"
                className="gap-1.5 rounded-full bg-emerald-500/15 px-3.5 py-1 text-xs font-semibold text-green-700 dark:text-green-300"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                <span>AI Fitness &amp; Diet Coach</span>
              </Badge>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
                Snap your meals.{" "}
                <span className="text-green-600 dark:text-green-400">
                  Stay on target every week.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                FitCoach estimates calories and macros from meal photos, tracks
                hydration and weight trends, and builds personalized 7-day meal
                and workout plans.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={primaryHref}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-green-600 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>

                <Link
                  href="/login"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-card px-5 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Try demo account
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-green-600" aria-hidden="true" />
                  Indian &amp; global foods
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-green-600" aria-hidden="true" />
                  Light &amp; dark mode
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-green-600" aria-hidden="true" />
                  No medical claims
                </span>
              </div>
            </div>

            {/* Real-component interactive dashboard mockup */}
            <div
              aria-label="Live FitCoach dashboard preview"
              className="animate-fade-up rounded-3xl border border-border bg-muted/40 p-4 shadow-lg sm:p-6"
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Live App Preview
                </span>
                <Badge
                  variant="secondary"
                  className="rounded-full bg-emerald-500/15 text-green-700 dark:text-green-300"
                >
                  Today&apos;s Summary
                </Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <CalorieRing consumedKcal={1420} targetKcal={2000} />

                <Card className="flex flex-col justify-center rounded-2xl shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold">
                      Daily Macros
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <MacroBar label="Protein" consumed={98} target={133} />
                    <MacroBar
                      label="Carbs"
                      consumed={164}
                      target={220}
                      accentClass="bg-emerald-500 dark:bg-emerald-400"
                    />
                    <MacroBar
                      label="Fat"
                      consumed={41}
                      target={56}
                      accentClass="bg-slate-600 dark:bg-slate-400"
                    />
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS (3 STEPS) */}
        <section
          id="how-it-works"
          className="border-y border-border bg-muted/30 py-14 md:py-20"
        >
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="mx-auto max-w-2xl space-y-2 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-green-600 dark:text-green-400">
                How it works
              </p>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Three simple steps from plate to plan
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {STEPS.map((item) => {
                const Icon = item.icon
                return (
                  <Card
                    key={item.step}
                    className="hover-lift rounded-2xl shadow-sm"
                  >
                    <CardContent className="space-y-3 p-6">
                      <div className="flex items-center justify-between">
                        <span className="flex size-11 items-center justify-center rounded-xl bg-emerald-500/15 text-green-600 dark:text-green-400">
                          <Icon className="size-5" aria-hidden="true" />
                        </span>
                        <span className="text-sm font-bold text-muted-foreground">
                          {item.step}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold">{item.title}</h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </section>

        {/* FEATURES GRID (6 CARDS) */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="mx-auto mb-10 max-w-2xl space-y-2 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-green-600 dark:text-green-400">
              Features
            </p>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Everything you need to stay consistent
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon
              return (
                <Card
                  key={feat.title}
                  className="hover-lift rounded-2xl shadow-sm"
                >
                  <CardContent className="space-y-3 p-6">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-green-600 dark:text-green-400">
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold">{feat.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {feat.description}
                    </p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </section>

        {/* EXAMPLE MEAL ANALYSIS CARD */}
        <section className="border-y border-border bg-muted/30 py-14 md:py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-2">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-green-600 dark:text-green-400">
                Sample AI Analysis
              </p>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Transparent estimates you can edit anytime
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Every scanned plate is broken down item by item with confidence
                scores, editable gram weights, and clear protein, carb, and fat
                totals before saving.
              </p>
              <Link
                href={primaryHref}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-green-600 px-5 text-sm font-semibold text-white hover:bg-green-700"
              >
                <span>Try logging a meal</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <Card className="rounded-2xl shadow-md">
              <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
                <div>
                  <CardTitle className="text-base font-bold">
                    Lunch Plate Analysis
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    3 detected items • Editable portions
                  </p>
                </div>
                <Badge className="rounded-full bg-green-600 text-white">
                  681 kcal
                </Badge>
              </CardHeader>

              <CardContent className="space-y-3 pt-4">
                {EXAMPLE_MEAL_ITEMS.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.grams}g • P {item.p}g • C {item.c}g • F {item.f}g
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-bold text-green-600 dark:text-green-400">
                        {item.kcal} kcal
                      </p>
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        {item.conf}% match
                      </span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>

        {/* FAQ ACCORDION */}
        <section id="faq" className="mx-auto max-w-3xl px-4 py-14 sm:px-6 md:py-20">
          <div className="mb-8 space-y-2 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-green-600 dark:text-green-400">
              FAQ
            </p>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Frequently asked questions
            </h2>
          </div>

          <LandingFaq />
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-border bg-card py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="space-y-1.5">
            <AppLogo href="/" />
            <p className="text-xs text-muted-foreground">
              General fitness and nutrition guidance — not medical advice.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-muted-foreground">
            <Link href="/dashboard" className="hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/log-meal" className="hover:text-foreground">
              Log Meal
            </Link>
            <Link href="/plan" className="hover:text-foreground">
              Weekly Plan
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Login
            </Link>
            <Link href="/register" className="hover:text-foreground">
              Get started
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
