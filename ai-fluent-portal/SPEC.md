# AI Fluent Portal: Specification

Owner: AI Savvy Founders. Product: AI Fluent (14-day recorded course, $97). Version 1.0.

## 1. Goals
1. One place for every student to watch lessons, get files, do daily tasks and ask for help.
2. Admins control everything without touching code: accounts, videos, tasks, resources, tiles.
3. Premium, game-like feel (progress ring, confetti) in the AI Fluent visual style.

Non-goals for v1: payments, public sign-up, in-portal replies from staff, certificate PDF generation, community feed.

## 2. Users and roles
| Role | Can do |
|---|---|
| Student | Sign in, view published lessons, mark video watched / task done, download resources, ask the team, use the helper bot, choose a track |
| Admin (2 staff) | Everything a student can, plus the admin area |

## 3. Student experience
### 3.1 Login
- Username + password only. No sign-up, no email field. Admin creates and hands out credentials.
- Wrong credentials: one generic message. Successful login records `last_login_at`.

### 3.1b App shell
Left sidebar on every student page: brand, overall progress meter, Home / Calendar / Resource library, the 14 days (done / in progress / not started dots, next day emphasised), your dashboards (links from `home_links`: video editing `edit.aisavvyfounders.com`, email strategist `email-strategist.aisavvyfounders.com`, cohort tracker, 70+ SOPs), account and sign out. Collapses into a drawer on mobile.

### 3.1c Drip unlock
- Course starts **4 December 2026**: Day 1 opens that day, Day 2 on the 5th, and so on. Opened days stay open.
- Unlock time is midnight in the portal timezone (setting `timezone`, default `Asia/Dubai`). Both come from the `settings` table and are editable in Admin > Calendar.
- Locked day: sidebar shows a lock and opening date, home card and progress segment are dimmed, the lesson URL shows a lock screen with the opening date. Video link, task text and files are never sent.
- Enforced in three layers: the page, server actions / API routes (progress, ask the team, resource download, chatbot retrieval skips locked days), and the database (`lesson_unlocked()` in the resources RLS policy; video and task columns of `lessons` are not readable by students directly).
- Admins bypass the lock. Clearing the start date turns the drip off.

### 3.2 Dashboard (`/`)
Layout: large progress card (very large percentage, 14-segment bar where each day is a clickable segment), Up next card, Coming up (next lessons + events) with resource library shortcut, numbered dashboard tiles, track picker, lessons by section as rows.

(Original description follows.)
- Hero: greeting, "Continue with Day N" button, progress ring (lessons complete / total).
- Three tiles from the admin-managed `home_links`: video editing dashboard, email strategist, all 70+ SOPs. Open in a new tab. Empty URL shows "Coming soon".
- Track picker: Students, Professionals, Business owners, Creators (chosen on Day 1, stored on the profile).
- 14 lesson cards in four sections: Foundations (1-2), Claude In Real Work (3-7), Claude Code And AI Agents (8-11), Build Your Own AI Toolkit (12-14). Each card shows Day, title, summary and Video / Task status pills. A lesson is **complete** when video watched AND task done.
- All lessons are open from the start (recorded, own pace).

### 3.2b Calendar (`/calendar`)
Month view. Day N sits on `start date + N - 1` (start date from Admin > Calendar, else the student's account creation date). Lesson chips are coloured by status; admin events (live calls, Q&A) appear in dark chips. Month navigation and Today.

### 3.2c Resource library (`/resources`)
All resources of published lessons grouped by day, with search, day filter and type filters (files and zips, Skills, prompts and text, links). Same download / preview / copy actions as the lesson page.

### 3.3 Lesson page (`/lesson/[day]`)
1. Video: embedded from admin-supplied link. Supported: YouTube (watch, share, shorts), Google Drive share links, Vimeo, GHL / other player URLs (iframe), direct `.mp4/.webm`, or a pasted `<iframe>` snippet. Missing link shows "Video coming soon".
2. "Mark video as watched" toggle.
3. Today's task: title, instructions, "Mark task as done" toggle. Set per day by admin.
4. Resources (below / beside video): link, file, zip, Skill, prompt, text, Markdown, HTML. Every resource is downloadable. Text-based kinds also have Preview and Copy. Link resources open in a new tab.
5. Ask the team: textarea; see 3.5.
6. Previous / next day navigation.

### 3.4 Confetti
`canvas-confetti` (a short burst of coloured paper). Small burst when a video or task is marked done; a long double-cannon burst when that completes the lesson. Brand colours.

### 3.5 Ask the team (Slack, one-way)
- Student types a question on a lesson page. Server saves it in `questions` and posts to a **private** Slack channel through an Incoming Webhook (`SLACK_WEBHOOK_URL`).
- Students are never added to Slack. Only the 2 staff see the channel.
- Message label: header `username · Day N`, body shows lesson title, quoted question, student name and reply-to email (`profiles.contact_email`) if on file.
- Staff reply outside the portal (email / DM). No sync back in v1.
- Guards: auth required, 3 questions/minute/student, 3000 chars max. If Slack is down the question is still saved with `slack_status` set to the failure.

### 3.6 Support chatbot
- Pop-up AI assistant on every student page: a pill launcher with a bot avatar ("Ask AI assistant, online"), a greeting bubble that appears a few seconds after load ("Hi Alex! I'm your AI assistant. How can I help you?"), and a chat panel with suggestion chips and typing indicator. Answers where things live and how the portal works. It must not do lesson exercises.
- Pipeline: question -> Gemini embedding (768 dims, `RETRIEVAL_QUERY`) -> `match_kb_chunks` (pgvector cosine, top 5) -> Groq chat completion with the platform guide + retrieved chunks in the system prompt.
- Knowledge sources: `src/lib/platform-guide.ts`, published lessons and tasks, text-type resources, link titles. Admin re-indexes on demand.
- Graceful degradation: if vector search fails the bot still answers from the platform guide; if Groq fails it points to Ask the team.

## 4. Admin experience (`/admin`)
| Page | Function |
|---|---|
| Progress | Stats (students, signed in this week, average completion, finished). Per student: track, lessons complete, videos watched, tasks done, last login. Latest questions with Slack delivery status |
| Students | Create one student, or bulk paste `name, username, email` lines (max 200). Passwords auto-generated (e.g. `Maple-Falcon-4821`), shown once, CSV download. Reset password, disable/enable account |
| Lessons and files | List of 14 days with video / task / file status. Edit: title, description, video link, task title and instructions, visibility. Add resources (upload up to 25 MB, paste text, or add link), delete resources |
| Home tiles | Edit the 3 tiles (title, description, URL) |
| Chatbot knowledge | Chunk count and Re-index button |

## 5. Architecture
- **Frontend/Backend:** Next.js 14 App Router, React 18, TypeScript. Server components for data, server actions for mutations, route handlers for `/api/ask`, `/api/chat`, `/api/resources/[id]/download`, `/api/admin/kb/reindex`.
- **Auth:** Supabase Auth (email+password). The username is mapped to a synthetic email `username@STUDENT_EMAIL_DOMAIN`. Accounts are created with the service-role key (`email_confirm: true`). Session cookies via `@supabase/ssr`; middleware refreshes sessions and redirects unauthenticated users (API routes get 401 JSON).
- **Database:** Supabase Postgres with RLS. Service-role client only in server code.
- **Storage:** private bucket `resources`; no storage policies. Downloads go through the API route which checks RLS access, then issues a 60-second signed URL.
- **Vector:** `pgvector`, `kb_chunks.embedding vector(768)` with HNSW cosine index; `match_kb_chunks()` SQL function.
- **LLMs:** Gemini `gemini-embedding-001` (batch embed, `outputDimensionality: 768`). Groq `openai/gpt-oss-120b` (low reasoning effort) through the OpenAI-compatible endpoint. Both configurable via env.
- **Webhooks:** outbound Slack Incoming Webhook. (Inbound webhooks, e.g. GHL purchase -> create student, are a planned extension: add `/api/webhooks/ghl` calling the same create-student logic in `src/app/admin/actions.ts`.)
- **Hosting:** Vercel + Supabase.

## 6. Data model
| Table | Key columns |
|---|---|
| `profiles` | id (= auth user), username (unique), full_name, contact_email, role (`student`/`admin`), track, is_active, last_login_at, created_at |
| `lessons` | id, day (unique), title, summary, video_url, task_title, task_body, published |
| `resources` | id, lesson_id, title, description, kind, url, storage_path, file_name, content, sort |
| `progress` | (user_id, lesson_id) PK, video_done, task_done, updated_at |
| `questions` | id, user_id, lesson_id, message, slack_status, created_at |
| `home_links` | id, title, description, url, sort |
| `settings` | key, value (`start_date`, `timezone`) |
| `events` | id, title, event_date, event_time, description, url |
| `kb_chunks` | id, source, content, embedding vector(768) |

Resource behaviour: `storage_path` set -> file download; else `content` set -> served as a text file (`.txt`, `.md`, `.html`); else `url` -> link.

### Row level security summary
- Students: read published lessons/resources, home tiles and KB; read/insert/update only their own `progress`; read/insert their own `questions`; read their own profile.
- Admins (`is_admin()`): read/write everything.
- Sensitive writes (profiles, question status, KB, storage) use the service role on the server after an explicit session check.

## 7. Security and privacy
- No public registration; accounts only via admin.
- Service-role key and API keys are server-only env vars.
- Slack channel is private; webhook URL secret.
- Student data stored: username, name, optional reply email, progress, questions. Passwords are handled by Supabase Auth (hashed).
- Rate limiting is basic (questions only). Add edge rate limiting (e.g. Vercel / Upstash) before a large launch if chat abuse is a concern.

## 8. UI / UX
Matches the AI Fluent page (extracted from its CSS):
- Follows the Cohort Tracker / edit / email-strategist look (the AI Savvy Founders product family): warm cream canvas, umber `#271512`, terracotta `#7a1f2b`, sand `#e8dbd1`, ring `#ca8e79`, peach accent `#ffb285`.
- Type: Newsreader (headings, upright noun + italic verb) and Manrope (UI).
- 10px radius cards, numbered editorial lesson rows, sidebar navigation, terracotta primary buttons.
- Responsive down to phone width; lesson page stacks video, task, then resources.

## 9. Acceptance checklist
- [ ] Admin can create a student; student signs in with the given username/password and sees 14 lessons.
- [ ] Pasting a YouTube, Drive or GHL link on a day makes the video play on that lesson page.
- [ ] Each resource type uploads/saves, downloads, and (text kinds) copies.
- [ ] Marking video + task done turns the card green, moves the ring, fires confetti, and shows in Admin > Progress.
- [ ] A question appears in the private Slack channel labelled `username · Day N`.
- [ ] The chatbot answers "where do I find the files?" correctly after Re-index.
- [ ] Admin sees last login, can reset a password and disable an account.

## 10. Roadmap ideas
Two-way Slack replies (Events API), GHL purchase webhook auto-create + welcome email, certificate PDF on Day 14, hours-saved scorecard form, drip unlock by day, bulk resource import, student notes per lesson.
