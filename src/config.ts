import "dotenv/config";

import type { DigestConfig } from "./types";

const DEFAULT_TOPICS = [
  "open source",
  "Anthropic",
  "harness engineering",
  "loop engineering",
  "LLM",
  "AI Agents",
];

const DEFAULT_HANDLES = [
  "karpathy",
  "claudeai",
  "AnthropicAI",
  "bcherny",
  "simonw",
  "OpenAI",
  "thsottiaux",
  "NousResearch",
];
const X_RECENT_SEARCH_MAX_LOOKBACK_DAYS = 7;

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }

  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function parseNumber(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseList(value: string | undefined, fallback: string[]): string[] {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }

  const separator = value.includes(";") ? ";" : ",";
  return value
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeHandles(handles: string[]): string[] {
  return handles
    .map((handle) => handle.trim().replace(/^@/, ""))
    .filter(Boolean);
}

export function loadConfig(): DigestConfig {
  const topics = parseList(process.env.DIGEST_TOPICS, DEFAULT_TOPICS);
  const handles = normalizeHandles(parseList(process.env.DIGEST_HANDLES, DEFAULT_HANDLES));
  const longArticleCount = Math.max(0, Math.floor(parseNumber(process.env.DIGEST_LONG_ARTICLE_COUNT, 2)));
  const shortPostCount = Math.min(
    5,
    Math.max(3, Math.floor(parseNumber(process.env.DIGEST_SHORT_POST_COUNT, 4))),
  );
  const digestRunEveryDays = Math.max(1, Math.floor(parseNumber(process.env.DIGEST_RUN_EVERY_DAYS, 3)));
  const maxLookbackDays = Math.min(X_RECENT_SEARCH_MAX_LOOKBACK_DAYS, digestRunEveryDays);
  const digestLookbackDays = Math.min(
    maxLookbackDays,
    Math.max(
      1,
      Math.floor(parseNumber(process.env.DIGEST_LOOKBACK_DAYS, digestRunEveryDays)),
    ),
  );

  return {
    demoMode: parseBoolean(process.env.DIGEST_DEMO_MODE, true),
    timezone: process.env.DIGEST_TIMEZONE || "Europe/Paris",
    itemCount: Math.max(1, longArticleCount + shortPostCount),
    digestRunEveryDays,
    digestLookbackDays,
    longArticleCount,
    shortPostCount,
    longArticleMinChars: Math.max(1, Math.floor(parseNumber(process.env.DIGEST_LONG_ARTICLE_MIN_CHARS, 1500))),
    topics,
    handles,
    language: process.env.DIGEST_LANGUAGE || "en",
    maxResultsPerQuery: Math.min(
      100,
      Math.max(10, Math.floor(parseNumber(process.env.DIGEST_MAX_RESULTS_PER_QUERY, 10))),
    ),
    minLikes: Math.max(0, Math.floor(parseNumber(process.env.DIGEST_MIN_LIKES, 20))),
    fetchArticles: parseBoolean(process.env.DIGEST_FETCH_ARTICLES, true),
    outputDir: process.env.DIGEST_OUTPUT_DIR || "data/digests",
    xBearerToken: process.env.X_BEARER_TOKEN || undefined,
    xPostReadCostUsd: Math.max(0, parseNumber(process.env.X_POST_READ_COST_USD, 0.005)),
    openRouterApiKey: process.env.OPENROUTER_API_KEY || undefined,
    openRouterSummaryModel:
      process.env.OPENROUTER_SUMMARY_MODEL || process.env.OPENROUTER_MODEL || "google/gemini-2.5-flash-lite",
    openRouterSynthesisModel: process.env.OPENROUTER_SYNTHESIS_MODEL || "z-ai/glm-5.2",
    openRouterSiteUrl: process.env.OPENROUTER_SITE_URL || undefined,
    openRouterAppName: process.env.OPENROUTER_APP_NAME || "X Daily Hot Posts",
    summaryInputCostPerMillion: parseNumber(process.env.OPENROUTER_SUMMARY_INPUT_COST_PER_MILLION, 0.1),
    summaryOutputCostPerMillion: parseNumber(process.env.OPENROUTER_SUMMARY_OUTPUT_COST_PER_MILLION, 0.4),
    synthesisInputCostPerMillion: parseNumber(process.env.OPENROUTER_SYNTHESIS_INPUT_COST_PER_MILLION, 0.93),
    synthesisOutputCostPerMillion: parseNumber(process.env.OPENROUTER_SYNTHESIS_OUTPUT_COST_PER_MILLION, 3.0),
    emailEnabled: parseBoolean(process.env.EMAIL_ENABLED, false),
    emailFrom: process.env.EMAIL_FROM || undefined,
    emailTo: parseList(process.env.EMAIL_TO, []),
    emailSubjectPrefix: process.env.EMAIL_SUBJECT_PREFIX || "X Daily Hot Posts",
    smtpHost: process.env.SMTP_HOST || undefined,
    smtpPort: Math.floor(parseNumber(process.env.SMTP_PORT, 587)),
    smtpSecure: parseBoolean(process.env.SMTP_SECURE, false),
    smtpUser: process.env.SMTP_USER || undefined,
    smtpPassword: process.env.SMTP_PASSWORD || undefined,
  };
}
