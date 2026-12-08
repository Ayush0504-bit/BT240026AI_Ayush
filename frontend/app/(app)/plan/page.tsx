import type { Metadata } from "next"
import { PlanView } from "@/components/plan/plan-view"

export const metadata: Metadata = {
  title: "Weekly Plan",
}

export default function PlanPage() {
  return <PlanView />
}
