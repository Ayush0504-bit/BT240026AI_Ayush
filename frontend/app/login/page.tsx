import type { Metadata } from "next"
import { AuthSplitShell } from "@/components/auth-split-shell"
import { LoginForm } from "@/components/login-form"

export const metadata: Metadata = {
  title: "Sign In",
}

export default function LoginPage() {
  return (
    <AuthSplitShell
      title="Welcome back"
      subtitle="Sign in to view your daily calories, logged meals, and weekly plan."
    >
      <LoginForm />
    </AuthSplitShell>
  )
}
