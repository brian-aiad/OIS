# Employee hub design

New screen; prior employee entry was the form studio at `/admin`. Baseline evidence is retained locally under `output/ois-hub/baseline` at 1440 and 390 pixels. No authenticated studio capture was possible with the missing legacy local password file. Code inspection preserves the existing editor.

Two directions considered before implementation:

1. Fixed navy navigation rail with an efficient work list and record detail panel. Filters stay above the list. White reading surface; blue-gray workspace. Mobile collapses to a single list then detail, with Call and Log outcome in reach.
2. Horizontal navigation above a three-column urgency board. Faster status grouping, but hides owner/deadline comparisons and makes multi-product work harder to scan on narrow screens.

Selected direction 1. Existing OIS shield, DM Sans, navy #142b44, blue #245da0, surface #eef3f7. No metric cards or charts. First heading Today, supporting text names the first-response target and Pacific time. Primary action stays with the selected record. All products default. Text identifies overdue/status/reason; color is supplementary.

State requirements: initial loading; sign-in; no permission; empty queue; filtered empty state; selected record; pending save; successful save; stale-version conflict; network retry; expired session. Preserve search/filter state while opening/closing records. Do not publish private work or analytics.

The user's local-only asset/AI restriction takes precedence over external image generation. Concepts and actual UI use local native HTML/CSS and existing assets.
