"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  UtensilsCrossed,
} from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { FoodFormDialog } from "@/components/admin/food-form-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { api, ApiError } from "@/lib/api"
import { isAdmin } from "@/lib/auth"
import type { CreateFoodInput, FoodDatabaseItem } from "@/types"

const PAGE_SIZE = 8

/**
 * Admin Console (/admin):
 * - Enforces admin role; renders 403 Forbidden screen for regular users
 * - Displays platform stats cards (users, meals logged, avg kcal/meal, plans)
 * - Searchable, paginated Foods CRUD table (Add, Edit, Delete)
 */
export function AdminView() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const [search, setSearch] = React.useState("")
  const [page, setPage] = React.useState(1)
  const [formOpen, setFormOpen] = React.useState(false)
  const [editingFood, setEditingFood] = React.useState<FoodDatabaseItem | null>(
    null
  )
  const [deletingFood, setDeletingFood] =
    React.useState<FoodDatabaseItem | null>(null)

  const userIsAdmin = isAdmin(user)

  const statsQuery = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => api.admin.getAdminStats(),
    enabled: userIsAdmin,
  })

  const foodsQuery = useQuery({
    queryKey: ["admin", "foods", search],
    queryFn: () => api.admin.listFoods(search),
    enabled: userIsAdmin,
  })

  const saveFoodMutation = useMutation({
    mutationFn: ({
      values,
      editingId,
    }: {
      values: CreateFoodInput
      editingId?: string
    }) =>
      editingId
        ? api.admin.updateFood(editingId, values)
        : api.admin.addFood(values),
    onSuccess: async (_saved, vars) => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] })
      await queryClient.invalidateQueries({ queryKey: ["foods", "list"] })
      setFormOpen(false)
      setEditingFood(null)
      toast.success(
        vars.editingId ? "Food item updated" : "Food item added to database"
      )
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError ? err.message : "Could not save food item."
      toast.error(msg)
    },
  })

  const deleteFoodMutation = useMutation({
    mutationFn: (id: string) => api.admin.deleteFood(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] })
      await queryClient.invalidateQueries({ queryKey: ["foods", "list"] })
      setDeletingFood(null)
      toast.success("Food item deleted")
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError ? err.message : "Could not delete food item."
      toast.error(msg)
    },
  })

  // 403 Forbidden screen for non-admin users
  if (!userIsAdmin) {
    return (
      <Card className="mx-auto max-w-lg rounded-2xl border-destructive/30 shadow-sm">
        <CardHeader className="items-center pt-10 text-center">
          <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
            <ShieldAlert className="size-7" aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
            403 — Forbidden
          </p>
          <CardTitle className="text-2xl font-bold">
            Admin access required
          </CardTitle>
          <CardDescription className="max-w-sm">
            Your account does not have administrator permissions to view this
            page.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center pb-10">
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center rounded-xl bg-green-600 px-5 text-sm font-semibold text-white hover:bg-green-700"
          >
            Back to Dashboard
          </Link>
        </CardContent>
      </Card>
    )
  }

  const foods = foodsQuery.data ?? []
  const totalPages = Math.max(1, Math.ceil(foods.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedFoods = foods.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  )

  return (
    <section aria-labelledby="admin-heading" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1
              id="admin-heading"
              className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              Admin Console
            </h1>
            <Badge
              variant="secondary"
              className="rounded-full bg-emerald-500/15 text-green-700 dark:text-green-300"
            >
              Admin
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Monitor FitCoach usage metrics and manage the food nutrition catalog.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditingFood(null)
            setFormOpen(true)
          }}
          className="w-fit rounded-xl bg-green-600 text-white hover:bg-green-700"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>Add food</span>
        </Button>
      </div>

      {/* Stats cards */}
      {statsQuery.isLoading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : statsQuery.isError || !statsQuery.data ? (
        <Card className="rounded-2xl border-destructive/30 shadow-sm">
          <CardContent className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="size-4" aria-hidden="true" />
              <span>Failed to load admin stats.</span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void statsQuery.refetch()}
              className="rounded-xl"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="space-y-1.5 p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Total Users</span>
                <Users className="size-4 text-green-600" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold text-foreground">
                {statsQuery.data.totalUsers}
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm">
            <CardContent className="space-y-1.5 p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Meals Logged</span>
                <UtensilsCrossed
                  className="size-4 text-emerald-600"
                  aria-hidden="true"
                />
              </div>
              <p className="text-2xl font-bold text-foreground">
                {statsQuery.data.totalMealsLogged}
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm">
            <CardContent className="space-y-1.5 p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Avg kcal / Meal</span>
                <Flame className="size-4 text-amber-500" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold text-foreground">
                {statsQuery.data.avgDailyCalories} kcal
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm">
            <CardContent className="space-y-1.5 p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Plans Generated</span>
                <CalendarDays
                  className="size-4 text-green-600"
                  aria-hidden="true"
                />
              </div>
              <p className="text-2xl font-bold text-foreground">
                {statsQuery.data.activePlansCount}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Foods table card */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg font-bold">
              Foods Database ({foods.length})
            </CardTitle>
            <CardDescription>
              Nutrition values are stored per 100g.
            </CardDescription>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search foods or category..."
              aria-label="Search foods database"
              className="pl-9"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {foodsQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          ) : foodsQuery.isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <p className="text-sm text-destructive">
                Unable to load foods table.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void foodsQuery.refetch()}
                className="rounded-xl"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>Retry</span>
              </Button>
            </div>
          ) : pagedFoods.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border py-10 text-center">
              <p className="text-sm font-semibold text-foreground">
                No foods match &ldquo;{search}&rdquo;
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Clear the search or add a new food item.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/60 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Name</th>
                    <th className="px-3.5 py-2.5 font-semibold">Category</th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">
                      Kcal
                    </th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">
                      P / C / F
                    </th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">
                      Serving
                    </th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {pagedFoods.map((food) => (
                    <tr key={food.id} className="hover:bg-muted/30">
                      <td className="px-3.5 py-2.5 font-medium text-foreground">
                        {food.name}
                      </td>
                      <td className="px-3.5 py-2.5 text-muted-foreground">
                        {food.category}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold text-green-600 dark:text-green-400">
                        {food.kcalPer100g}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-xs text-muted-foreground">
                        {food.proteinPer100g}g / {food.carbsPer100g}g /{" "}
                        {food.fatPer100g}g
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-xs text-muted-foreground">
                        {food.defaultServingGrams}g
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Edit ${food.name}`}
                            onClick={() => {
                              setEditingFood(food)
                              setFormOpen(true)
                            }}
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Delete ${food.name}`}
                            onClick={() => setDeletingFood(food)}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {foods.length > PAGE_SIZE && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {safePage} of {totalPages} ({foods.length} items)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl"
                >
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-xl"
                >
                  <span>Next</span>
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Food Dialog */}
      <FoodFormDialog
        open={formOpen}
        editingFood={editingFood}
        isSaving={saveFoodMutation.isPending}
        onOpenChange={(open) => {
          setFormOpen(open)
          if (!open) setEditingFood(null)
        }}
        onSubmitFood={(values, editingId) =>
          saveFoodMutation.mutate({ values, editingId })
        }
      />

      {/* Delete confirmation dialog */}
      <Dialog
        open={deletingFood !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingFood(null)
        }}
      >
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete food item?</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove{" "}
              <strong className="text-foreground">{deletingFood?.name}</strong>{" "}
              from the food catalog?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleteFoodMutation.isPending}
              onClick={() => setDeletingFood(null)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteFoodMutation.isPending}
              onClick={() => {
                if (deletingFood) {
                  deleteFoodMutation.mutate(deletingFood.id)
                }
              }}
              className="rounded-xl"
            >
              {deleteFoodMutation.isPending ? "Deleting..." : "Confirm delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
