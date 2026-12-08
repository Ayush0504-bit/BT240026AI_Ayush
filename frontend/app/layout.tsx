import type { Metadata } from "next"
import { Inter } from "next/font/google"
import { Providers } from "@/components/providers"
import "./globals.css"

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: "FitCoach — AI Fitness & Diet Coach",
    template: "%s | FitCoach",
  },
  description:
    "Photograph meals for instant AI calorie and macro estimates, and follow personalized weekly meal and workout plans.",
  keywords: [
    "AI fitness coach",
    "meal photo calorie tracker",
    "macro tracker",
    "weekly meal plan",
    "workout planner",
  ],
  openGraph: {
    title: "FitCoach — AI Fitness & Diet Coach",
    description:
      "Snap meal photos for calorie/macro estimates and generate weekly meal and workout plans.",
    type: "website",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} h-full`}>
      <body className="min-h-full bg-background font-sans text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
