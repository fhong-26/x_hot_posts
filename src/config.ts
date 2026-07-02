import "dotenv/config";

import type { DigestConfig } from "./types";

const DEFAULT_TOPICS = [
  "AI agents",
  "open source LLMs",
  "startup infrastructure",
  "developer tools",
];

const DEFAULT_HANDLES = ["karpathy", "sama", "OpenAI"];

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

  return {
    demoMode: parseBoolean(process.env.DIGEST_DEMO_MODE, true),
    timezone: process.env.DIGEST_TIMEZONE || "Europe/Paris",
    itemCount: Math.max(1, Math.floor(parseNumber(process.env.DIGEST_ITEM_COUNT, 8))),
    topics,
    handles,
    language: process.env.DIGEST_LANGUAGE || "en",
    maxResultsPerQuery: Math.min(
      100,
      Math.max(10, Math.floor(parseNumber(process.env.DIGEST_MAX_RESULTS_PER_QUERY, 25))),
    ),
    minLikes: Math.max(0, Math.floor(parseNumber(process.env.DIGEST_MIN_LIKES, 0))),
    fetchArticles: parseBoolean(process.env.DIGEST_FETCH_ARTICLES, true),
    outputDir: process.env.DIGEST_OUTPUT_DIR || "data/digests",
    xBearerToken: process.env.X_BEARER_TOKEN || undefined,
    openRouterApiKey: process.env.OPENROUTER_API_KEY || undefined,
    openRouterModel: process.env.OPENROUTER_MODEL || "z-ai/glm-5.2",
    openRouterSiteUrl: process.env.OPENROUTER_SITE_URL || undefined,
    openRouterAppName: process.env.OPENROUTER_APP_NAME || "X Daily Hot Posts",
    inputCostPerMillion: parseNumber(process.env.OPENROUTER_INPUT_COST_PER_MILLION, 0.93),
    outputCostPerMillion: parseNumber(process.env.OPENROUTER_OUTPUT_COST_PER_MILLION, 3.0),
  };
}
