"use client"

import * as React from "react"
import { useQueryClient } from "@tanstack/react-query"
import { api, getMe, login as apiLogin, logout as apiLogout, register as apiRegister } from "@/lib/api"
import type { LoginInput, RegisterInput, User } from "@/types"

export interface AuthContextValue {
  user: User | null
  isLoading: boolean
  login: (input: LoginInput) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  logout: () => Promise<void>
  refreshUser: () => Promise<User | null>
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined)

/**
 * Provides authentication state (user, login, register, logout, isLoading)
 * across the FitCoach application.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null)
  const [isLoading, setIsLoading] = React.useState<boolean>(true)
  const queryClient = useQueryClient()

  const refreshUser = React.useCallback(async (): Promise<User | null> => {
    try {
      const currentUser = await getMe()
      setUser(currentUser)
      return currentUser
    } catch {
      setUser(null)
      return null
    }
  }, [])

  React.useEffect(() => {
    let active = true

    async function hydrateSession() {
      try {
        const currentUser = await getMe()
        if (active) {
          setUser(currentUser)
        }
      } catch {
        if (active) {
          setUser(null)
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    void hydrateSession()

    // Expose typed API helper in browser development for quick console testing
    if (
      typeof window !== "undefined" &&
      process.env.NODE_ENV !== "production"
    ) {
      ;(window as unknown as { __fitcoachApi?: typeof api }).__fitcoachApi = api
    }

    return () => {
      active = false
    }
  }, [])

  const login = React.useCallback(
    async (input: LoginInput): Promise<User> => {
      const res = await apiLogin(input)
      setUser(res.user)
      await queryClient.invalidateQueries()
      return res.user
    },
    [queryClient]
  )

  const register = React.useCallback(
    async (input: RegisterInput): Promise<User> => {
      const res = await apiRegister(input)
      setUser(res.user)
      await queryClient.invalidateQueries()
      return res.user
    },
    [queryClient]
  )

  const logout = React.useCallback(async (): Promise<void> => {
    await apiLogout()
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, isLoading, login, register, logout, refreshUser]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/**
 * Hook to access FitCoach authentication state and actions.
 */
export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>")
  }
  return ctx
}
