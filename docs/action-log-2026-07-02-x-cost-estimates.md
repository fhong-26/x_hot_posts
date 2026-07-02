# Action Log: X Cost Estimates

Date: 2026-07-02

## Change

- Added an estimated X post-read cost to generated digest JSON.
- Counted both raw returned X posts and unique returned X post IDs before local filtering.
- Added X cost estimate display to the web UI, CLI output, and email digest.
- Added `X_POST_READ_COST_USD` configuration with a default of `0.005`.
- Bumped generated digest JSON to `schemaVersion: 3`.

## Reason

X exposes official usage and credit balance in Developer Console, but the demo app should still make expected run cost visible. The estimate uses raw returned post count so duplicate search results are not silently discounted, and it is labeled clearly so it does not pretend to be an official invoice.

## Verification Plan

- Generate a demo digest and inspect `costs.xEstimate`.
- Run TypeScript checks.
- Run lint.
- Build the Next.js app.
- Run dependency audit.
