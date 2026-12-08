"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Sparkles } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { PasswordInput } from "@/components/password-input"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { ApiError, USE_MOCK_API } from "@/lib/api"
import { registerFormSchema, type RegisterFormValues } from "@/types"

/**
 * Registration form with name, email, password (min 8 + number),
 * confirm password match check, and demo user option.
 */
export function RegisterForm() {
  const router = useRouter()
  const { user, isLoading, register, login } = useAuth()
  const [isDemoLoading, setIsDemoLoading] = React.useState(false)

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  })

  React.useEffect(() => {
    if (!isLoading && user) {
      router.replace(user.hasProfile ? "/dashboard" : "/onboarding")
    }
  }, [isLoading, user, router])

  async function onSubmit(values: RegisterFormValues) {
    try {
      const created = await register({
        name: values.name,
        email: values.email,
        password: values.password,
      })
      toast.success("Account created! Let's personalize your plan.")
      router.push(created.hasProfile ? "/dashboard" : "/onboarding")
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to create your account right now."
      toast.error(message)
    }
  }

  async function handleDemoLogin() {
    setIsDemoLoading(true)
    try {
      const demoUser = await login(
        USE_MOCK_API
          ? { email: "athlete@fitcoach.app", password: "password123" }
          : { email: "demo@fitcoach.app", password: "Demo@1234" }
      )
      toast.success(`Signed in as demo user (${demoUser.name})`)
      router.push(demoUser.hasProfile ? "/dashboard" : "/onboarding")
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to sign in as demo user."
      toast.error(message)
    } finally {
      setIsDemoLoading(false)
    }
  }

  const isBusy = form.formState.isSubmitting || isDemoLoading

  return (
    <div className="space-y-5">
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full Name</FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    autoComplete="name"
                    placeholder="Aarav Sharma"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <PasswordInput
                    autoComplete="new-password"
                    placeholder="At least 8 chars with a number"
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
                <FormLabel>Confirm Password</FormLabel>
                <FormControl>
                  <PasswordInput
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button
            type="submit"
            disabled={isBusy}
            className="h-10 w-full rounded-xl bg-green-600 font-semibold text-white hover:bg-green-700"
          >
            {form.formState.isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Creating account...</span>
              </>
            ) : (
              <span>Create Account</span>
            )}
          </Button>
        </form>
      </Form>

      <div className="flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs uppercase tracking-wider text-muted-foreground">
          or
        </span>
        <Separator className="flex-1" />
      </div>

      <Button
        type="button"
        variant="outline"
        disabled={isBusy}
        onClick={() => void handleDemoLogin()}
        className="h-10 w-full rounded-xl"
      >
        {isDemoLoading ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>Loading demo account...</span>
          </>
        ) : (
          <>
            <Sparkles
              className="size-4 text-green-600 dark:text-green-400"
              aria-hidden="true"
            />
            <span>Continue as demo user</span>
          </>
        )}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-green-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-green-400"
        >
          Sign in
        </Link>
      </p>
    </div>
  )
}
