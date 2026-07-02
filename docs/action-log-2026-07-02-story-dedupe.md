# Action Log: Story Dedupe

Date: 2026-07-02

## Change

- Added a lightweight story-similarity filter during digest item selection.
- The selector now skips candidates that share enough title/post/article-title terms with an already-selected item.
- Kept the existing unique-author rule.
- Documented the story dedupe step in the README.

## Reason

The live digest selected both a long article and a short post about Claude Fable 5. They came from different authors, so author diversity alone was not enough to prevent repeated coverage of the same story.

## Verification Plan

- Generate a demo digest.
- Run TypeScript checks.
- Run lint.
- Build the Next.js app.
