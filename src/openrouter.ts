import type { DigestConfig, ItemCost, LinkedArticle, RankedPost } from "./types";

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
  };
};

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function estimateCost(config: DigestConfig, inputTokens: number, outputTokens: number): number {
  return (
    (inputTokens / 1_000_000) * config.inputCostPerMillion +
    (outputTokens / 1_000_000) * config.outputCostPerMillion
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
  const summary = compactText(sourceText, 220);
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
      model: `${config.openRouterModel}:fallback`,
      inputTokens,
      outputTokens,
      estimatedUsd: 0,
      usedFallback: true,
    },
  };
}

function extractJson(content: string): { title?: string; summary?: string; whyItMatters?: string } | undefined {
  const cleaned = content
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as { title?: string; summary?: string; whyItMatters?: string };
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) {
      return undefined;
    }

    try {
      return JSON.parse(cleaned.slice(start, end + 1)) as {
        title?: string;
        summary?: string;
        whyItMatters?: string;
      };
    } catch {
      return undefined;
    }
  }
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
      model: config.openRouterModel,
      messages: [
        {
          role: "system",
          content:
            "You write concise daily intelligence briefs. Return strict JSON with keys title, summary, whyItMatters. Keep summary under 40 words and whyItMatters under 45 words.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.2,
      max_tokens: 260,
    }),
  });

  if (!response.ok) {
    return fallbackSummary(post, article, config);
  }

  const data = (await response.json()) as OpenRouterResponse;
  const content = data.choices?.[0]?.message?.content || "";
  const parsed = extractJson(content);
  const fallback = fallbackSummary(post, article, config);
  const title = parsed?.title?.trim() || fallback.title;
  const summary = parsed?.summary?.trim() || compactText(content, 220) || fallback.summary;
  const whyItMatters = parsed?.whyItMatters?.trim() || fallback.whyItMatters;
  const inputTokens = data.usage?.prompt_tokens ?? estimateTokens(prompt);
  const outputTokens = data.usage?.completion_tokens ?? estimateTokens(content);

  return {
    title,
    summary,
    whyItMatters,
    cost: {
      model: config.openRouterModel,
      inputTokens,
      outputTokens,
      estimatedUsd: estimateCost(config, inputTokens, outputTokens),
      usedFallback: false,
    },
  };
}
