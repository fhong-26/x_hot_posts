# Cadence Lookback Window

## Changes

- Changed the default X search lookback from `DIGEST_RUN_EVERY_DAYS * 2` to `DIGEST_RUN_EVERY_DAYS`.
- Capped `DIGEST_LOOKBACK_DAYS` so it cannot exceed the run cadence or X's 7-day recent-search limit.
- Documented the cadence-aligned lookback behavior.

## Reason

Only posts from the current digest cadence window should enter ranking and selection. With a 3-day cadence, posts older than 3 days should be excluded.
