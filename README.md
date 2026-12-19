# Crystal People (Lite)

Internal monthly performance check-in tool built for **Crystal Group** (Next.js App Router, Supabase PostgreSQL, and Google Gemini API).

## Features

- **Role-based sign-in (`/login`)**: Username and password login verified against `bcryptjs` password hashes in Supabase, using an HMAC-SHA256 signed `httpOnly` cookie session (`crystal_session`).
- **Manager dashboard (`/manager`)**:
  - Loads only the employees assigned to the logged-in manager (`users.manager_id`).
  - Score each employee `1–5` across **Output Quality**, **Attendance**, and **Teamwork** for a chosen month (`YYYY-MM`).
  - **Draft comment with AI**: Sends rough bullet notes, the three 1–5 scores, and up to 3 recent prior reviews from Supabase to Gemini (`gemini-3.5-flash-lite` with automatic Flash fallback) on the server to generate an editable, score-aligned 3–5 sentence feedback draft.
  - Enforces **one review per employee per month** at both the API (`409` on duplicate) and database level (`unique (employee_id, review_month)`).
- **Employee dashboard (`/employee`)**:
  - Clean, newest-first timeline showing each monthly check-in's scores, average score, reviewer name, timestamp, and written feedback.

## Tech Stack

- **Frontend & Server**: Next.js 16 (App Router), React 19, TypeScript
- **Database**: Supabase PostgreSQL (`public.users`, `public.reviews` with RLS enabled and foreign-key/timeline indexes)
- **Auth**: Custom HMAC-SHA256 signed `httpOnly` session cookie + `bcryptjs`
- **AI**: Google Gemini REST API (`gemini-3.5-flash-lite` + Flash fallback, server-only via `GEMINI_API_KEY`)

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Create `.env.local`** from [`.env.example`](.env.example):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
   SUPABASE_SECRET_KEY=sb_secret_xxxxxxxx
   GEMINI_API_KEY=your-gemini-api-key
   SESSION_SECRET=replace-with-a-long-random-string
   ```

3. **Set up Supabase**:
   - Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.
   - Replace the three password placeholders in [`supabase/seed.sql`](supabase/seed.sql) inside the Supabase SQL Editor (do not commit real passwords) and run it once to create manager `m` and employees `e01`–`e20`.

4. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## Project Structure

- [`app/login/page.tsx`](app/login/page.tsx) & [`app/api/login/route.ts`](app/api/login/route.ts) — Sign-in UI and session cookie issuance
- [`app/manager/page.tsx`](app/manager/page.tsx) & [`components/ReviewForm.tsx`](components/ReviewForm.tsx) — Manager dashboard and monthly review form
- [`app/employee/page.tsx`](app/employee/page.tsx) — Employee review history timeline
- [`app/api/reviews/route.ts`](app/api/reviews/route.ts) — Server validation and Supabase persistence for monthly reviews
- [`app/api/ai/draft-feedback/route.ts`](app/api/ai/draft-feedback/route.ts) — Server-only Gemini feedback drafting endpoint
- [`lib/session.ts`](lib/session.ts) — Cookie signing and verification
- [`lib/supabase.ts`](lib/supabase.ts) & [`lib/reviews-server.ts`](lib/reviews-server.ts) — Server-only Supabase client and queries
- [`supabase/schema.sql`](supabase/schema.sql) & [`supabase/seed.sql`](supabase/seed.sql) — Database schema, RLS, indexes, and seed script
