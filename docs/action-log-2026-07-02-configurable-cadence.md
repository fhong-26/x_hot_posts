# Action Log: Configurable Cadence

Date: 2026-07-02

## Change

- Changed the scheduled workflow to wake up daily.
- Added a cadence gate controlled by `DIGEST_RUN_EVERY_DAYS`.
- Added `DIGEST_LOOKBACK_DAYS`, defaulting to `DIGEST_RUN_EVERY_DAYS * 2` capped at 7 days.
- X recent-search calls now use `start_time` to avoid older posts.
- Manual workflow runs always generate a digest.
- Documented that cadence should be a GitHub repository variable, not a secret.

## Reason

The digest frequency is still uncertain. A repository variable lets the cadence change without editing workflow code.

The X recent-search endpoint only supports the most recent 7 days, so lookback configuration is capped before search URLs are built.

## Verification Plan

- Run TypeScript checks.
- Run lint.
- Build the Next.js app.
