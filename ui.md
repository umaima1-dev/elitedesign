# Lead Generator: UI brief

For: Umaima (UI) and Taha (backend)
Brand: AI Savvy Founders
Status: draft v1

## 1. What we are building

A single-page Claude artifact called **Lead Generator**. A founder types their business, website and a few lines about who they serve. The tool builds an ICP, searches public sources through the **Parallel Search** connector, and returns researched leads with socials, a fit score and a first message.

The demo wins or loses on UI and UX. The backend is simple. The first 10 seconds and the moment the leads appear are what people will remember.

## 2. Who builds what

| Part | Owner | Deliverable |
|---|---|---|
| UI, animation, layout | Umaima | One `.html` file that runs on its own with built-in sample data |
| Backend (ICP, Parallel Search, scoring, drafting) | Taha | Calls the UI through the hooks in section 7 |
| Reference | Both | The current dark prototype (`lead-generator.html` in this repo) shows the working flow. Copy the behavior, replace the look. |

Rule: the UI file must never call Parallel Search or Claude itself. It only renders what it is handed. That keeps the handoff clean.

## 3. Visual direction

- **White UI**, same look as the Photo Sorter artifact. Light ground, generous space, soft shadows, rounded cards, one accent color.
- Pull the exact tokens (background, text, accent, radius, fonts) from the Photo Sorter and put them in a `:root` block at the top. Do not guess them.
- Single light theme. Set the background and every color explicitly so it looks right whatever theme the viewer uses.
- Brand cue: the word mark "AI Savvy Founders" top left. The rust accent can be reused as the one highlight color if it suits the Photo Sorter palette.
- No dark mode, no gradients on large surfaces, no emoji as icons.

## 4. The big change: leads appear as head icons

Each lead is a **round head icon** (avatar), not a text card. A wall of faces is more attractive than a wall of boxes, and it reads in one second.

### Head icon anatomy
- Circle, 72 to 96 px on desktop, 56 px on phone.
- A thin **fit ring** around it. Ring fills from 0 to the fit score (0 to 100) with a count-up number below or inside.
- A small **source badge** on the bottom right corner (Reddit, LinkedIn, Directory, and so on).
- Name underneath in one short line. Role and company appear on hover or tap.
- States: `searching` (soft pulse placeholder), `found` (face appears), `scored` (ring fills), `hot` (small flame or "Hot" tag), `selected` (raised, accent outline).

### What goes inside the circle
We cannot load real profile photos. Artifacts block external images, and public search results do not return reliable photos. So:
1. **Default: generated avatar.** A friendly illustrated head drawn as inline SVG, picked deterministically from the lead's name so the same person always gets the same face. Vary skin tone, hair, background color. Keep the set at 12 to 20 variations.
2. **Fallback: initials** on a soft colored circle.
3. Never use a stock photo of a real person and never imply the face is the real person. Add a small note in the footer: "Avatars are illustrations."

### Hover or tap
A floating mini card appears next to the head:
- Name, role, company, location
- Fit score and intent (Hot, Warm, Cold)
- One line on why they fit
- Social icons row
- Button: "Open full research"

## 5. Screens and flow

### Screen A: Start
- Headline and one sentence of what happens.
- Form: Business name, Website, About us (textarea), Region (optional), How many leads (6, 10, 15, 20).
- Optional checkbox: "Pause to review my ICP".
- Buttons: **Generate leads** (primary), **Watch a sample run** (secondary).
- Small status line: "Parallel Search is ready" or "Parallel Search is not connected".
- The form arrives pre-filled with a clearly marked example so the page is never empty.

### Screen B: Run
Same page, form collapses.
- **Progress bar with 7 steps**, always visible and sticky at the top:
  1. Reading your business
  2. Building your ICP
  3. Searching sources
  4. Researching leads
  5. Scoring fit and potential
  6. Drafting outreach
  7. Leads ready
- Each step has three states: waiting, active (pulse), done (check). A fill line runs between the steps. Show a small live count under the active step (for example "6 searches", "4 found").
- **Center stage:** a calm focal element with a percentage and the current step name. Light version of the dark core: a clean ring, not neon.
- **Source chips** around it (Reddit, Quora, Directories, LinkedIn, X, Facebook, Podcasts, Reviews, News). A chip lights up each time a search hits that source.
- **Activity feed:** the last 6 to 8 actions, newest on top ("Searching Reddit: founders asking where to start with AI").
- **ICP panel:** the ICP.md fills in once step 2 finishes. It can be edited if "Pause to review" was ticked.
- A **Stop** button.

### Screen C: Results (streams in during the run)
- Heads fly out of the center the moment each lead is found. Do not wait for the run to finish.
- Heads settle into a cluster or grid under the center stage.
- While scoring runs, each ring spins. When scores arrive, rings fill and the heads **re-rank** into order of fit with a smooth shuffle.
- Summary strip appears at the end: Leads, Average fit, Hot intent, Profiles found.
- Toolbar: filter chips by source, sort (best fit, intent, potential, name), View ICP.md, Export CSV, New run.

### Screen D: Lead detail (side panel on desktop, bottom sheet on phone)
- Large head, name, role, company, location
- Fit ring and tags: intent, potential
- Why they fit (2 to 3 bullets)
- What they could be worth (one sentence)
- Watch out for (one sentence)
- Evidence: the quote that triggered them and a link to the source
- Profiles list: LinkedIn, Instagram, X, Facebook, YouTube, TikTok, Reddit, Website (only the ones found)
- Best channel
- Drafted message (DM) and drafted email, each with a Copy button

## 6. Animation spec

Keep it smooth, not busy. One hero moment: heads leaving the center.

| Moment | Behavior | Time |
|---|---|---|
| Form to run | Form column collapses, center stage grows | 0.9 s |
| Step change | Dot fills, check pops in, fill line glides | 0.4 s |
| Source chip hit | Chip lifts and glows, thin line travels center to chip and back | 0.8 s |
| Lead found | Head pops out of the center, travels on a curve to its slot, small scale overshoot, soft ripple on landing | 1.2 s, 0.15 s stagger |
| Scores arrive | Ring fills and number counts up | 0.9 s |
| Re-rank | Heads slide to new positions in order of fit | 0.6 s |
| Finish | Soft pulse from the center, summary strip rises in | 1 s |

Rules:
- Heads must fly from the actual center element, measured on screen.
- The center stage shrinks (to about 340 px) when the first lead appears so heads are visible without scrolling.
- Respect `prefers-reduced-motion`: replace flights with a short fade.
- No animation should block clicking.

## 7. Hooks the backend will call (the contract)

The HTML exposes one global object. Taha only calls these.

```js
window.LeadUI = {
  // UI to backend (set these callbacks; the UI calls them)
  onSubmit: (brief) => {},          // brief = {name, site, about, region, count, reviewIcp}
  onStop: () => {},
  onExport: () => {},               // optional; UI can build the CSV itself

  // Backend to UI
  start(),                          // switch to run screen
  setPhase(index, sub),             // index 0-6, sub 0..1 progress inside the step
  log(kind, text),                  // kind: 'search' | 'read' | 'lead' | 'icp' | 'info' | 'warn'
  hitSource(key),                   // 'reddit' | 'quora' | 'directory' | 'linkedin' | 'x' | 'facebook' | 'podcast' | 'reviews' | 'news'
  setICP(markdown),
  addLead(lead),                    // a head flies out immediately
  updateLead(id, patch),            // scores, reasons, drafts arrive later
  finish(),                         // final bloom, re-rank, summary
  fail(message, canRetry),          // friendly error panel
  demo()                            // runs the built-in sample data end to end
};
```

### Lead object

```json
{
  "id": "L1",
  "name": "Priya Nandakumar",
  "role": "Founder",
  "company": "Brightloop Studio",
  "location": "Austin, US",
  "source": "reddit",
  "source_url": "https://www.reddit.com/r/...",
  "evidence": "I run a 4 person agency and spend Fridays chasing invoices by hand.",
  "socials": {
    "linkedin": "https://www.linkedin.com/in/...",
    "instagram": "", "x": "", "facebook": "", "youtube": "",
    "tiktok": "", "reddit": "https://www.reddit.com/user/...", "website": ""
  },
  "email": ""
}
```

### Patch after scoring and drafting

```json
{
  "fit": 94,
  "intent": "hot",
  "potential": "high",
  "reasons": ["Asked where to start with AI", "Agency of 4"],
  "potential_note": "One sentence.",
  "risk": "One sentence.",
  "channel": "reddit dm",
  "dm": "Max 55 words.",
  "email_subject": "Max 7 words",
  "email_body": "Max 90 words."
}
```

Notes for the UI:
- Any field can be empty. Never show an empty label.
- `fit` can be missing for a while. Show the spinning ring until it arrives, and a muted ring if it never does.
- Text from the backend comes from the open web. Insert it with `textContent`, never as HTML. Only link to URLs that start with `https://`.

## 8. Artifact limits the UI must respect

- One `.html` file. All CSS and JS inline.
- External scripts only from `cdnjs.cloudflare.com`, `cdn.jsdelivr.net/npm`, `unpkg.com`. Pin exact versions.
- Fonts only from Google Fonts. Always add a fallback font stack.
- **No external images.** Draw avatars and icons as inline SVG or data URIs.
- No `alert`, `confirm`, `prompt`. Build confirmations into the page.
- Copy buttons use `navigator.clipboard.writeText` inside the click, with a fallback that selects the text.
- No `mailto:` links as the only way to reach someone. Show the email as text with a Copy button.
- Layout works at 400 px wide with no sideways scroll. Side gutter of at least 16 px.
- Keep the file under 16 MB (it should be a few hundred KB).
- Page must look complete the moment it loads: pre-filled form, workflow bar visible, an idle center stage.

## 9. Copy rules

- Brand name is **AI Savvy Founders**. Never write "AI Savvy CEO".
- Do not use the phrase "most people" anywhere.
- No em dashes. Short, direct sentences. No "unlock", "supercharge", "seamless".
- Buttons say exactly what happens: "Generate leads", "Copy opener", "Export CSV".
- Errors say what went wrong and what to do next.

## 10. States to design

| State | What the user sees |
|---|---|
| Idle | Form, idle center stage, workflow bar with all steps waiting |
| Connector missing | Calm notice with a "Watch a sample run" button |
| Run in progress | Progress bar, center stage, feed, ICP panel |
| ICP review | ICP becomes editable, "Continue" button, run waits |
| First lead found | Stage shrinks, first head flies out |
| Scoring | Rings spin |
| Done | Summary strip, filters, re-ranked heads |
| No leads | "No leads matched with public evidence. Try a broader brief." and a retry button |
| Partial failure | Leads still show. A small notice says scoring or drafting did not finish |
| Detail open | Side panel or bottom sheet over the page, Esc closes it |

## 11. Acceptance checklist

- [ ] Looks like the same family as the Photo Sorter (white, clean).
- [ ] The workflow bar shows all 7 steps and the active one is obvious.
- [ ] Heads fly out of the center one by one while the run is still going.
- [ ] Rings fill and heads re-rank at the end.
- [ ] Hover or tap on a head shows a mini card. Click opens the full research.
- [ ] Works on a phone with no sideways scroll.
- [ ] `window.LeadUI.demo()` plays the whole flow with sample data. Sample leads are clearly marked "Sample".
- [ ] Reduced motion setting is respected.
- [ ] Every value from the backend is rendered safely.
- [ ] Copy follows section 9.

## 12. Open questions for Umaima

1. Photo Sorter tokens: which exact background, accent and font should we lock in?
2. Head layout: loose floating cluster, tidy grid, or a ring around the center? (Recommendation: tidy grid under the center, so ranking is easy to read.)
3. Do you want one hero sample lead pre-highlighted in the demo?
4. Should the demo end with a clear call to action to book a call?
