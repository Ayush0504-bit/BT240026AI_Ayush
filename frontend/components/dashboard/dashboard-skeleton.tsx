import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Full-screen skeleton loader matching every card in the dashboard layout.
 */
export function DashboardSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading dashboard data"
    >
      {/* Greeting header skeleton */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64 rounded-lg" />
          <Skeleton className="h-4 w-40 rounded-md" />
        </div>
        <Skeleton className="h-8 w-32 rounded-full" />
      </div>

      {/* Main responsive grid skeleton */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* CalorieRing card skeleton */}
        <Card className="rounded-2xl shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <Skeleton className="h-5 w-32 rounded-md" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4 pt-2">
            <Skeleton className="size-48 rounded-full" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </CardContent>
        </Card>

        {/* MacroBars + WaterTracker column skeleton */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <Skeleton className="h-5 w-36 rounded-md" />
            </CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-8 w-full rounded-md" />
              <Skeleton className="h-8 w-full rounded-md" />
              <Skeleton className="h-8 w-full rounded-md" />
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <Skeleton className="h-5 w-32 rounded-md" />
                <Skeleton className="h-4 w-44 rounded-md" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-2.5 w-full rounded-full" />
                <div className="grid grid-cols-2 gap-2.5">
                  <Skeleton className="h-9 rounded-xl" />
                  <Skeleton className="h-9 rounded-xl" />
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <Skeleton className="h-5 w-28 rounded-md" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-4 w-full rounded-md" />
                <Skeleton className="h-4 w-5/6 rounded-md" />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Today's meals skeleton */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <Skeleton className="h-6 w-36 rounded-md" />
          <Skeleton className="h-4 w-64 rounded-md" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </CardContent>
      </Card>
    </div>
  )
}
