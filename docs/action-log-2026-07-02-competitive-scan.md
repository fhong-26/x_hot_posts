# Action Log: Competitive Scan

Date: 2026-07-02

## Scope

Searched for open-source projects that overlap with a daily X/Twitter hot posts and article summary app.

## Projects Reviewed

- Bird Whisperer: daily X digest for followed accounts, Cloudflare Worker cron, Gemini summaries, email delivery.
- ClawFeed: multi-source digest platform with Twitter/RSS/HN/Reddit/GitHub sources, dashboard, curation rules, source packs, bookmarks, and multi-user support.
- Horizon: large multi-source AI news radar with scoring, deduplication, enrichment, comment summaries, bilingual output, GitHub Pages, email, webhooks, and MCP support.
- news-summary: GitHub Actions-based daily digest that aggregates RSS, Twitter timeline, YouTube transcripts, newsletters, and delivers to Notion/email.
- sec-daily-digest and tech-news-digest: domain-specific digest projects with scoring, deduplication, and templated delivery.
- X MCP server repos: mostly tool/server layers, not end-user digest products.

## Differentiation Direction

To stand out, this project should specialize in X-native ranking and reading workflows instead of becoming another broad news aggregator:

- transparent popularity score with explainable metrics
- topic/people onboarding with previewed search queries
- daily "why this matters" and "who amplified it" explanations
- link/article extraction with post context
- feedback loop that tunes future ranking
- beautiful web-first portfolio demo with mock data and no required secrets
- official X MCP/OpenRouter integration notes

## Notes

- No application code was changed.
