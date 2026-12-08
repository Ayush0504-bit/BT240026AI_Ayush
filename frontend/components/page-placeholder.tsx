"use client"

import Link from "next/link"
import { RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { NAV_ITEMS } from "@/lib/navigation"

interface PagePlaceholderProps {
  /** Page heading shown at the top of the route */
  title: string
  /** Brief beginner-friendly description of what this screen will show */
  description: string
  /** Empty-state title inside the card */
  emptyTitle: string
  /** Empty-state explanation */
  emptyDescription: string
  /** Navigation route href matching NAV_ITEMS to render its icon */
  routeHref: string
  /** Working destination for the primary CTA inside the empty state */
  actionHref: string
  /** Label for the working primary CTA */
  actionLabel: string
}

/**
 * Reusable Part 1 placeholder layout displaying a real page title, description,
 * loading skeleton preview cards, and an empty-state card with working actions.
 */
export function PagePlaceholder({
  title,
  description,
  emptyTitle,
  emptyDescription,
  routeHref,
  actionHref,
  actionLabel,
}: PagePlaceholderProps) {
  const navItem = NAV_ITEMS.find((item) => item.href === routeHref)
  const Icon = navItem?.icon

  function handleCheckStatus() {
    toast.info(`${title} is ready for data integration in upcoming parts.`)
  }

  return (
    <section aria-labelledby="page-heading" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1
              id="page-heading"
              className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              {title}
            </h1>
            <Badge
              variant="secondary"
              className="rounded-full bg-emerald-500/15 text-green-700 dark:text-green-300"
            >
              Shell Ready
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground sm:text-base">
            {description}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handleCheckStatus}
          className="w-fit rounded-xl"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          <span>Refresh View</span>
        </Button>
      </div>

      {/* Loading skeleton preview for upcoming cards and metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading preview placeholders">
        <Card className="rounded-2xl shadow-sm">
          <CardHeader className="space-y-2 pb-2">
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="h-7 w-32 rounded-md" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-3 w-full rounded-md" />
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader className="space-y-2 pb-2">
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="h-7 w-24 rounded-md" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-3 w-4/5 rounded-md" />
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm sm:col-span-2 lg:col-span-1">
          <CardHeader className="space-y-2 pb-2">
            <Skeleton className="h-4 w-20 rounded-md" />
            <Skeleton className="h-7 w-36 rounded-md" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-3 w-3/4 rounded-md" />
          </CardContent>
        </Card>
      </div>

      {/* Empty-state card */}
      <Card className="rounded-2xl border-dashed shadow-sm">
        <CardHeader className="items-center text-center pt-8">
          <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-green-600 dark:text-green-400">
            {Icon ? <Icon className="size-6" aria-hidden="true" /> : null}
          </div>
          <CardTitle className="text-lg font-semibold">{emptyTitle}</CardTitle>
          <CardDescription className="max-w-md text-sm">
            {emptyDescription}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center pb-8 pt-2">
          <Link
            href={actionHref}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-green-600 px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {actionLabel}
          </Link>
        </CardContent>
      </Card>
    </section>
  )
}
