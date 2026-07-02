# Action Log: Cost Schedule And Search Links

Date: 2026-07-02

## Change

- Changed the scheduled digest cadence from daily to every third day at 09:00 Europe/Paris.
- Updated the default topics to `open source`, `Anthropic`, `harness engineering`, and `loop engineering`.
- Updated the active people list to `@karpathy`, `@claudeai`, `@AnthropicAI`, `@bcherny`, and `@simonw`.
- Lowered the default digest size and search result count for cost control.
- Added readable X web search links to the trace panel.
- Kept raw X API URLs under collapsed API trace details.

## Reason

The first live test cost roughly $0.30 in X API reads. A lower cadence, smaller result count, and fewer active people make the project easier to test without accidental spend.

## Verification Plan

- Generate a digest.
- Run TypeScript checks.
- Run lint.
- Build the Next.js app.
