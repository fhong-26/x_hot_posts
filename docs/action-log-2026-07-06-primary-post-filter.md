# Primary Post Filter

## Changes

- Added `-is:reply` to X recent-search queries.
- Requested `referenced_tweets` from X and skipped any returned post that references another post with `type: "replied_to"`.

## Reason

The digest should surface primary posts, not comment-thread replies.
