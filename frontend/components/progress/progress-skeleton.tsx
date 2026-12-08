import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Loading skeleton matching the stat grid, chart cards, and summary card on /progress.
 */
export function ProgressSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading progress analytics"
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Card key={idx} className="rounded-2xl shadow-sm">
            <CardContent className="space-y-2 p-4">
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton className="h-7 w-20 rounded-md" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <Skeleton className="h-6 w-40 rounded-md" />
          <Skeleton className="h-4 w-56 rounded-md" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full rounded-xl" />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <Skeleton className="h-6 w-44 rounded-md" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-60 w-full rounded-xl" />
          </CardContent>
        </Card>
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <Skeleton className="h-6 w-40 rounded-md" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-60 w-full rounded-xl" />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
