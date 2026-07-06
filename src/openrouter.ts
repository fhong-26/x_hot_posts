import { getItemContentType } from "./content-type";
import type { DailySynthesis, DigestConfig, DigestItem, ItemCost, LinkedArticle, RankedPost } from "./types";

type SummaryResult = {
  title: string;
  summary: string;
  whyItMatters: string;
  cost: ItemCost;
};

type OpenRouterResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    cost?: number;
  };
};

type OpenRouterJson = {
  title?: unknown;
  summary?: unknown;
  whyItMatters?: unknown;
  themes?: unknown;
  contradictions?: unknown;
};

const ITEM_SUMMARY_WORD_LIMIT = 52;
const ITEM_SUMMARY_FALLBACK_CHAR_LIMIT = 286;

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function estimateCost(
  inputTokens: number,
  outputTokens: number,
  inputCostPerMillion: number,
  outputCostPerMillion: number,
): number {
  return (
    (inputTokens / 1_000_000) * inputCostPerMillion +
    (outputTokens / 1_000_000) * outputCostPerMillion
  );
}

function compactText(text: string, limit: number): string {
  const compacted = text.replace(/\s+/g, " ").trim();
  if (compacted.length <= limit) {
    return compacted;
  }

  const sliced = compacted.slice(0, limit);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${sliced.slice(0, lastSpace > 80 ? lastSpace : limit).trim()}...`;
}

function fallbackSummary(post: RankedPost, article: LinkedArticle | undefined, config: DigestConfig): SummaryResult {
  const sourceText = article?.excerpt || post.text;
  const inputText = [post.text, article?.text ?? ""].join("\n");
  const summary = compactText(sourceText, ITEM_SUMMARY_FALLBACK_CHAR_LIMIT);
  const title = article?.title || post.links[0]?.title || `${post.author.name} on ${post.matchedTopics[0] || "X"}`;
  const metrics = post.scoreBreakdown.metrics;
  const whyItMatters = [
    `Engagement is unusually high for the collection window`,
    `with ${metrics.like_count} likes, ${metrics.retweet_count} reposts, ${metrics.quote_count} quotes, and ${metrics.bookmark_count} bookmarks.`,
  ].join(" ");
  const inputTokens = estimateTokens(inputText);
  const outputTokens = estimateTokens(summary + whyItMatters + title);

  return {
    title,
    summary,
    whyItMatters,
    cost: {
      model: `${config.openRouterSummaryModel}:fallback`,
      inputTokens,
      outputTokens,
      estimatedUsd: 0,
      usedFallback: true,
    },
  };
}

function fallbackSynthesis(items: DigestItem[], config: DigestConfig): DailySynthesis {
  const topTopics = Array.from(new Set(items.flatMap((item) => item.matchedTopics))).slice(0, 3);
  const themes = topTopics.length > 0 ? topTopics : items.slice(0, 3).map((item) => item.title);
  const summary =
    items.length > 0
      ? `Across the chosen posts, the strongest signal is a cluster of high-engagement updates around ${themes.join(", ")}. Together they show where builders and researchers are focusing attention, with source links preserved so each item can be checked in context.`
      : "No selected posts were available for a unified synthesis.";
  const contradictions =
    items.length > 1
      ? ["High engagement does not always mean broad consensus; compare saves, quotes, and replies before acting."]
      : ["Not enough items to identify meaningful tensions today."];
  const whyItMatters =
    items.length > 0
      ? "Today's strongest X signals point to topics worth tracking, with source links and costs preserved for review."
      : "No ranked items were available for today's synthesis.";
  const inputText = items.map((item) => `${item.title}\n${item.summary}\n${item.whyItMatters}`).join("\n\n");
  const outputText = [summary, ...themes, ...contradictions, whyItMatters].join("\n");

  return {
    summary,
    themes,
    contradictions,
    whyItMatters,
    cost: {
      model: `${config.openRouterSynthesisModel}:fallback`,
      inputTokens: estimateTokens(inputText || "empty digest"),
      outputTokens: estimateTokens(outputText),
      estimatedUsd: 0,
      usedFallback: true,
    },
  };
}

function extractJson(content: string): OpenRouterJson | undefined {
  const cleaned = content
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as OpenRouterJson;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) {
      return undefined;
    }

    try {
      return JSON.parse(cleaned.slice(start, end + 1)) as OpenRouterJson;
    } catch {
      return undefined;
    }
  }
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value.trim() : undefined;
}

function stringList(value: unknown, fallback: string[], limit: number): string[] {
  const list = Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean)
    : [];
  return (list.length > 0 ? list : fallback).slice(0, limit);
}

export async function summarizeItem(
  post: RankedPost,
  article: LinkedArticle | undefined,
  config: DigestConfig,
): Promise<SummaryResult> {
  if (!config.openRouterApiKey) {
    return fallbackSummary(post, article, config);
  }

  const articleText = compactText(article?.text || article?.excerpt || "", 8_000);
  const prompt = [
    `Post author: ${post.author.name} (@${post.author.username})`,
    `Post URL: ${post.xUrl}`,
    `Post text: ${post.text}`,
    `Matched topics: ${post.matchedTopics.join(", ") || "none"}`,
    `Popularity score: ${post.score.toFixed(3)}`,
    `Metrics: ${JSON.stringify(post.scoreBreakdown.metrics)}`,
    `Article URL: ${article?.url || "none"}`,
    `Article title: ${article?.title || "none"}`,
    `Article excerpt: ${articleText || "none"}`,
  ].join("\n\n");

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.openRouterApiKey}`,
      "Content-Type": "application/json",
      ...(config.openRouterSiteUrl ? { "HTTP-Referer": config.openRouterSiteUrl } : {}),
      "X-OpenRouter-Title": config.openRouterAppName,
    },
    body: JSON.stringify({
      model: config.openRouterSummaryModel,
      messages: [
        {
          role: "system",
          content:
            `You write concise daily intelligence briefs. Return strict JSON with keys title, summary, whyItMatters. Keep summary under ${ITEM_SUMMARY_WORD_LIMIT} words and whyItMatters under 45 words.`,
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.2,
      max_tokens: 340,
    }),
  });

  if (!response.ok) {
    return fallbackSummary(post, article, config);
  }

  const data = (await response.json()) as OpenRouterResponse;
  const content = data.choices?.[0]?.message?.content || "";
  const parsed = extractJson(content);
  const fallback = fallbackSummary(post, article, config);
  const title = stringValue(parsed?.title) || fallback.title;
  const summary = stringValue(parsed?.summary) || compactText(content, ITEM_SUMMARY_FALLBACK_CHAR_LIMIT) || fallback.summary;
  const whyItMatters = stringValue(parsed?.whyItMatters) || fallback.whyItMatters;
  const inputTokens = data.usage?.prompt_tokens ?? estimateTokens(prompt);
  const outputTokens = data.usage?.completion_tokens ?? estimateTokens(content);

  return {
    title,
    summary,
    whyItMatters,
    cost: {
      model: config.openRouterSummaryModel,
      inputTokens,
      outputTokens,
      estimatedUsd:
        data.usage?.cost ??
        estimateCost(inputTokens, outputTokens, config.summaryInputCostPerMillion, config.summaryOutputCostPerMillion),
      usedFallback: false,
    },
  };
}

export async function summarizeDigest(items: DigestItem[], config: DigestConfig): Promise<DailySynthesis> {
  const fallback = fallbackSynthesis(items, config);

  if (!config.openRouterApiKey || items.length === 0) {
    return fallback;
  }

  const digestText = items
    .map((item) =>
      [
        `Rank: ${item.rank}`,
        `Type: ${getItemContentType(item) === "long_article" ? "long article" : "short post"}`,
        `Title: ${item.title}`,
        `Author: @${item.author.username}`,
        `Score: ${item.score.toFixed(3)}`,
        `Metrics: ${JSON.stringify(item.metrics)}`,
        `Topics: ${item.matchedTopics.join(", ") || "none"}`,
        `Summary: ${item.summary}`,
        `Why it matters: ${item.whyItMatters}`,
        `X URL: ${item.xUrl}`,
      ].join("\n"),
    )
    .join("\n\n");
  const prompt = compactText(digestText, 16_000);

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.openRouterApiKey}`,
      "Content-Type": "application/json",
      ...(config.openRouterSiteUrl ? { "HTTP-Referer": config.openRouterSiteUrl } : {}),
      "X-OpenRouter-Title": config.openRouterAppName,
    },
    body: JSON.stringify({
      model: config.openRouterSynthesisModel,
      messages: [
        {
          role: "system",
          content:
            "You synthesize a daily X intelligence brief. Return strict JSON with keys summary, themes, contradictions, whyItMatters. The summary must be one unified 70-100 word paragraph connecting all chosen posts; do not summarize items one by one. Use 3 short themes, 1-3 tensions or contradictions, and one concise whyItMatters paragraph.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.2,
      max_tokens: 760,
    }),
  });

  if (!response.ok) {
    return fallback;
  }

  const data = (await response.json()) as OpenRouterResponse;
  const content = data.choices?.[0]?.message?.content || "";
  const parsed = extractJson(content);
  const inputTokens = data.usage?.prompt_tokens ?? estimateTokens(prompt);
  const outputTokens = data.usage?.completion_tokens ?? estimateTokens(content);

  return {
    summary: stringValue(parsed?.summary) || fallback.summary,
    themes: stringList(parsed?.themes, fallback.themes, 3),
    contradictions: stringList(parsed?.contradictions, fallback.contradictions, 3),
    whyItMatters: stringValue(parsed?.whyItMatters) || fallback.whyItMatters,
    cost: {
      model: config.openRouterSynthesisModel,
      inputTokens,
      outputTokens,
      estimatedUsd:
        data.usage?.cost ??
        estimateCost(
          inputTokens,
          outputTokens,
          config.synthesisInputCostPerMillion,
          config.synthesisOutputCostPerMillion,
        ),
      usedFallback: false,
    },
  };
}
