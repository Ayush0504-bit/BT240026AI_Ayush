"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, ShieldCheck, Sparkles } from "lucide-react"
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
import { loginInputSchema, type LoginInput } from "@/types"

/**
 * Login form with react-hook-form + zod validation, show/hide password,
 * demo user sign-in, and automatic redirect based on onboarding status.
 */
export function LoginForm() {
  const router = useRouter()
  const { user, isLoading, login } = useAuth()
  const [isDemoLoading, setIsDemoLoading] = React.useState(false)

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginInputSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  // Redirect already signed-in users immediately
  React.useEffect(() => {
    if (!isLoading && user) {
      router.replace(user.hasProfile ? "/dashboard" : "/onboarding")
    }
  }, [isLoading, user, router])

  async function onSubmit(values: LoginInput) {
    try {
      const signedInUser = await login(values)
      toast.success(`Welcome back, ${signedInUser.name}!`)
      router.push(signedInUser.hasProfile ? "/dashboard" : "/onboarding")
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to sign in right now. Please try again."
      toast.error(message)
    }
  }

  async function handleDemoLogin(role: "user" | "admin" = "user") {
    setIsDemoLoading(true)
    try {
      const credentials = USE_MOCK_API
        ? role === "admin"
          ? { email: "admin@fitcoach.app", password: "admin123" }
          : { email: "athlete@fitcoach.app", password: "password123" }
        : role === "admin"
          ? { email: "admin@fitcoach.app", password: "Admin@1234" }
          : { email: "demo@fitcoach.app", password: "Demo@1234" }
      const demoUser = await login(credentials)
      toast.success(
        `Signed in as ${role === "admin" ? "demo admin" : "demo user"} (${demoUser.name})`
      )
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
                    autoComplete="current-password"
                    placeholder="Min. 8 chars with a number"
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
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign In</span>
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

      <div className="grid gap-2.5 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          disabled={isBusy}
          onClick={() => void handleDemoLogin("user")}
          className="h-10 w-full rounded-xl"
        >
          {isDemoLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Signing in...</span>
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

        <Button
          type="button"
          variant="outline"
          disabled={isBusy}
          onClick={() => void handleDemoLogin("admin")}
          className="h-10 w-full rounded-xl"
        >
          <ShieldCheck
            className="size-4 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>Demo admin</span>
        </Button>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        New to FitCoach?{" "}
        <Link
          href="/register"
          className="font-semibold text-green-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-green-400"
        >
          Create an account
        </Link>
      </p>
    </div>
  )
}
