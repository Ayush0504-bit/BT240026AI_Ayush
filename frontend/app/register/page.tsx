import type { Metadata } from "next"
import { AuthSplitShell } from "@/components/auth-split-shell"
import { RegisterForm } from "@/components/register-form"

export const metadata: Metadata = {
  title: "Create Account",
}

export default function RegisterPage() {
  return (
    <AuthSplitShell
      title="Create your account"
      subtitle="Start tracking meals by photo and build your custom weekly plan."
    >
      <RegisterForm />
    </AuthSplitShell>
  )
}
