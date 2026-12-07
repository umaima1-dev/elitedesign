---
name: hong-carousel-designer
description: Designs and exports Hong Le's Instagram carousels as 1080x1350 PNG slides from slide copy, using her Creative Studio templates and her own photos. Use after hong-carousel-writer has produced slides, or when Hong asks to design, render, restyle or export a carousel. Photos plus text only.
---

# Carousel designer for Hong

Turns slide copy into finished PNG slides. The words come from `hong-carousel-writer`; the voice rules come from `hong-voice`. This skill only lays out and exports.

## Format rule

Her carousels are real photos with text over them. Never add icons, diagrams, charts or flat colour slides with no photo. Choose a template to change the text style, not the format.

## Steps

1. Get the slides. If Hong gave only an idea, run `hong-carousel-writer` first.
2. Pick a template. Read `references/templates.md`. Default `maxxing` for teaching carousels, `feed` for her usual look, `notes` or `editorial2` for story carousels. If she names one, use it. Ask only when it is genuinely unclear.
3. Convert the copy into `slides.json` (shape below). Follow the template's recipe in `references/templates.md` for which slide types to use.
4. Pick photos. Use her own photos from her folder or from `assets/photos` (hong-chair, hong-smile, model-ivory, eye-brush, eye-brush-2, lash-closeup, eye-closeup, foundation). Set `photo` to a file name without the extension. Leave it out and the renderer picks one: chair for the cover, smile for the close, the rest rotate. Do not reuse the same photo on neighbouring slides when there is a choice.
5. Render: `node scripts/render.js slides.json out/ <look> [photos_dir]`. First time: `npm i playwright && npx playwright install chromium`. It needs internet once so Google Fonts load.
6. Look at every PNG. Check that no text is clipped, the accent word is visible, and the cover and last slide work on their own. Fix the copy (shorter) rather than shrinking text. Render again.
7. Hand over the PNG folder plus the caption from `hong-caption-writer`.

## slides.json

```json
{
  "handle": "@honglemakeupartist",
  "slides": [
    {"type": "cover", "kicker": "", "label": "", "title": "This is why makeup looks good on others but *not on you*", "body": "(and it was never your fault)", "photo": "hong-chair"},
    {"type": "point", "title": "It's not you.", "body": "Most tutorials were made on a different eye shape."},
    {"type": "topic", "kicker": "1", "label": "Where does it go?", "title": "Lid space", "body": "Look straight ahead.\nPlace it with your eyes open."},
    {"type": "list", "title": "Try this", "items": ["Open eyes", "Tight line", "Check straight on"]},
    {"type": "cta", "title": "You were never the problem", "body": "Hi I'm Hong. Follow, and send this to a friend."}
  ]
}
```

- Types: `cover`, `point`, `topic`, `list`, `cta`.
- Wrap one accent word or phrase in `*stars*` per title.
- In `body`, new lines are new paragraphs and the first line is bold in card styles.
- `kicker` as a number gives numbered topic slides.

## Rules

- 8 to 40 words per slide. Cover and last slide stay under 30. 9 slides by default.
- Australian English, no em dashes, never "most people", never frame Asian features as a defect.
- Do not invent claims, prices or results in slide text. Use `[CONFIRM: ...]` in copy and flag it instead of rendering it.
- Her logo, brand fonts and Adobe Fonts are not confirmed. The templates are approximations of the reference carousels, not pixel copies, so say so if she asks for an exact match.
