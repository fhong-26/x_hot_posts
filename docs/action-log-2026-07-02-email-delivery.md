# Action Log: Email Delivery

Date: 2026-07-02

## Change

- Added optional SMTP email delivery after digest generation.
- Added HTML and plain text digest rendering.
- Added email configuration to `.env.example`.
- Added GitHub Actions variables and secrets for scheduled email delivery.
- Kept email disabled by default.

## Reason

The digest should be useful without opening the local web UI. SMTP keeps the first delivery option simple and provider-agnostic.

## Verification Plan

- Generate a demo digest with email disabled.
- Run TypeScript checks.
- Run lint.
- Build the Next.js app.
