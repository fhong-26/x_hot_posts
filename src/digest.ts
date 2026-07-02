import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { fetchLinkedArticle } from "./articles";
import { loadConfig } from "./config";
import { getDemoArticle, getDemoPosts } from "./demo-data";
import { summarizeDigest, summarizeItem } from "./openrouter";
import { rankPosts } from "./ranking";
import type {
  ArticleFetchTrace,
  CollectionResult,
  Digest,
  DigestConfig,
  DigestItem,
  ItemCost,
  LinkedArticle,
} from "./types";
import { buildSearchQueries, collectXPosts } from "./x-client";

function getDateInTimezone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function totalCost(costs: ItemCost[]): ItemCost {
  const models = Array.from(new Set(costs.map((cost) => cost.model)));

  return {
    model: models.join(" + ") || "none",
    inputTokens: costs.reduce((sum, cost) => sum + cost.inputTokens, 0),
    outputTokens: costs.reduce((sum, cost) => sum + cost.outputTokens, 0),
    estimatedUsd: costs.reduce((sum, cost) => sum + cost.estimatedUsd, 0),
    usedFallback: costs.every((cost) => cost.usedFallback),
  };
}

function demoCollection(config: DigestConfig): CollectionResult {
  const posts = getDemoPosts(config);
  const searchQueries = buildSearchQueries(config).map((query) => ({
    label: query.label,
    query: query.query,
    url: query.url,
    readableUrl: query.readableUrl,
    resultCount: posts.filter((post) => post.matchedQueryLabels.includes(query.label)).length,
  }));

  return { posts, searchQueries };
}

async function fetchArticleForRankedPost(
  config: DigestConfig,
  url: string | undefined,
  link: Parameters<typeof fetchLinkedArticle>[0],
): Promise<LinkedArticle> {
  if (!config.fetchArticles) {
    return {
      url: url || "",
      status: "skipped",
      charCount: 0,
      error: "Article fetching disabled.",
    };
  }

  if (config.demoMode) {
    return getDemoArticle(url);
  }

  return fetchLinkedArticle(link);
}

export async function generateDigest(config: DigestConfig = loadConfig()): Promise<Digest> {
  const generatedAt = new Date();
  const collection = config.demoMode ? demoCollection(config) : await collectXPosts(config);
  const ranked = rankPosts(collection.posts, config.itemCount, generatedAt);
  const articleFetches: ArticleFetchTrace[] = [];
  const items: DigestItem[] = [];

  for (let index = 0; index < ranked.length; index += 1) {
    const post = ranked[index];
    const firstLink = post.links[0];
    const article = await fetchArticleForRankedPost(config, firstLink?.expandedUrl, firstLink);
    articleFetches.push({
      url: article.url,
      status: article.status,
      title: article.title,
      charCount: article.charCount,
      error: article.error,
    });

    const summary = await summarizeItem(post, article, config);
    const item: DigestItem = {
      rank: index + 1,
      id: post.id,
      title: summary.title,
      summary: summary.summary,
      whyItMatters: summary.whyItMatters,
      author: post.author,
      createdAt: post.createdAt,
      xUrl: post.xUrl,
      articleUrl: firstLink?.expandedUrl,
      articleTitle: article.title,
      postText: post.text,
      score: post.score,
      scoreBreakdown: post.scoreBreakdown,
      metrics: post.scoreBreakdown.metrics,
      matchedTopics: post.matchedTopics,
      matchedQueryLabels: post.matchedQueryLabels,
      sourceSearchUrls: post.sourceSearchUrls,
      articleFetch: articleFetches.at(-1),
      cost: summary.cost,
    };

    items.push(item);
  }

  const synthesis = await summarizeDigest(items, config);
  const costs = [...items.map((item) => item.cost), synthesis.cost];
  const digest: Digest = {
    schemaVersion: 1,
    generatedAt: generatedAt.toISOString(),
    digestDate: getDateInTimezone(generatedAt, config.timezone),
    timezone: config.timezone,
    config: {
      demoMode: config.demoMode,
      itemCount: config.itemCount,
      topics: config.topics,
      handles: config.handles,
      language: config.language,
      summaryModel: config.openRouterSummaryModel,
      synthesisModel: config.openRouterSynthesisModel,
    },
    synthesis,
    items,
    trace: {
      searchedTopics: config.topics,
      searchedPeople: config.handles,
      searchQueries: collection.searchQueries,
      articleFetches,
    },
    costs: {
      total: totalCost(costs),
      synthesis: synthesis.cost,
      perItem: items.map((item) => ({
        id: item.id,
        title: item.title,
        cost: item.cost,
      })),
    },
  };

  await writeDigestFiles(digest, config);

  return digest;
}

async function writeDigestFiles(digest: Digest, config: DigestConfig): Promise<void> {
  await mkdir(config.outputDir, { recursive: true });
  await mkdir("public/digests", { recursive: true });

  const dailyPath = path.join(config.outputDir, `${digest.digestDate}.json`);
  const latestPath = path.join(config.outputDir, "latest.json");
  const publicLatestPath = path.join("public", "digests", "latest.json");
  const body = `${JSON.stringify(digest, null, 2)}\n`;

  await writeFile(dailyPath, body, "utf8");
  await writeFile(latestPath, body, "utf8");
  await writeFile(publicLatestPath, body, "utf8");
}
