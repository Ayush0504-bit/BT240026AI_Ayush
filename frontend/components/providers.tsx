"use client"

import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ThemeProvider } from "next-themes"
import { AuthProvider } from "@/components/auth-provider"
import { OfflineBanner } from "@/components/offline-banner"
import { UnitsProvider } from "@/components/units-provider"
import { Toaster } from "@/components/ui/sonner"

/**
 * Root client providers for FitCoach:
 * - ThemeProvider (next-themes) for persistent light/dark mode
 * - QueryClientProvider (TanStack Query) for server state caching
 * - AuthProvider for current user session and auth actions
 * - Toaster (Sonner) for success and error toast feedback
 */
export function Providers({ children }: { children: React.ReactNode }) {
  // Create QueryClient once per browser session so cached queries persist across navigation
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1,
          },
        },
      })
  )

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <UnitsProvider>
            <OfflineBanner />
            {children}
            <Toaster richColors position="top-right" />
          </UnitsProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
