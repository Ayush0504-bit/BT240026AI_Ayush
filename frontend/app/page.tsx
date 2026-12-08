import type { Metadata } from "next"
import { LandingView } from "@/components/landing/landing-view"

export const metadata: Metadata = {
  title: "FitCoach — AI Fitness & Diet Coach",
  description:
    "Photograph meals for instant AI calorie and macro estimates, track progress, and generate personalized 7-day meal and workout plans.",
}

export default function HomePage() {
  return <LandingView />
}
