"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Utensils } from "lucide-react"
import { useForm } from "react-hook-form"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  createFoodInputSchema,
  type CreateFoodInput,
  type FoodDatabaseItem,
} from "@/types"

export interface FoodFormDialogProps {
  open: boolean
  editingFood: FoodDatabaseItem | null
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSubmitFood: (values: CreateFoodInput, editingId?: string) => void
}

function FoodFormBody({
  editingFood,
  isSaving,
  onSubmitFood,
}: {
  editingFood: FoodDatabaseItem | null
  isSaving: boolean
  onSubmitFood: (values: CreateFoodInput, editingId?: string) => void
}) {
  const form = useForm<CreateFoodInput>({
    resolver: zodResolver(createFoodInputSchema),
    defaultValues: editingFood
      ? {
          name: editingFood.name,
          category: editingFood.category,
          kcalPer100g: editingFood.kcalPer100g,
          proteinPer100g: editingFood.proteinPer100g,
          carbsPer100g: editingFood.carbsPer100g,
          fatPer100g: editingFood.fatPer100g,
          defaultServingGrams: editingFood.defaultServingGrams,
        }
      : {
          name: "",
          category: "Indian Dishes",
          kcalPer100g: 150,
          proteinPer100g: 6,
          carbsPer100g: 20,
          fatPer100g: 4,
          defaultServingGrams: 150,
        },
  })

  function parseNum(val: string): number {
    return val === "" ? Number.NaN : Number(val)
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((vals) =>
          onSubmitFood(vals, editingFood?.id)
        )}
        noValidate
        className="space-y-4"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <Utensils
              className="size-5 text-green-600 dark:text-green-400"
              aria-hidden="true"
            />
            <span>{editingFood ? "Edit Food Item" : "Add Food Item"}</span>
          </DialogTitle>
          <DialogDescription>
            Enter nutrition values per 100g and a standard serving size.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Food Name</FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    placeholder="e.g. Khichdi"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Category</FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    placeholder="e.g. Indian Curries"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <FormField
            control={form.control}
            name="kcalPer100g"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Kcal / 100g</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="1"
                    value={Number.isNaN(field.value) ? "" : field.value ?? ""}
                    onChange={(e) => field.onChange(parseNum(e.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="proteinPer100g"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Protein (g)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.1"
                    value={Number.isNaN(field.value) ? "" : field.value ?? ""}
                    onChange={(e) => field.onChange(parseNum(e.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="carbsPer100g"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Carbs (g)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.1"
                    value={Number.isNaN(field.value) ? "" : field.value ?? ""}
                    onChange={(e) => field.onChange(parseNum(e.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="fatPer100g"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Fat (g)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.1"
                    value={Number.isNaN(field.value) ? "" : field.value ?? ""}
                    onChange={(e) => field.onChange(parseNum(e.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="defaultServingGrams"
            render={({ field }) => (
              <FormItem className="col-span-2 sm:col-span-2">
                <FormLabel>Default Serving (g)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="5"
                    value={Number.isNaN(field.value) ? "" : field.value ?? ""}
                    onChange={(e) => field.onChange(parseNum(e.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <DialogFooter showCloseButton>
          <Button
            type="submit"
            disabled={isSaving}
            className="rounded-xl bg-green-600 text-white hover:bg-green-700"
          >
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Saving...</span>
              </>
            ) : (
              <span>{editingFood ? "Save food" : "Add food"}</span>
            )}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  )
}

/**
 * Validated modal dialog for creating or editing a food database entry.
 */
export function FoodFormDialog({
  open,
  editingFood,
  isSaving,
  onOpenChange,
  onSubmitFood,
}: FoodFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl sm:max-w-lg">
        <FoodFormBody
          key={`${editingFood?.id ?? "new"}-${open ? "open" : "closed"}`}
          editingFood={editingFood}
          isSaving={isSaving}
          onSubmitFood={onSubmitFood}
        />
      </DialogContent>
    </Dialog>
  )
}
