"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Download, KeyRound, Loader2, Trash2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { useAuth } from "@/components/auth-provider"
import { PasswordInput } from "@/components/password-input"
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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { api, ApiError } from "@/lib/api"
import { getTodayDateKey } from "@/lib/date"
import { passwordRuleSchema } from "@/types"

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: passwordRuleSchema,
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match",
    path: ["confirmPassword"],
  })

type ChangePasswordValues = z.infer<typeof changePasswordSchema>

/**
 * Account tab in /profile:
 * - Mock change password form
 * - Export my data (downloads JSON of profile, meals, and weight history)
 * - Delete account with type-DELETE-to-confirm safety dialog
 */
export function AccountTab() {
  const router = useRouter()
  const { user, refreshUser } = useAuth()

  const [isExporting, setIsExporting] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("")
  const [isDeleting, setIsDeleting] = React.useState(false)

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  })

  async function onChangePassword(values: ChangePasswordValues) {
    try {
      await api.auth.changePassword(values.currentPassword, values.newPassword)
      form.reset()
      toast.success("Password updated successfully")
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to change password right now."
      toast.error(msg)
    }
  }

  async function handleExportData() {
    setIsExporting(true)
    try {
      const { blob, filename } = await api.account.exportAccountData()
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = filename || `fitcoach-export-${getTodayDateKey()}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)

      toast.success("Exported your FitCoach data as JSON")
    } catch {
      toast.error("Could not export your data. Please try again.")
    } finally {
      setIsExporting(false)
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmText !== "DELETE") return
    setIsDeleting(true)
    try {
      await api.auth.deleteAccount()
      await refreshUser()
      setDeleteDialogOpen(false)
      toast.success("Account deleted")
      router.push("/login")
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to delete account right now."
      toast.error(msg)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Change password */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg font-bold">
            <KeyRound
              className="size-5 text-green-600 dark:text-green-400"
              aria-hidden="true"
            />
            <span>Change Password</span>
          </CardTitle>
          <CardDescription>
            Update the password for {user?.email ?? "your account"}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onChangePassword)}
              noValidate
              className="max-w-md space-y-4"
            >
              <FormField
                control={form.control}
                name="currentPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Current Password</FormLabel>
                    <FormControl>
                      <PasswordInput
                        autoComplete="current-password"
                        placeholder="Enter current password"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New Password</FormLabel>
                    <FormControl>
                      <PasswordInput
                        autoComplete="new-password"
                        placeholder="Min. 8 chars with a number"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm New Password</FormLabel>
                    <FormControl>
                      <PasswordInput
                        autoComplete="new-password"
                        placeholder="Re-enter new password"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                disabled={form.formState.isSubmitting}
                className="rounded-xl bg-green-600 text-white hover:bg-green-700"
              >
                {form.formState.isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>Update password</span>
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Export data + Danger zone */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Export My Data</CardTitle>
            <CardDescription>
              Download a JSON copy of your profile, logged meals, and weight
              entries.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="outline"
              disabled={isExporting}
              onClick={() => void handleExportData()}
              className="rounded-xl"
            >
              {isExporting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="size-4 text-green-600 dark:text-green-400" aria-hidden="true" />
              )}
              <span>Export my data</span>
            </Button>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-destructive/30 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-destructive">
              Delete Account
            </CardTitle>
            <CardDescription>
              Permanently remove your profile, meals, plans, and weight history
              from this browser.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setDeleteConfirmText("")
                setDeleteDialogOpen(true)
              }}
              className="rounded-xl"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              <span>Delete account</span>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Type-DELETE confirmation modal */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-destructive">
              Confirm account deletion
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone. Type <strong>DELETE</strong> below
              to permanently delete your account and all data.
            </DialogDescription>
          </DialogHeader>

          <Input
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="Type DELETE to confirm"
            aria-label="Type DELETE to confirm"
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setDeleteDialogOpen(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteConfirmText !== "DELETE" || isDeleting}
              onClick={() => void handleDeleteAccount()}
              className="rounded-xl"
            >
              {isDeleting ? "Deleting..." : "Confirm delete account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
