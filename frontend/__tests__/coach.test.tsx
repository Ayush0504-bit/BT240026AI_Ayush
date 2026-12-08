import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { CoachView } from "@/components/coach/coach-view"
import type { ChatMessage } from "@/types"

const getChatHistoryMock = vi.fn()
const sendChatMessageMock = vi.fn()
const clearChatMock = vi.fn()

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api")
  return {
    ...actual,
    api: {
      ...actual.api,
      coach: {
        getChatHistory: () => getChatHistoryMock(),
        sendChatMessage: (message: string) => sendChatMessageMock(message),
        clearChat: () => clearChatMock(),
      },
    },
  }
})

function renderCoachView() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <CoachView />
    </QueryClientProvider>
  )
}

describe("Part 9 AI Coach (/coach)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getChatHistoryMock.mockResolvedValue([])
    clearChatMock.mockResolvedValue(undefined)
    sendChatMessageMock.mockImplementation((message: string) => {
      const userMsg: ChatMessage = {
        id: "u_1",
        role: "user",
        content: message,
        createdAt: new Date().toISOString(),
      }
      const coachMsg: ChatMessage = {
        id: "a_1",
        role: "assistant",
        content: "Try 150g paneer bhurji with 2 rotis for ~520 kcal.",
        createdAt: new Date().toISOString(),
        sources: ["FitCoach Nutrition Engine"],
      }
      return Promise.resolve({
        userMessage: userMsg,
        assistantMessage: coachMsg,
        messages: [userMsg, coachMsg],
      })
    })
  })

  it("sends a typed message and displays user + coach bubbles with Sources", async () => {
    const user = userEvent.setup()
    renderCoachView()

    const textarea = await screen.findByLabelText(/message ai coach/i)
    await user.type(textarea, "How much protein do I need today?")
    await user.click(screen.getByRole("button", { name: /send message/i }))

    await waitFor(() => {
      expect(sendChatMessageMock).toHaveBeenCalledWith(
        "How much protein do I need today?"
      )
    })

    expect(
      await screen.findByText(/try 150g paneer bhurji/i)
    ).toBeInTheDocument()
    expect(screen.getByText(/sources \(1\)/i)).toBeInTheDocument()
  })

  it("sends the prompt when clicking a suggested prompt chip", async () => {
    const user = userEvent.setup()
    renderCoachView()

    const chip = await screen.findByRole("button", {
      name: /give me a high-protein vegetarian snack/i,
    })
    await user.click(chip)

    await waitFor(() => {
      expect(sendChatMessageMock).toHaveBeenCalledWith(
        "Give me a high-protein vegetarian snack"
      )
    })
    expect(
      await screen.findByText(/try 150g paneer bhurji/i)
    ).toBeInTheDocument()
  })

  it("requires confirmation before clearing chat history", async () => {
    const user = userEvent.setup()
    getChatHistoryMock.mockResolvedValueOnce([
      {
        id: "m1",
        role: "user",
        content: "Hi coach",
        createdAt: new Date().toISOString(),
      },
      {
        id: "m2",
        role: "assistant",
        content: "Hello! How can I help today?",
        createdAt: new Date().toISOString(),
      },
    ])

    renderCoachView()

    expect(
      await screen.findByText("Hello! How can I help today?")
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /clear chat/i }))
    expect(
      await screen.findByText(/clear chat history\?/i)
    ).toBeInTheDocument()
    expect(clearChatMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: /confirm clear/i }))

    await waitFor(() => {
      expect(clearChatMock).toHaveBeenCalledTimes(1)
    })
    expect(
      await screen.findByText(/ask fitcoach anything/i)
    ).toBeInTheDocument()
  })
})
