# AI Fluent Student Portal

Next.js 14 (App Router) + Supabase. Branded for AI Savvy Founders. See [SPEC.md](./SPEC.md) for the full specification.

## What is in the box
- Username + password login (admin creates every account).
- Student app shell with a left sidebar (progress, Home, Calendar, Resource library, all 14 days, your dashboards: video editing, email strategist, cohort tracker, SOPs).
- Home: large progress number + 14-segment bar, "Up next", "Coming up", dashboard tiles, track picker, lessons by section.
- Calendar: month view of Day 1-14 on the course dates plus admin-added live calls. Resource library: every file grouped by day with search and type filters.
- Lesson page: embedded video (YouTube, Google Drive, GHL, Vimeo, mp4), mark watched, daily task, downloadable resources, "Ask the team" (one-way to a private Slack channel via Incoming Webhook), confetti on completion.
- AI assistant pop-up (greeting bubble, avatar, suggestion chips): Gemini embeddings in pgvector, Groq writes the answers.
- Admin: create students (single or CSV-style bulk), reset passwords, disable accounts, progress and last login, edit videos / tasks / resources per day, edit dashboard tiles, set the course start date and calendar events, re-index chatbot knowledge.

## Setup (about 20 minutes)

1. **Supabase project.** Create one at supabase.com, open the SQL editor, paste the whole of `supabase/setup.sql` and run it once. It creates everything: tables, security rules, the private storage bucket, vector search, the 14 starter lessons, the dashboard tiles, the calendar tables and the drip unlock (Day 1 opens 4 December 2026). It is safe to run again.
2. **Environment.** `cp .env.example .env.local` and fill it in:
   - Supabase URL, anon key, service role key (Project Settings > API).
   - `SLACK_WEBHOOK_URL`: in the Funnel Saviour Slack create an app > Incoming Webhooks > add it to the **private** support channel.
   - `GEMINI_API_KEY` (Google AI Studio) and `GROQ_API_KEY` (console.groq.com).
3. **Install and run.**
   ```bash
   npm install
   npm run dev
   ```
4. **Create the first admin.**
   ```bash
   npm run create-admin -- umaima 'a-strong-password' "Umaima"
   ```
   Sign in at `/login`, then open **Admin**.
5. **Add content.** Admin > Lessons and files: paste each day's video link, edit the task, attach resources. Admin > Home tiles: set the three URLs.
6. **Train the chatbot.** Admin > Chatbot knowledge > Re-index. Repeat after content changes.
7. **Add students.** Admin > Students. Passwords show once; download the CSV.

## Drip unlock
Day N opens on `start date + N - 1` (Day 1 on 4 Dec 2026, Day 2 on 5 Dec, and so on), at midnight in the timezone set in Admin > Calendar (default `Asia/Dubai`). Locked days show a lock, their opening date, and no video, task or files. Earlier days stay open. Admins always see everything. Clear the start date to unlock all 14 days at once.

## Deploy
Push to GitHub and import into Vercel. Add the same environment variables in Vercel. Nothing else is required.

## Notes
- Students sign in with a username. Internally each account has an email `username@STUDENT_EMAIL_DOMAIN`; it never receives mail. Password resets are done by an admin.
- Uploaded files are stored in a private Supabase Storage bucket and downloaded through short-lived signed URLs after an access check.
- Slack is one-way by design. Questions are always saved in the `questions` table even if Slack is down.
- Switching the chat model: change `GROQ_MODEL` (default `openai/gpt-oss-120b`). Switching the embedding model requires the same 768 dimensions, or change `vector(768)` in the migration and `EMBED_DIM` in `src/lib/ai.ts`, then re-index.
