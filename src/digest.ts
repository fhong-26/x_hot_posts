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
  DigestItemContentType,
  ItemCost,
  LinkedArticle,
  RankedPost,
  XCostEstimate,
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

type DigestCandidate = {
  post: RankedPost;
  article: LinkedArticle;
  articleTrace: ArticleFetchTrace;
  contentType: DigestItemContentType;
};

const STORY_STOPWORDS = new Set([
  "about",
  "again",
  "after",
  "also",
  "available",
  "from",
  "globally",
  "here",
  "into",
  "more",
  "near",
  "post",
  "read",
  "series",
  "that",
  "the",
  "this",
  "tomorrow",
  "with",
]);

function demoCollection(config: DigestConfig): CollectionResult {
  const posts = getDemoPosts(config);
  const searchQueries = buildSearchQueries(config).map((query) => ({
    label: query.label,
    query: query.query,
    url: query.url,
    readableUrl: query.readableUrl,
    resultCount: posts.filter((post) => post.matchedQueryLabels.includes(query.label)).length,
  }));

  return { posts, searchQueries, uniqueReturnedPostIds: Array.from(new Set(posts.map((post) => post.id))) };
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

function articleTrace(article: LinkedArticle): ArticleFetchTrace {
  return {
    url: article.url,
    status: article.status,
    title: article.title,
    charCount: article.charCount,
    error: article.error,
  };
}

function classifyCandidate(article: LinkedArticle, config: DigestConfig): DigestItemContentType {
  return article.status === "fetched" && article.charCount >= config.longArticleMinChars
    ? "long_article"
    : "short_post";
}

function authorKey(candidate: DigestCandidate): string {
  return candidate.post.author.username.toLowerCase() || candidate.post.author.id;
}

function storyText(candidate: DigestCandidate): string {
  return [
    candidate.post.text,
    candidate.article.title,
    candidate.post.links[0]?.title,
  ]
    .filter(Boolean)
    .join(" ");
}

function storyTokens(candidate: DigestCandidate): Set<string> {
  const normalized = storyText(candidate)
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^a-z0-9]+/g, " ");

  return new Set(
    normalized
      .split(/\s+/)
      .filter((token) => token.length >= 3 || /^\d+$/.test(token))
      .filter((token) => !STORY_STOPWORDS.has(token)),
  );
}

function hasDuplicateStory(selected: DigestCandidate[], candidate: DigestCandidate): boolean {
  const candidateTokens = storyTokens(candidate);
  if (candidateTokens.size === 0) {
    return false;
  }

  return selected.some((existing) => {
    const existingTokens = storyTokens(existing);
    const overlap = Array.from(candidateTokens).filter((token) => existingTokens.has(token));
    const unionSize = new Set([...candidateTokens, ...existingTokens]).size;
    const overlapRatio = unionSize > 0 ? overlap.length / unionSize : 0;

    return overlap.length >= 3 && overlapRatio >= 0.12;
  });
}

function pickUniqueAuthors(
  candidates: DigestCandidate[],
  limit: number,
  usedAuthors: Set<string>,
  selectedStories: DigestCandidate[],
): DigestCandidate[] {
  const selected: DigestCandidate[] = [];

  for (const candidate of candidates) {
    const key = authorKey(candidate);
    if (usedAuthors.has(key) || hasDuplicateStory(selectedStories, candidate)) {
      continue;
    }

    selected.push(candidate);
    selectedStories.push(candidate);
    usedAuthors.add(key);

    if (selected.length >= limit) {
      break;
    }
  }

  return selected;
}

function selectDigestCandidates(candidates: DigestCandidate[], config: DigestConfig): DigestCandidate[] {
  const usedAuthors = new Set<string>();
  const selectedStories: DigestCandidate[] = [];
  const longArticles = candidates.filter((candidate) => candidate.contentType === "long_article");
  const shortPosts = candidates.filter((candidate) => candidate.contentType === "short_post");

  return [
    ...pickUniqueAuthors(longArticles, config.longArticleCount, usedAuthors, selectedStories),
    ...pickUniqueAuthors(shortPosts, config.shortPostCount, usedAuthors, selectedStories),
  ];
}

function candidateLimit(config: DigestConfig): number {
  return Math.max(config.itemCount * 5, config.itemCount);
}

function estimateXCost(collection: CollectionResult, config: DigestConfig): XCostEstimate {
  const rawReturnedPosts = collection.searchQueries.reduce((sum, query) => sum + query.resultCount, 0);
  const uniqueReturnedPosts = collection.uniqueReturnedPostIds.length;

  return {
    label: "Estimated X API cost",
    postReadUnitCostUsd: config.xPostReadCostUsd,
    rawReturnedPosts,
    uniqueReturnedPosts,
    estimatedPostReadUsd: rawReturnedPosts * config.xPostReadCostUsd,
    note: "Estimate only. Official usage and credit balance are tracked in X Developer Console.",
  };
}

export async function generateDigest(config: DigestConfig = loadConfig()): Promise<Digest> {
  const generatedAt = new Date();
  const collection = config.demoMode ? demoCollection(config) : await collectXPosts(config);
  const ranked = rankPosts(collection.posts, candidateLimit(config), generatedAt);
  const articleFetches: ArticleFetchTrace[] = [];
  const candidates: DigestCandidate[] = [];
  const items: DigestItem[] = [];

  for (let index = 0; index < ranked.length; index += 1) {
    const post = ranked[index];
    const firstLink = post.links[0];
    const article = await fetchArticleForRankedPost(config, firstLink?.expandedUrl, firstLink);
    const trace = articleTrace(article);
    articleFetches.push(trace);
    candidates.push({
      post,
      article,
      articleTrace: trace,
      contentType: classifyCandidate(article, config),
    });
  }

  const selectedCandidates = selectDigestCandidates(candidates, config);

  for (let index = 0; index < selectedCandidates.length; index += 1) {
    const candidate = selectedCandidates[index];
    const post = candidate.post;
    const summary = await summarizeItem(post, candidate.article, config);
    const item: DigestItem = {
      rank: index + 1,
      id: post.id,
      contentType: candidate.contentType,
      title: summary.title,
      summary: summary.summary,
      whyItMatters: summary.whyItMatters,
      author: post.author,
      createdAt: post.createdAt,
      xUrl: post.xUrl,
      articleUrl: post.links[0]?.expandedUrl,
      articleTitle: candidate.article.title,
      postText: post.text,
      score: post.score,
      scoreBreakdown: post.scoreBreakdown,
      metrics: post.scoreBreakdown.metrics,
      matchedTopics: post.matchedTopics,
      matchedQueryLabels: post.matchedQueryLabels,
      sourceSearchUrls: post.sourceSearchUrls,
      articleFetch: candidate.articleTrace,
      cost: summary.cost,
    };

    items.push(item);
  }

  const synthesis = await summarizeDigest(items, config);
  const xEstimate = estimateXCost(collection, config);
  const costs = [...items.map((item) => item.cost), synthesis.cost];
  const digest: Digest = {
    schemaVersion: 4,
    generatedAt: generatedAt.toISOString(),
    digestDate: getDateInTimezone(generatedAt, config.timezone),
    timezone: config.timezone,
    config: {
      demoMode: config.demoMode,
      itemCount: config.itemCount,
      digestRunEveryDays: config.digestRunEveryDays,
      digestLookbackDays: config.digestLookbackDays,
      longArticleCount: config.longArticleCount,
      shortPostCount: config.shortPostCount,
      longArticleMinChars: config.longArticleMinChars,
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
      xEstimate,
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
