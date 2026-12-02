# Project memory: AI Savvy Founders, Claude Intensive + Student Portal

Saved 2026-12-02 from the team's planning chat. Read this first in any new session.

## Writing rules (always apply)
- Brand name is **AI Savvy Founders**. Never write "AI Savvy CEO".
- Banned hook words: "most people".

## 1. The portal (being built)
A student portal that holds everything for the program: all SOPs, the recorded lessons, "edit your videos with Claude", the email strategist, and more, all in one place.

### Feature ideas discussed (user side and admin side)
- **Unique login and password per student.** Already in the plan.
- **Confetti** when a student completes a task. Goal: make it a more interesting, game-like experience.
- **Slack integration (Taha's idea).** While watching any video, the student sees a "Get assistance / Ask a question" option. The message lands directly in a dedicated Slack channel. Students get Slack access.
- **Support bot inside the portal (Umaima's idea).** Helps students navigate the dashboard and answers where something lives and how to do things.
- Umaima confirmed the Slack integration and the support bot are wanted if buildable.

### Open questions
- Resolved from the live sales page: name is **AI Fluent**, price **$97** (value $1,208+), Slack support is **21 days**.

## 2. The 14-day Claude Intensive (curriculum LOCKED)
14 days (not 5). All recorded lessons. For everyone: employees, freelancers, students, job seekers and business owners.

### Section 1: Foundations
- **Day 1: Claude Fundamentals.** Where everything lives, models (Fable, Opus, Sonnet, Haiku), context and the context window, Projects, Skills, connectors and MCP, research mode, computer use (Claude operating your computer). Plus the time audit, which is the hours-saved baseline.
- **Day 2: Your Context System.** A well-organised local folder structure so Claude always has the right context: about me, brand, one folder per project with its own CLAUDE.md, templates.

### Section 2: Claude in Real Work
- **Day 3: Writing in your voice.** Build a voice Skill.
- **Day 4: Claude for design.** Build a design system Skill, then an on-brand carousel, sales page and slide deck.
- **Day 5: Content.** Hooks, scripts, captions, repurposing.
- **Day 6: Your tools and data.** Connectors: inbox, calendar, docs, spreadsheets, reports.
- **Day 7: Growth.** Lead gen, outreach, proposals (job search version for job seekers).

### Section 3: Claude Code and AI Agents
- **Day 8: Claude Code foundations.** The interview pattern and plan mode.
- **Day 9: Anatomy of an agent.** Model, instructions, tools, context and memory, the loop, the trigger, the human checkpoint.
- **Day 10: Build your first agent.** Guardrails, approvals, running it on a schedule.
- **Day 11: Creative work with Claude Code.** On-brand video editing, captions, motion graphics.

### Section 4: Build Your Own AI Toolkit
- **Day 12: Your Skills library.** Turn every repeated task into a Skill with Skill Creator.
- **Day 13: Build your own apps and dashboards.** A personal dashboard or mini tool they actually use.
- **Day 14: Capstone and hours-saved scorecard**, plus the invite to the January program.

### After the intensive
8-week program in January, **$497**. Invite goes out on Day 14.

## 3. AI Fluent sales page facts (https://aisavvyfounders.com/ai-fluent-page, fetched 2026-12-02)
- Name: **AI Fluent**. "Become AI Fluent in 14 days." Price $97 (Black Friday code FRIDAY25 ended 30 Nov).
- Includes: 14 recorded lessons, templates/prompts/agent templates, lifetime access, certificate of completion, 21 days of Slack support, bonus course "Edit Your Reels With Claude" ($97 value), "The Email Strategist Agent" ($17 value), 70+ guides and SOPs mapped to the day needed.
- Day 1 asks students to pick a **track**: Students, Professionals, Business owners, Creators. Every challenge is shaped around it. The portal should store the chosen track.
- Each day: learn the idea, watch Umaima build it, build your own version. Plan 45-60 min/day. Day 14 ends with a hours-saved scorecard (re-run Day 1 time audit) plus certificate.
- Design tokens (from page CSS): ink `#2a0e12` / `#1c1412`, maroon `#7a1f2b` `#50131d` `#4A1B22` `#6a1a26`, cream `#fdf6ee`, peach `#ffb285`, sand `#ded3cc`, brown `#584940`. Fonts: Inter Tight (UI) + Instrument Serif (display accents).
- Support Slack lives in the Funnel Saviour Slack.

## 4. Portal spec (Umaima's brief, 2026-12-02)
Stack in mind: Next.js + Supabase. Chatbot: Next.js with pgvector (or another vector DB). Slack and chat communication via webhooks.

### Student side
- Unique username + password per student (no public signup; admin creates).
- Personal dashboard with 14 lesson cards. Home page also has 3 link tiles: video editing dashboard, email strategist, all 70 SOPs (external URLs).
- Each lesson: embedded video (GHL, Google Drive or YouTube link), mark-as-done, a task for that day, and a resources section below the video.
- Resources are downloadable: URLs, text files, documents, HTML, Markdown, prompts, Skills, zipped Skills.
- "Ask a question" box per lesson posts to a private Funnel Saviour Slack channel, labelled with username and day (e.g. "username - Day 1"). Students are NOT in that channel; only 2 staff answer.
- Confetti on task/lesson completion (a short celebratory animation).
- In-app support chatbot with internal knowledge of the platform (RAG on pgvector).
- UI/UX must be very good; follow the AI Fluent page look.

### Admin side
- Create students and generate usernames/passwords.
- Add/edit video links per day; add resources per day; add the task per day.
- See progress per student, last login, which lessons marked done.

## 5. Build decisions (2026-12-02) and where the code lives
- Code: `ai-fluent-portal/` (Next.js 14 + Supabase). Spec: `ai-fluent-portal/SPEC.md`. Setup: `ai-fluent-portal/README.md`. Zip: `ai-fluent-portal.zip`.
- Slack is **one-way** (student question -> private channel via Incoming Webhook). No reply sync.
- Chatbot: **Gemini** embeddings (768 dims, pgvector) + **Groq** for answers.
- Accounts: admin creates manually, plus bulk paste import. Username mapped to synthetic email.
- Still to do / ideas: GHL purchase webhook auto-create, certificate PDF, Umaima said she will share reference repos.

## 6. Design update (2026-12-02, after feedback "dashboard looks bland")
- Switched to the Cohort Tracker look (repo: TahaKhan192004/cohort-tracker; Newsreader + Manrope, cream/terracotta/umber). Reference sites: edit.aisavvyfounders.com (numbered nav, progress %, Up next) and email-strategist.aisavvyfounders.com (numbered 01-03 steps). Those subdomains are blocked for curl here but readable via the Parallel web_fetch tool.
- Home now has a very large progress number + 14-segment bar. Left sidebar lists days, resource library, calendar and the 4 dashboards (video editing, email strategist, cohort tracker, SOPs).
- Chatbot is a pop-up AI assistant (bot avatar, greeting bubble, chips). New pages: /calendar, /resources, admin Calendar. Calendar tables are part of `supabase/setup.sql`.
- Cohort tracker and SOPs URLs are still empty (set in Admin > Dashboards).

## 7. Drip unlock (2026-12-02)
- Course starts **4 Dec 2026**. Day N opens on start + N - 1 (Day 1 = Dec 4, Day 2 = Dec 5 ...). Opened days stay open. Timezone setting defaults to Asia/Dubai. Admin can change the start date/timezone in Admin > Calendar; clearing the date turns drip off. Admins see everything.
- Enforced in UI, server routes and DB (`lesson_unlocked()`, resources RLS, column grants on lessons, all in `supabase/setup.sql`). Chatbot retrieval skips locked days.

## 8. Database script
- All SQL is now one file: `ai-fluent-portal/supabase/setup.sql` (schema, RLS, storage bucket, pgvector, seed lessons and tiles, calendar tables, drip unlock). Run it once in the Supabase SQL editor; it is re-runnable. The old numbered migrations were removed.

## 9. Chat model
- Groq key available models include `openai/gpt-oss-120b` and `openai/gpt-oss-20b`; llama-3.3 / llama-3.1 are not available on the key. Default `GROQ_MODEL=openai/gpt-oss-120b` with reasoning_effort low, max_tokens 1500.
