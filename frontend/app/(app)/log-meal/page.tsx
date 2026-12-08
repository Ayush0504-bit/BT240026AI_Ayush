import type { Metadata } from "next"
import { LogMealFlow } from "@/components/meal/log-meal-flow"

export const metadata: Metadata = {
  title: "Log Meal",
}

export default function LogMealPage() {
  return <LogMealFlow />
}
