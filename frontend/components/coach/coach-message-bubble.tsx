"use client"

import * as React from "react"
import {
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { formatMealTime } from "@/components/dashboard/meal-card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { api, ApiError } from "@/lib/api"
import type { ChatMessage } from "@/types"

export interface CoachMessageBubbleProps {
  message: ChatMessage
}

/**
 * Renders a single chat bubble:
 * - User messages align right in primary green
 * - Coach messages align left with a Bot avatar, collapsible RAG Sources,
 *   Copy button, and thumbs up/down feedback toggles
 */
export function CoachMessageBubble({ message }: CoachMessageBubbleProps) {
  const isUser = message.role === "user"
  const [sourcesOpen, setSourcesOpen] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const [feedback, setFeedback] = React.useState<"up" | "down" | null>(
    message.feedback ?? null
  )

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(message.content)
      }
      setCopied(true)
      toast.success("Copied coach reply")
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error("Unable to copy message")
    }
  }

  function handleFeedback(vote: "up" | "down") {
    const next = feedback === vote ? null : vote
    setFeedback(next)
    if (next) {
      if (typeof api.coach?.submitCoachFeedback === "function") {
        void api.coach.submitCoachFeedback(message.id, next).catch((err: unknown) => {
          const msg =
            err instanceof ApiError ? err.message : "Could not save feedback."
          toast.error(msg)
        })
      }
      toast.success(
        next === "up"
          ? "Thanks for the positive feedback!"
          : "Feedback noted — we'll keep improving."
      )
    }
  }

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] space-y-1 sm:max-w-[75%]">
          <div className="rounded-2xl rounded-br-sm bg-green-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-xs">
            <p className="whitespace-pre-wrap">{message.content}</p>
          </div>
          <p className="text-right text-[11px] text-muted-foreground">
            {formatMealTime(message.createdAt)}
          </p>
        </div>
      </div>
    )
  }

  const sources = message.sources ?? []

  return (
    <div className="flex items-start gap-2.5">
      <Avatar className="mt-0.5 shrink-0">
        <AvatarFallback className="bg-emerald-500/15 text-green-700 dark:text-green-300">
          <Bot className="size-4" aria-hidden="true" />
        </AvatarFallback>
      </Avatar>

      <div className="max-w-[85%] space-y-1.5 sm:max-w-[78%]">
        <div className="rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3 text-sm leading-relaxed text-foreground shadow-xs">
          <p className="whitespace-pre-wrap">{message.content}</p>

          {sources.length > 0 && (
            <div className="mt-3 border-t border-border pt-2">
              <button
                type="button"
                aria-expanded={sourcesOpen}
                onClick={() => setSourcesOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <BookOpen className="size-3.5" aria-hidden="true" />
                <span>Sources ({sources.length})</span>
                {sourcesOpen ? (
                  <ChevronUp className="size-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                )}
              </button>

              {sourcesOpen && (
                <ul className="mt-2 space-y-1 rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                  {sources.map((src) => (
                    <li key={src} className="flex items-center gap-1.5">
                      <span className="size-1.5 shrink-0 rounded-full bg-green-600 dark:bg-green-400" />
                      <span>{src}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-1">
          <span className="text-[11px] text-muted-foreground">
            {formatMealTime(message.createdAt)}
          </span>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Copy message"
              onClick={() => void handleCopy()}
              className="text-muted-foreground hover:text-foreground"
            >
              {copied ? (
                <Check className="size-3 text-green-600" aria-hidden="true" />
              ) : (
                <Copy className="size-3" aria-hidden="true" />
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Thumbs up"
              aria-pressed={feedback === "up"}
              onClick={() => handleFeedback("up")}
              className={cn(
                "text-muted-foreground hover:text-foreground",
                feedback === "up" &&
                  "bg-emerald-500/15 text-green-600 dark:text-green-400"
              )}
            >
              <ThumbsUp className="size-3" aria-hidden="true" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Thumbs down"
              aria-pressed={feedback === "down"}
              onClick={() => handleFeedback("down")}
              className={cn(
                "text-muted-foreground hover:text-foreground",
                feedback === "down" &&
                  "bg-red-500/15 text-red-600 dark:text-red-400"
              )}
            >
              <ThumbsDown className="size-3" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
