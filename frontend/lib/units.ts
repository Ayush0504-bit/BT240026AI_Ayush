export type UnitSystem = "metric" | "imperial"

const KG_PER_LB = 0.45359237
const CM_PER_INCH = 2.54

export function kgToLb(kg: number): number {
  return Math.round((kg / KG_PER_LB) * 10) / 10
}

export function lbToKg(lb: number): number {
  return Math.round(lb * KG_PER_LB * 10) / 10
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / CM_PER_INCH)
  const feet = Math.floor(totalInches / 12)
  const inches = totalInches % 12
  return { feet, inches }
}

export function feetInchesToCm(feet: number, inches: number): number {
  const totalInches = Math.max(0, feet) * 12 + Math.max(0, inches)
  return Math.round(totalInches * CM_PER_INCH * 10) / 10
}

export function formatWeightDisplay(kg: number, units: UnitSystem): string {
  return units === "imperial" ? `${kgToLb(kg)} lb` : `${kg} kg`
}

export function formatHeightDisplay(cm: number, units: UnitSystem): string {
  if (units === "imperial") {
    const { feet, inches } = cmToFeetInches(cm)
    return `${feet} ft ${inches} in`
  }
  return `${cm} cm`
}
