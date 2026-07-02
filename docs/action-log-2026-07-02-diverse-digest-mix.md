# Action Log: Diverse Digest Mix

Date: 2026-07-02

## Change

- Added separate digest targets for long articles and short posts.
- Added a long-article threshold based on fetched article character count.
- Enforced unique authors across selected digest items.
- Added content type labels to the web UI and email digest.
- Bumped generated digest JSON to `schemaVersion: 2`.
- Updated `.env.example`, GitHub Actions, and README documentation.

## Reason

The live digest can otherwise be dominated by one highly engaged author. The digest should preserve ranking quality while giving the reader a more diverse daily view.

## Verification Plan

- Generate a demo digest and confirm item types and authors.
- Run TypeScript checks.
- Run lint.
- Build the Next.js app.
- Run dependency audit.
