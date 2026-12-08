"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  Bot,
  Info,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { CoachMessageBubble } from "@/components/coach/coach-message-bubble"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { api, ApiError } from "@/lib/api"
import type { ChatMessage } from "@/types"

const MAX_MESSAGE_CHARS = 500

const SUGGESTED_PROMPTS = [
  "What can I eat tonight with 600 calories left?",
  "Give me a high-protein vegetarian snack",
  "Am I eating enough protein?",
  "Swap a heavy dinner for something lighter",
]

/**
 * Interactive AI Coach chat screen (/coach) with persistent history,
 * context-aware mock RAG replies + Sources, prompt chips, character counter,
 * typing indicator, failed message Retry, and Clear chat confirmation.
 */
export function CoachView() {
  const queryClient = useQueryClient()
  const [draft, setDraft] = React.useState("")
  const [pendingPrompt, setPendingPrompt] = React.useState<string | null>(null)
  const [failedPrompt, setFailedPrompt] = React.useState<string | null>(null)
  const [failedError, setFailedError] = React.useState<string | null>(null)
  const [clearConfirmOpen, setClearConfirmOpen] = React.useState(false)

  const bottomRef = React.useRef<HTMLDivElement>(null)

  const historyQuery = useQuery({
    queryKey: ["coach", "history"],
    queryFn: () => api.coach.getChatHistory(),
  })

  const sendMutation = useMutation({
    mutationFn: (message: string) => api.coach.sendChatMessage(message),
    onMutate: (message) => {
      setPendingPrompt(message)
      setFailedPrompt(null)
      setFailedError(null)
    },
    onSuccess: (res) => {
      queryClient.setQueryData<ChatMessage[]>(["coach", "history"], res.messages)
      setPendingPrompt(null)
    },
    onError: (err, message) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Could not reach FitCoach right now."
      setPendingPrompt(null)
      setFailedPrompt(message)
      setFailedError(msg)
      toast.error(msg)
    },
  })

  const clearMutation = useMutation({
    mutationFn: () => api.coach.clearChat(),
    onSuccess: () => {
      queryClient.setQueryData<ChatMessage[]>(["coach", "history"], [])
      setFailedPrompt(null)
      setFailedError(null)
      setClearConfirmOpen(false)
      toast.success("Chat history cleared")
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Could not clear chat history."
      toast.error(msg)
    },
  })

  const messages = React.useMemo(
    () => historyQuery.data ?? [],
    [historyQuery.data]
  )

  // Auto-scroll to latest message or typing indicator
  React.useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: "smooth" })
  }, [messages.length, pendingPrompt, failedPrompt])

  function submitMessage(text: string) {
    const trimmed = text.trim()
    if (!trimmed || sendMutation.isPending) return
    if (trimmed.length > MAX_MESSAGE_CHARS) {
      toast.error(`Message must be ${MAX_MESSAGE_CHARS} characters or fewer.`)
      return
    }
    setDraft("")
    sendMutation.mutate(trimmed)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      submitMessage(draft)
    }
  }

  if (historyQuery.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading AI coach">
        <Skeleton className="h-10 w-48 rounded-lg" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    )
  }

  if (historyQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg rounded-2xl border-destructive/30 shadow-sm">
        <CardHeader className="items-center pt-8 text-center">
          <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
            <AlertCircle className="size-6" aria-hidden="true" />
          </div>
          <CardTitle>Unable to load AI Coach</CardTitle>
          <CardDescription>
            {historyQuery.error instanceof Error
              ? historyQuery.error.message
              : "Something went wrong loading your chat history."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center pb-8">
          <Button
            type="button"
            onClick={() => void historyQuery.refetch()}
            className="rounded-xl bg-green-600 text-white hover:bg-green-700"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const remainingChars = MAX_MESSAGE_CHARS - draft.length
  const showChipsAfterAnswer =
    messages.length > 0 &&
    messages[messages.length - 1]?.role === "assistant" &&
    !sendMutation.isPending

  return (
    <section
      aria-labelledby="coach-heading"
      className="mx-auto flex h-[calc(100vh-11rem)] max-w-4xl flex-col gap-4 md:h-[calc(100vh-8.5rem)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="coach-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            AI Coach
          </h1>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Info className="size-3.5 shrink-0" aria-hidden="true" />
            <span>General guidance, not medical advice.</span>
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={messages.length === 0 || clearMutation.isPending}
          onClick={() => setClearConfirmOpen(true)}
          className="rounded-xl"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          <span>Clear chat</span>
        </Button>
      </div>

      {/* Chat message area */}
      <Card className="flex min-h-0 flex-1 flex-col rounded-2xl shadow-sm">
        <CardContent className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {messages.length === 0 && !pendingPrompt ? (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-green-600 dark:text-green-400">
                <Sparkles className="size-7" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold text-foreground">
                Ask FitCoach anything
              </h2>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Get personalized Indian &amp; global meal ideas, macro checks,
                or workout swaps based on your remaining calories today.
              </p>

              <div className="mt-6 flex max-w-xl flex-wrap justify-center gap-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => submitMessage(prompt)}
                    className="rounded-full border border-border bg-muted/50 px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:border-green-600/40 hover:bg-emerald-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <CoachMessageBubble key={msg.id} message={msg} />
              ))}

              {/* Optimistic pending user message + typing indicator */}
              {pendingPrompt && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-green-600 px-4 py-2.5 text-sm text-white opacity-90 sm:max-w-[75%]">
                      <p className="whitespace-pre-wrap">{pendingPrompt}</p>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-2.5"
                    aria-label="FitCoach is typing"
                  >
                    <Avatar className="shrink-0">
                      <AvatarFallback className="bg-emerald-500/15 text-green-700 dark:text-green-300">
                        <Bot className="size-4" aria-hidden="true" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
                      <span className="size-1.5 animate-bounce rounded-full bg-green-600 [animation-delay:-0.3s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-green-600 [animation-delay:-0.15s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-green-600" />
                      <span className="ml-1">FitCoach is thinking...</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Failed message error banner with Retry */}
              {failedPrompt && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-800 dark:text-red-200"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                    <span>
                      {failedError ?? "Failed to send message."} (
                      <span className="italic">&ldquo;{failedPrompt}&rdquo;</span>)
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => submitMessage(failedPrompt)}
                    className="rounded-xl border-red-500/40"
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </Button>
                </div>
              )}

              {/* Prompt chips after coach answer */}
              {showChipsAfterAnswer && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => submitMessage(prompt)}
                      className="rounded-full border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-green-600/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <div ref={bottomRef} />
        </CardContent>

        {/* Composer footer */}
        <div className="border-t border-border p-3 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submitMessage(draft)
            }}
            className="space-y-2"
          >
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={draft}
                maxLength={MAX_MESSAGE_CHARS}
                disabled={sendMutation.isPending}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about calories, Indian meal swaps, protein, or workouts... (Enter to send)"
                aria-label="Message AI Coach"
                className="min-h-[44px] flex-1 resize-none rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
              />
              <Button
                type="submit"
                disabled={sendMutation.isPending || !draft.trim()}
                aria-label="Send message"
                className="h-11 rounded-xl bg-green-600 px-4 text-white hover:bg-green-700"
              >
                {sendMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">Send</span>
              </Button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Press Enter to send • Shift+Enter for new line</span>
              <span
                className={cn(
                  remainingChars <= 50 && "font-semibold text-amber-600 dark:text-amber-400"
                )}
              >
                {draft.length} / {MAX_MESSAGE_CHARS}
              </span>
            </div>
          </form>
        </div>
      </Card>

      {/* Clear chat confirmation modal */}
      <Dialog open={clearConfirmOpen} onOpenChange={setClearConfirmOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Clear chat history?</DialogTitle>
            <DialogDescription>
              This will remove your current FitCoach conversation from this
              session.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={clearMutation.isPending}
              onClick={() => setClearConfirmOpen(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={clearMutation.isPending}
              onClick={() => clearMutation.mutate()}
              className="rounded-xl"
            >
              {clearMutation.isPending ? "Clearing..." : "Confirm clear"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
