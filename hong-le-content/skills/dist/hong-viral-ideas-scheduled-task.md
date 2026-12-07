# Scheduled task: Hong viral ideas (template)

Fill in every [PLACEHOLDER], then paste the "Task prompt" into Claude Code or Cowork as a scheduled task. Leave anything you do not need blank.

## Schedule

- Frequency: [e.g. weekly, daily]
- Day and time: [e.g. Monday 7:00]
- Time zone: [e.g. Australia/Brisbane]
- Cron (optional): [e.g. CRON_TZ=Australia/Brisbane 0 7 * * 1]

## Google Sheet

- Spreadsheet name: [GOOGLE SHEET NAME]
- Spreadsheet link or ID: [GOOGLE SHEET LINK OR ID]
- Tabs, create any that are missing:
  - `Settings`: two columns, key and value. Keys: posts_per_source, days_back, content (reels, carousels or both), sources_to_run (competitors, hashtags, coaches).
  - `Sources`: columns type (competitor, hashtag, coach), value, active (yes or no).
  - `Ideas`: written by the task. Columns: run_date, format (reel or carousel), lane (reach or sell), title, hook, outline, caption_starter, based_on, source_posts, status.
  - `Posts`: the post queue. Columns: id, format, idea_title, status (to write, drafted, approved, posted), draft, notes. The task reads rows with status "to write" and writes the draft back.

## Task prompt

```
Use the hong-viral-ideas-finder skill and hong-voice.

1. Read the Google Sheet "[GOOGLE SHEET NAME]". Take the settings from the Settings tab and the accounts and hashtags with active = yes from the Sources tab. If the sheet is empty, use the skill defaults.
2. Run the sources listed in sources_to_run with posts_per_source posts (never more than 15) from the last days_back days (1 to 7). Show or log the estimated Apify cost first and stop if it is above [MAX COST USD].
3. Write exactly 3 reel ideas and 3 carousel ideas to the Ideas tab, one row each, status "new". Do not overwrite earlier rows, add below them.
4. Read the Posts tab. For each row with status "to write": write the post in Hong's voice. Reels use hong-hook-script-writer, carousels use hong-carousel-writer, and captions use hong-caption-writer. Write the result into the draft column and set status to "drafted". Never set "approved" or "posted" yourself.
5. Finish with a short summary: what ran, how many posts were scraped, the cost, and anything that failed.

Rules: Australian English, no em dashes, never "most people", no invented facts, prices or results, ignore comment keywords.
```

## Notifications (optional)

- Send the summary to: [EMAIL OR CHANNEL]

## Notes

- The Google Drive or Sheets connector must be connected for the account that runs this.
- The Apify connector must be connected, with credit available.
