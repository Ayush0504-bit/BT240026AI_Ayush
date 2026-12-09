"use client"

import * as React from "react"
import type { UnitSystem } from "@/lib/units"

const UNITS_KEY = "fitcoach_units_v1"
const UNITS_EVENT = "fitcoach-units-change"

interface UnitsContextValue {
  units: UnitSystem
  setUnits: (next: UnitSystem) => void
  toggleUnits: () => void
}

const UnitsContext = React.createContext<UnitsContextValue>({
  units: "metric",
  setUnits: () => {},
  toggleUnits: () => {},
})

function subscribeToUnits(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  window.addEventListener("storage", callback)
  window.addEventListener(UNITS_EVENT, callback)
  return () => {
    window.removeEventListener("storage", callback)
    window.removeEventListener(UNITS_EVENT, callback)
  }
}

function getClientUnitsSnapshot(): UnitSystem {
  if (typeof window === "undefined") return "metric"
  return window.localStorage.getItem(UNITS_KEY) === "imperial"
    ? "imperial"
    : "metric"
}

function getServerUnitsSnapshot(): UnitSystem {
  return "metric"
}

export function UnitsProvider({ children }: { children: React.ReactNode }) {
  const units = React.useSyncExternalStore(
    subscribeToUnits,
    getClientUnitsSnapshot,
    getServerUnitsSnapshot
  )

  const setUnits = React.useCallback((next: UnitSystem) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(UNITS_KEY, next)
      window.dispatchEvent(new Event(UNITS_EVENT))
    }
  }, [])

  const toggleUnits = React.useCallback(() => {
    setUnits(units === "metric" ? "imperial" : "metric")
  }, [units, setUnits])

  const value = React.useMemo(
    () => ({ units, setUnits, toggleUnits }),
    [units, setUnits, toggleUnits]
  )

  return <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>
}

export function useUnits(): UnitsContextValue {
  return React.useContext(UnitsContext)
}
