import { z } from "zod"

export const userRoleSchema = z.enum(["user", "admin"])
export type UserRole = z.infer<typeof userRoleSchema>

export const userSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  email: z.string().email(),
  role: userRoleSchema,
  hasProfile: z.boolean(),
  createdAt: z.string(),
})
export type User = z.infer<typeof userSchema>

export const genderSchema = z.enum(["male", "female", "other"])
export type Gender = z.infer<typeof genderSchema>

export const activityLevelSchema = z.enum([
  "sedentary",
  "light",
  "moderate",
  "active",
  "very_active",
])
export type ActivityLevel = z.infer<typeof activityLevelSchema>

export const fitnessGoalSchema = z.enum(["lose", "maintain", "gain"])
export type FitnessGoal = z.infer<typeof fitnessGoalSchema>

export const dietTypeSchema = z.enum([
  "vegetarian",
  "non_veg",
  "vegan",
  "eggetarian",
  "balanced",
  "keto",
  "high_protein",
])
export type DietType = z.infer<typeof dietTypeSchema>

export const unitSystemSchema = z.enum(["metric", "imperial"])
export type UnitSystem = z.infer<typeof unitSystemSchema>

export const profileInputSchema = z.object({
  age: z
    .number({ error: "Enter a valid age" })
    .int("Age must be a whole number")
    .min(13, "Age must be at least 13")
    .max(100, "Age must be 100 or less"),
  gender: genderSchema,
  heightCm: z
    .number({ error: "Enter a valid height in cm" })
    .min(100, "Height must be at least 100 cm")
    .max(250, "Height must be 250 cm or less"),
  weightKg: z
    .number({ error: "Enter a valid weight in kg" })
    .min(30, "Weight must be at least 30 kg")
    .max(300, "Weight must be 300 kg or less"),
  goalWeightKg: z.number().min(30).max(300).nullish(),
  activityLevel: activityLevelSchema,
  goal: fitnessGoalSchema,
  dietType: dietTypeSchema,
  allergies: z.array(z.string()),
  units: unitSystemSchema.nullish(),
  timezone: z.string().min(1).max(64).nullish(),
})
export type ProfileInput = z.infer<typeof profileInputSchema>

export const profileSchema = profileInputSchema.extend({
  userId: z.string().optional(),
  targetKcal: z.number().nonnegative(),
  targetProtein: z.number().nonnegative(),
  targetCarbs: z.number().nonnegative(),
  targetFat: z.number().nonnegative(),
  bmr: z.number().optional(),
  tdee: z.number().optional(),
  calorieFloorApplied: z.boolean().optional(),
  updatedAt: z.string().optional(),
})
export type Profile = z.infer<typeof profileSchema>

export const passwordRuleSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/\d/, "Password must contain at least one number")

export const loginInputSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: passwordRuleSchema,
})
export type LoginInput = z.infer<typeof loginInputSchema>

export const registerInputSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  password: passwordRuleSchema,
})
export type RegisterInput = z.infer<typeof registerInputSchema>

export const registerFormSchema = registerInputSchema
  .extend({
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
export type RegisterFormValues = z.infer<typeof registerFormSchema>

export const authResponseSchema = z.object({
  user: userSchema,
  token: z.string(),
})
export type AuthResponse = z.infer<typeof authResponseSchema>
