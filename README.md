# X Daily Hot Posts

An open-source daily X intelligence brief for the people and topics you care about. It searches X, ranks hot posts and linked articles, summarizes them with an LLM, and shows exactly what was searched and what the run cost.

The project is designed as a portfolio-grade building block: transparent, demoable without secrets, and small enough to understand.

## First Version

The first version focuses on a single-user local workflow:

- Configure topics, tracked people, digest mix, timezone, and model through environment variables.
- Run a daily digest generator with real X API credentials or demo data.
- Rank posts with an explainable popularity score.
- Fetch linked article text when available.
- Select a diverse digest with different authors across every item.
- Summarize each ranked item with a cheap OpenRouter model, then use GLM 5.2 only for final daily synthesis.
- Store traceable digest JSON under `data/digests/`.
- Display the latest digest in a web UI with cost and search trace visibility.
- Optionally send the generated digest by SMTP email.

## Three-Stage Feature Plan

### Stage 1: MVP

Goal: prove the end-to-end daily brief loop.

- Single-user configuration through `.env`.
- Topic and people inputs.
- X recent search collection.
- Direct X API calls for the first runtime path. These are the same endpoint family exposed through X MCP; an official MCP client adapter is planned for Stage 2.
- Popularity ranking.
- Article extraction for linked URLs.
- OpenRouter item summaries and daily synthesis.
- Daily JSON output.
- Web UI for the latest digest.
- Demo mode with mock posts and no required secrets.
- GitHub Actions schedule template for every third day at `09:00 Europe/Paris`.

Time: 3-5 days.

Cost: very low. The app estimates OpenRouter cost per run and per item. X API usage depends on the user's X developer access.

Performance: good for one user and tens of daily results.

### Stage 2: Shine v1

Goal: make the product feel smarter than a generic AI newsletter.

- Explainable popularity score breakdown per item.
- "Why this matters" and "what changed" summaries.
- People/topic matrix view.
- Feedback buttons: more like this, less like this, mute author, boost topic.
- Better deduplication across posts linking the same article.
- Daily trend comparison against previous digests.
- Email delivery.
- Search preview during onboarding.
- Official X MCP adapter option beside direct X API calls.

Time: 1-2 weeks after MVP.

Cost: still low for a single user. Add budget controls, daily maximum tokens, and skipped-summary reporting.

Performance: still simple, with better filtering before LLM calls to avoid wasting tokens.

### Stage 3: Portfolio v2

Goal: make it look and behave like a polished product.

- Multi-user onboarding.
- Persistent database.
- OAuth and hosted deployment path.
- Source packs for topics and people.
- Public sample digest gallery.
- Advanced trace inspector.
- RSS/JSON feed output.
- Multi-channel delivery: email, Slack, Discord, webhook.
- Evaluation dashboard for ranking quality and summary quality.
- MCP-first agent workflow for users who want natural-language setup.

Time: 3-4 weeks after Shine v1.

Cost: moderate and user-dependent. Add per-user daily cost limits, model selection, and monthly spend reports.

Performance: multi-user ready if collection jobs, storage, and LLM calls are queued.

## Cost Visibility And Traceability

Every digest run should answer four questions:

- What topics were searched?
- Which people were searched?
- Which X search URLs and linked article URLs were fetched?
- How many estimated tokens and dollars did each recommendation use?
- How many X posts were returned, how many were unique after dedupe, and what the estimated X post-read cost was?

The generated digest includes:

- `trace.searchedTopics`
- `trace.searchedPeople`
- `trace.searchQueries`
- `trace.articleFetches`
- `costs.total`
- `costs.xEstimate`
- `costs.perItem`

The UI surfaces the same information so the recommendation process is inspectable.

Readable X search links are shown first in the UI. The raw X API URLs remain available in collapsed "API trace" details for debugging.

The X cost shown in the app is an estimate, not an official invoice. It uses `rawReturnedPosts * X_POST_READ_COST_USD`, defaulting to `$0.005` per post read, and also shows the unique returned post count so duplicate search results remain visible. Official usage, credit balance, deduplication, and final charges remain in X Developer Console.

## Default Source Pack

The default source pack is tuned for a lower-cost personal digest:

- Topics: `open source`, `Anthropic`, `harness engineering`, `loop engineering`, `LLM`, `AI Agents`
- Active people: `@karpathy`, `@claudeai`, `@AnthropicAI`, `@bcherny`, `@simonw`, `@OpenAI`, `@thsottiaux`, `@NousResearch`
- Optional people to try later: `@DarioAmodei`, `@AndrewYNg`, `@lennysan`, `@claude_code`

Each extra person adds another X search. With `DIGEST_MAX_RESULTS_PER_QUERY=10`, each additional person can return up to 10 more posts.

## Digest Selection

The default digest mix is:

- 2 long articles.
- 4 short posts.
- Unique authors across every selected item.
- Primary posts only; retweets and replies are excluded from X collection.

Long articles are posts with a fetched linked article whose extracted text is at least `DIGEST_LONG_ARTICLE_MIN_CHARS`, currently `1500` characters by default. Short posts are all other selected X posts.

Selection happens after ranking and article classification:

1. Rank a candidate pool by popularity score.
2. Fetch linked articles for candidates.
3. Pick the highest-ranked long articles from different authors.
4. Skip candidates that appear to cover the same story as an already-selected item.
5. Pick the highest-ranked short posts from different authors not already used.
6. Summarize only the selected items.

If there are not enough qualifying long articles or short posts, the digest returns fewer items rather than repeating an author.

The X search window defaults to `DIGEST_RUN_EVERY_DAYS`, capped at 7 days because X recent search only supports the most recent 7 days. For example, a 3-day cadence searches only the last 3 days. Set `DIGEST_LOOKBACK_DAYS` to use a shorter window; values above the cadence are capped so older posts cannot enter ranking.

Relevant environment variables:

- `DIGEST_RUN_EVERY_DAYS`
- `DIGEST_LOOKBACK_DAYS`
- `DIGEST_LONG_ARTICLE_COUNT`
- `DIGEST_SHORT_POST_COUNT`
- `DIGEST_LONG_ARTICLE_MIN_CHARS`

## Model Routing

The app uses a two-tier model strategy:

- Cheap summary model for each post/article item.
- Strong synthesis model for the final daily brief: a unified summary, themes, tensions, and why the set matters together.

Default configuration:

- Item summaries: `google/gemini-2.5-flash-lite`
- Daily synthesis: `z-ai/glm-5.2`

| Role | Model | Size / Class | Context | OpenRouter Price / 1M Tokens | Why Consider It |
| --- | --- | --- | --- | --- | --- |
| Default item summary | `google/gemini-2.5-flash-lite` | Lightweight Gemini 2.5 family; exact parameter count not listed | 1M | $0.10 input / $0.40 output | Best default for short summaries: cheap, fast, and enough context for clipped article text. |
| Alternative item summary | `z-ai/glm-4.7-flash` | 30B-class | 203K | $0.06 input / $0.40 output | Very cheap input cost and same model family as GLM 5.2. |
| Alternative item summary | `mistralai/mistral-small-2603` | Small open-weight class; exact parameter count not listed | 262K | $0.15 input / $0.60 output | Good open-weight story for a portfolio project. |
| Alternative item summary | `qwen/qwen3.6-flash` | Flash model; exact parameter count not listed | 1M | $0.1875 input / $1.125 output | Strong long-context alternative if Gemini output quality is inconsistent. |
| Daily synthesis | `z-ai/glm-5.2` | Large-scale reasoning model | 1M | $0.93 input / $3.00 output | Reserved for the one higher-value synthesis call per day. |

Cost assumptions are explicit in `.env.example`:

- `OPENROUTER_SUMMARY_INPUT_COST_PER_MILLION`
- `OPENROUTER_SUMMARY_OUTPUT_COST_PER_MILLION`
- `OPENROUTER_SYNTHESIS_INPUT_COST_PER_MILLION`
- `OPENROUTER_SYNTHESIS_OUTPUT_COST_PER_MILLION`

## Popularity Score

The first ranking formula is intentionally transparent:

```text
weighted_engagement =
  likes
  + 2.0 * reposts
  + 2.5 * quotes
  + 1.5 * replies
  + 3.0 * bookmarks
  + 0.02 * impressions

score = log1p(weighted_engagement) * recency_decay
recency_decay = 1 / (1 + age_hours / 36)
```

The score favors posts that are actively spreading, saved, or discussed, while still giving newer posts a chance.

## Setup

```bash
npm install
cp .env.example .env
npm run digest:generate
npm run dev
```

Open the local URL printed by Next.js.

By default, `DIGEST_DEMO_MODE=true`, so the app works without X or OpenRouter secrets.

## Environment

See [.env.example](./.env.example) for all supported values.

Minimum real-run secrets:

- `X_BEARER_TOKEN`
- `OPENROUTER_API_KEY`

## Scripts

```bash
npm run dev              # Start the web UI
npm run build            # Build the web app
npm run lint             # Run Next.js linting
npm run typecheck        # Run TypeScript checks
npm run digest:generate  # Generate today's digest JSON
```

## Email Delivery

Email is off by default. When enabled, `npm run digest:generate` sends the same digest after writing JSON files.

Local `.env` example:

```bash
EMAIL_ENABLED=true
EMAIL_FROM="X Daily Hot Posts <digest@example.com>"
EMAIL_TO=you@example.com
EMAIL_SUBJECT_PREFIX=X Daily Hot Posts
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_smtp_user
SMTP_PASSWORD=your_smtp_password
```

Use any SMTP provider you already trust, such as Resend SMTP, Postmark SMTP, SendGrid SMTP, or a Gmail app password. Keep SMTP credentials in `.env` locally and in GitHub Actions secrets for scheduled runs.

## Scheduled Runs

The repository includes `.github/workflows/daily-digest.yml`, configured to wake up daily at `09:00 Europe/Paris`.

The actual digest cadence is controlled by the GitHub repository variable `DIGEST_RUN_EVERY_DAYS`, defaulting to `3`. The workflow checks the local date in `DIGEST_TIMEZONE` and skips generation unless the cadence matches. Manual workflow runs always generate a digest.

Use a repository variable, not a secret:

- `DIGEST_RUN_EVERY_DAYS=1` for daily.
- `DIGEST_RUN_EVERY_DAYS=3` for every three days.
- `DIGEST_RUN_EVERY_DAYS=7` for weekly-ish cadence.

The workflow uploads the generated digest as an artifact. It does not commit daily digest output back into the repository, because real topics, people, and fetched content may be personal even when the source posts are public.

For scheduled email, set these GitHub repository variables:

- `EMAIL_ENABLED=true`
- `EMAIL_FROM`
- `EMAIL_TO`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`

Set these GitHub repository secrets:

- `SMTP_USER`
- `SMTP_PASSWORD`

## Current Status

This is the first implementation pass. The app is intentionally single-user and file-based so the core ranking, summarization, traceability, and UI are easy to review.
