# FitCoach — Project Rules & Context

## 1. Project Overview
You are building the frontend of **FitCoach**, an AI Fitness & Diet Coach web application.
- Users photograph meals, and the AI estimates calories and macronutrients.
- The app generates personalized weekly meal plans and workout plans.

---

## 2. Locked Tech Stack (Do Not Change)
- **Framework:** Next.js 14+ (App Router) + TypeScript (`strict: true`)
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui (no other UI libraries)
- **Icons:** `lucide-react`
- **Charts:** Recharts
- **Server State / Data Fetching:** TanStack Query
- **Forms & Validation:** `react-hook-form` + `zod`
- **Testing:** Vitest + React Testing Library

> **Constraint:** Do not introduce any other UI component libraries or substitute any library in this stack.

---

## 3. Design System & UX Standards
- **Layout & Theme:** Mobile-first, fully responsive, supporting both light and dark mode.
- **Color Palette:**
  - Primary: Emerald / Green (`green-600` / `emerald-600`)
  - Neutrals: Slate greys (`slate-*`)
  - Warnings / Caution: Amber (`amber-*`)
  - Errors / Destructive: Red (`red-*`)
- **Visual Style:** `rounded-2xl` cards, soft shadows, generous spacing, **Inter** font.
- **Required Screen States:** Every screen must include:
  1. Loading skeletons
  2. Friendly error state with a working **Retry** action
  3. Clear, helpful empty state
- **Interactivity & Completeness:**
  - Every button, form, link, and toggle must actually work.
  - No dead buttons, no `lorem ipsum`, and no `TODO` placeholders.
- **Feedback:** Use toast notifications for success and error feedback.
- **Accessibility:** Proper `<label>` associations, visible focus rings, appropriate `aria-*` attributes, and full keyboard usability.

---

## 4. Architecture & Folder Rules
- **`/app`** — Next.js App Router pages, layouts, and route-level files.
- **`/components`** — Small, focused, reusable UI components.
- **`/lib`** — Business logic, utilities, schemas, and API client.
- **`/types`** — Shared TypeScript interfaces and types.
- **API Boundary:** All data fetching and mutations must go through the API client in `/lib/api`. Never call `fetch` inline inside components or pages.

---

## 5. Code Quality & Viva Readiness
- Write clean, well-commented, beginner-readable code.
- This is a student project that the student must understand and explain clearly in a viva — prefer straightforward, readable patterns over overly clever abstractions.
- Keep components small and single-purpose, with strict TypeScript types (avoid `any`).

---

## 6. Execution & Delivery Rules
- **Scope Discipline:** Only build what the current **PART** explicitly asks for. Do not implement features belonging to later parts.
- **End-of-Part Checklist:**
  1. Run the app and run the linter (`lint`), fixing any errors or warnings.
  2. Provide a short summary of the files created or modified.
  3. Explain how to test the completed part manually.
