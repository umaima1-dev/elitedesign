# Prompt: build a "Content Team" working artifact

Paste this into Claude to build a niche-agnostic content team app. The product is white-label and niche-agnostic, so it carries no company brand: the name is simply "Content Team". No em dashes in any copy.

## Role
You are a senior product designer and front-end engineer. Build ONE self-contained HTML artifact. UI quality is the main goal.

## The product
A content team where every member is an agent with a role. It is not tied to one platform. Three screens:

1. **Brief (intake wizard, 3 steps).** Step 1: website URL or pasted description, goal, tone (max two). Step 2: content types as tick cards (text post, carousel, short video, story, thread, article) and platforms as tick cards (LinkedIn, Instagram, Facebook, X, TikTok, YouTube). Grey out types a chosen platform lacks and only plan valid combinations. Step 3: plan length, posts per week, image source (generate art, upload my images, text only). A live "Your team" panel with an orbiting roster and a running summary stays beside the form. Validate every step with inline messages.
2. **Team at work (floating hub).** A yellow "claude" hub sits in the centre. As each agent finishes, tokens fly from the hub along curved paths and land as cards in the right zone (Web Animations API, 0.8 to 1.2s, expo-style easing). A phase bar and ticker name what is happening. Respect prefers-reduced-motion.
3. **Board (monitoring).** Layout copied from the inspiration reel: inspo board and b-roll ideas on the left, content calendar in the centre with the hub below it, script vault, ideas vault and ready to post on the right. Pastel zones, count pills, dashed links to the hub, a gentle float. Monitor strip (planned, drafted, ready, approved), platform filter, week paging, a detail drawer with editable hook, post, caption, beats, b-roll, Approve, Copy, Rewrite, plus Copy plan and Download .md.

## The Press (hub machine) and real logos
The hub is a chunky machine, not an orbit or a globe. A black body with a screen (current agent and a PRINTED counter), a rust core holding the Claude mark that spins while agents work, seven agent LEDs that light up when each is working, and a paper slot along the bottom. For every item that lands on the board, a paper slip prints out of the slot with a stepped slide (zone name, ink bars, a running number), then a token launches from the slot along a curved path to its zone, with a spark burst on landing and confetti at the end. The intake screen shows the same machine in an idle loop, cycling agents and printing slips. Use real brand marks as inline SVG paths (Simple Icons: claude, linkedin, instagram, facebook, x, tiktok, youtube) filled with currentColor. Remote images are blocked, so never use image URLs for logos.

## Demo mode
A "Watch the demo" button on the intake screen runs a slower, theatrical sample for a made-up business with no capability calls and nothing to enter. Keep the whole run near 15 seconds. Hub ripples on every launch, tokens fly on curved paths, zones flash on arrival, count pills bounce, and each phase pauses so the ticker is readable. Offer Skip ahead during the run, and Replay demo and Build mine at the end. Label it "Sample demo" and never save it.

## Agents (roles)
Scout (trends, inspo board), Ember (ideas vault), Scribe (script vault), Planner (calendar), Director (b-roll ideas), Designer (carousel slides), Producer (ready to post queue).

## Research chain with honest fallbacks
1. Parallel Search through the `mcp` capability: `web_fetch` the user's site, `web_search` the niche trends. Structure the results with `sample.json`.
2. Else `sample` with `webSearch:true`.
3. Else a clearly labelled "Demo content" generator built from the brief. Show a Live research or Demo content chip. Never present demo content as real research. Never invent statistics or testimonials; use [square brackets] for details the owner must add.
Declare capabilities after the first publish: sample (webSearch), mcp (Parallel Search web_search, web_fetch), downloads.

## Carousel studio
Render slides on canvas at 1080x1350. Backgrounds: generated art (aurora, rings, grid, blocks, seeded), the user's uploaded images (FileReader, resized, never uploaded anywhere), or plain. Three colour themes, swipe strip, Download all slides as PNG via the downloads capability. Photoreal image models are a separate follow-up and must be tested before wiring.

## Design system: neo brutalist in brand colours
Cream #FDF6EE flat ground, ink #1C1412 3px outlines on everything, hard offset shadows (6px, no blur), square corners (circles only for avatars, hub and sticker). Flat colours from the brand: rust #D36B48 and #D97757, peach #FFB285, maroon #4C111A, plus sand #F3D9B8, rose #E9B8A6, blush #F8D3C4 for zones. One font: Space Grotesk bold, uppercase tight-tracked headlines with a rust highlight behind one word. A black marquee strip across the top repeating the agent roles. A round rust sticker rotated 12 degrees on the intake screen. Buttons, chips and cards press down by moving their shadow. 44px touch targets, visible focus, aria labels, keyboard operable, drawer with Escape and focus return. Text is never hidden behind an animation.

## Safety and craft
Escape all model and connector text (build DOM with textContent). Only https source links. localStorage in try/catch. Copy and downloads only from click handlers. The tool never posts for the user.

## QA
Run the full flow with capabilities missing and confirm: no console errors, all zone counts match, drawer opens, carousel slides draw, mobile width does not overflow.
