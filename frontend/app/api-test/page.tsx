"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, FlaskConical, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { ThemeToggle } from "@/components/theme-toggle"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { api, ApiError, resetMockDatabase, USE_MOCK_API } from "@/lib/api"

/**
 * Temporary Part 2 test hook page to verify the typed API client and localStorage mock layer.
 * Also available via window.__fitcoachApi in browser DevTools during development.
 */
export default function ApiTestPage() {
  const { user, login, logout, refreshUser } = useAuth()
  const [busyLabel, setBusyLabel] = React.useState<string | null>(null)
  const [output, setOutput] = React.useState<string>(
    "Click any action below to inspect the mock API response."
  )

  async function runAction(label: string, fn: () => Promise<unknown>) {
    setBusyLabel(label)
    try {
      const result = await fn()
      setOutput(JSON.stringify(result ?? { ok: true }, null, 2))
      toast.success(`${label} succeeded`)
    } catch (err) {
      const message =
        err instanceof ApiError
          ? `ApiError (${err.status}): ${err.message}`
          : err instanceof Error
            ? err.message
            : "Unknown error"
      setOutput(message)
      toast.error(message)
    } finally {
      setBusyLabel(null)
    }
  }

  function handleReset() {
    resetMockDatabase()
    void refreshUser()
    setOutput("Mock database reset to initial seeded state.")
    toast.success("Mock database reset")
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-medium hover:bg-muted"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Dashboard</span>
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <FlaskConical className="size-5 text-green-600" aria-hidden="true" />
            <span>Data Layer Test Hook</span>
          </h1>
          <Badge variant="secondary">
            {USE_MOCK_API ? "Mock Mode" : "Live FastAPI"}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="rounded-xl"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>Reset Mock DB</span>
          </Button>
          <ThemeToggle />
        </div>
      </div>

      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle>Current Session</CardTitle>
          <CardDescription>
            {user
              ? `Signed in as ${user.name} (${user.email}) — role: ${user.role}`
              : "Not signed in"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={busyLabel !== null}
            onClick={() => runAction("getMe", () => api.auth.getMe())}
          >
            auth.getMe()
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("login (athlete)", () =>
                login({ email: "athlete@fitcoach.app", password: "password123" })
              )
            }
          >
            login(athlete)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("login (admin)", () =>
                login({ email: "admin@fitcoach.app", password: "admin123" })
              )
            }
          >
            login(admin)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("duplicate register", () =>
                api.auth.register({
                  name: "Test",
                  email: "athlete@fitcoach.app",
                  password: "password123",
                })
              )
            }
          >
            Test Duplicate Error
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={busyLabel !== null}
            onClick={() => runAction("logout", () => logout())}
          >
            logout()
          </Button>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle>Endpoint Smoke Checks</CardTitle>
          <CardDescription>
            {busyLabel
              ? `Running ${busyLabel}...`
              : "Each call runs through /lib/api with realistic mock latency."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("getDashboardToday", () =>
                api.dashboard.getDashboardToday()
              )
            }
          >
            dashboard.getDashboardToday()
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("addWater(250)", () => api.dashboard.addWater(250))
            }
          >
            dashboard.addWater(250)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyLabel !== null}
            onClick={() => runAction("getMeals", () => api.meals.getMeals())}
          >
            meals.getMeals()
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("analyzeMeal", () => {
                const sample = new File(["img"], "thali.jpg", {
                  type: "image/jpeg",
                })
                return api.meals.analyzeMeal(sample)
              })
            }
          >
            meals.analyzeMeal(sample.jpg)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("getCurrentPlan", () => api.plans.getCurrentPlan())
            }
          >
            plans.getCurrentPlan()
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("getProgress(30d)", () => api.progress.getProgress("30d"))
            }
          >
            progress.getProgress(&quot;30d&quot;)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("sendChatMessage", () =>
                api.coach.sendChatMessage("Suggest a high protein veg lunch")
              )
            }
          >
            coach.sendChatMessage()
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("listFoods", () => api.admin.listFoods())
            }
          >
            admin.listFoods()
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyLabel !== null}
            onClick={() =>
              runAction("getAdminStats", () => api.admin.getAdminStats())
            }
          >
            admin.getAdminStats()
          </Button>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle>Response Output</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="max-h-96 overflow-auto rounded-xl bg-muted p-4 text-xs leading-relaxed text-foreground">
            {output}
          </pre>
        </CardContent>
      </Card>
    </div>
  )
}
