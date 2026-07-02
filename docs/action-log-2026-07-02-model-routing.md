# Action Log: Model Routing

Date: 2026-07-02

## Change

- Split OpenRouter usage into an item summary model and a daily synthesis model.
- Set the default item summary model to `google/gemini-2.5-flash-lite`.
- Kept `z-ai/glm-5.2` for the final daily synthesis call.
- Added synthesis output to generated digest JSON and the web UI.
- Added separate cost assumptions for summary and synthesis calls.

## Reason

Item-level article summaries are small, repetitive tasks. A cheaper model should handle those well. GLM 5.2 is more useful for the higher-value final synthesis that compares all ranked items together.

## Verification Plan

- Generate a demo digest.
- Run TypeScript checks.
- Run lint.
- Build the Next.js app.
