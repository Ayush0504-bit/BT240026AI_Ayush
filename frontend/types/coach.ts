import { z } from "zod"

export const chatRoleSchema = z.enum(["user", "assistant"])
export type ChatRole = z.infer<typeof chatRoleSchema>

export const chatFeedbackSchema = z.enum(["up", "down"])
export type ChatFeedback = z.infer<typeof chatFeedbackSchema>

export const chatMessageSchema = z.object({
  id: z.string(),
  role: chatRoleSchema,
  content: z.string().min(1),
  createdAt: z.string(),
  sources: z.array(z.string()).optional(),
  feedback: chatFeedbackSchema.nullish(),
})
export type ChatMessage = z.infer<typeof chatMessageSchema>

export const sendChatInputSchema = z.object({
  message: z.string().min(1, "Please type a message before sending").max(500),
})
export type SendChatInput = z.infer<typeof sendChatInputSchema>

export const sendChatResponseSchema = z.object({
  userMessage: chatMessageSchema,
  assistantMessage: chatMessageSchema,
  messages: z.array(chatMessageSchema),
})
export type SendChatResponse = z.infer<typeof sendChatResponseSchema>

export const signupDayPointSchema = z.object({
  date: z.string(),
  count: z.number().int().nonnegative(),
})
export type SignupDayPoint = z.infer<typeof signupDayPointSchema>

export const adminStatsSchema = z.object({
  totalUsers: z.number().int().nonnegative(),
  totalMealsLogged: z.number().int().nonnegative(),
  activePlansCount: z.number().int().nonnegative(),
  totalFoods: z.number().int().nonnegative(),
  avgDailyCalories: z.number().nonnegative(),
  mealsLogged: z.number().int().nonnegative().optional(),
  avgKcalPerMeal: z.number().nonnegative().optional(),
  plansGenerated: z.number().int().nonnegative().optional(),
  signupsPerDay: z.array(signupDayPointSchema).optional(),
})
export type AdminStats = z.infer<typeof adminStatsSchema>
