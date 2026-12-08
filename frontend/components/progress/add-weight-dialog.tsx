"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Scale } from "lucide-react"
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
import { getTodayDateKey } from "@/lib/date"
import { addWeightInputSchema, type AddWeightInput } from "@/types"

export interface AddWeightDialogProps {
  open: boolean
  defaultWeightKg?: number
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSubmitWeight: (values: AddWeightInput) => void
}

function AddWeightFormBody({
  defaultWeightKg,
  isSaving,
  onSubmitWeight,
}: {
  defaultWeightKg?: number
  isSaving: boolean
  onSubmitWeight: (values: AddWeightInput) => void
}) {
  const form = useForm<AddWeightInput>({
    resolver: zodResolver(addWeightInputSchema),
    defaultValues: {
      date: getTodayDateKey(),
      weightKg: defaultWeightKg ?? 74,
      note: "",
    },
  })

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmitWeight)}
        noValidate
        className="space-y-4"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <Scale
              className="size-5 text-green-600 dark:text-green-400"
              aria-hidden="true"
            />
            <span>Log Weight Check-In</span>
          </DialogTitle>
          <DialogDescription>
            Record your body weight to update your trend chart.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    max={getTodayDateKey()}
                    value={field.value ?? getTodayDateKey()}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="weightKg"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Weight (kg)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.1"
                    min={30}
                    max={300}
                    value={Number.isNaN(field.value) ? "" : field.value ?? ""}
                    onChange={(e) => {
                      const val = e.target.value
                      field.onChange(val === "" ? Number.NaN : Number(val))
                    }}
                    onBlur={field.onBlur}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Note (optional)</FormLabel>
              <FormControl>
                <Input
                  type="text"
                  placeholder="e.g. Morning weigh-in before breakfast"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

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
              <span>Save weight</span>
            )}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  )
}

/**
 * Validated modal dialog to add a new weight entry (date + kg + optional note).
 */
export function AddWeightDialog({
  open,
  defaultWeightKg,
  isSaving,
  onOpenChange,
  onSubmitWeight,
}: AddWeightDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <AddWeightFormBody
          key={`${defaultWeightKg ?? "wt"}-${open ? "open" : "closed"}`}
          defaultWeightKg={defaultWeightKg}
          isSaving={isSaving}
          onSubmitWeight={onSubmitWeight}
        />
      </DialogContent>
    </Dialog>
  )
}
