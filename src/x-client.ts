import type {
  CollectionResult,
  DigestConfig,
  PublicMetrics,
  SearchTrace,
  SourceAuthor,
  SourceLink,
  SourcePost,
} from "./types";

type XUser = {
  id: string;
  username?: string;
  name?: string;
};

type XUrlEntity = {
  url: string;
  expanded_url?: string;
  unwound_url?: string;
  display_url?: string;
  title?: string;
  description?: string;
};

type XPost = {
  id: string;
  text: string;
  created_at?: string;
  author_id?: string;
  public_metrics?: PublicMetrics;
  referenced_tweets?: Array<{
    type: "retweeted" | "quoted" | "replied_to";
    id: string;
  }>;
  entities?: {
    urls?: XUrlEntity[];
  };
};

type XSearchResponse = {
  data?: XPost[];
  includes?: {
    users?: XUser[];
  };
  meta?: {
    result_count?: number;
  };
  errors?: Array<{ title?: string; detail?: string }>;
};

type BuiltQuery = {
  label: string;
  topic?: string;
  query: string;
  url: string;
  readableUrl: string;
};

function getLookbackStart(config: DigestConfig): Date {
  return new Date(Date.now() - config.digestLookbackDays * 24 * 60 * 60 * 1000);
}

function quoteTerm(term: string): string {
  return /\s/.test(term) ? `"${term.replaceAll('"', '\\"')}"` : term;
}

export function buildSearchQueries(config: DigestConfig): BuiltQuery[] {
  const queries: BuiltQuery[] = [];
  const startTime = getLookbackStart(config);
  const primaryPostFilters = `lang:${config.language} -is:retweet -is:reply`;

  for (const topic of config.topics) {
    const query = `${quoteTerm(topic)} ${primaryPostFilters}`;
    const url = buildRecentSearchUrl(query, config.maxResultsPerQuery, startTime);
    const readableUrl = buildReadableSearchUrl(query, startTime);
    queries.push({ label: `topic:${topic}`, topic, query, url, readableUrl });
  }

  for (const handle of config.handles) {
    const query = `from:${handle} ${primaryPostFilters}`;
    const url = buildRecentSearchUrl(query, config.maxResultsPerQuery, startTime);
    const readableUrl = buildReadableSearchUrl(query, startTime);
    queries.push({ label: `people:${handle}`, query, url, readableUrl });
  }

  return queries;
}

function formatSearchDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function buildReadableSearchUrl(query: string, startTime: Date): string {
  const params = new URLSearchParams({
    q: `${query} since:${formatSearchDate(startTime)}`,
    src: "typed_query",
    f: "live",
  });

  return `https://x.com/search?${params.toString()}`;
}

function buildRecentSearchUrl(query: string, maxResults: number, startTime: Date): string {
  const params = new URLSearchParams({
    query,
    start_time: startTime.toISOString().replace(/\.\d{3}Z$/, "Z"),
    max_results: String(maxResults),
    "tweet.fields": "created_at,author_id,public_metrics,entities,context_annotations,referenced_tweets",
    expansions: "author_id",
    "user.fields": "username,name,verified,public_metrics",
  });

  return `https://api.x.com/2/tweets/search/recent?${params.toString()}`;
}

function mapLinks(post: XPost): SourceLink[] {
  return (post.entities?.urls ?? []).map((link) => ({
    url: link.url,
    expandedUrl: link.unwound_url || link.expanded_url || link.url,
    displayUrl: link.display_url,
    title: link.title,
    description: link.description,
  }));
}

function mapAuthor(post: XPost, usersById: Map<string, XUser>): SourceAuthor {
  const author = post.author_id ? usersById.get(post.author_id) : undefined;
  return {
    id: post.author_id || "unknown",
    username: author?.username || "unknown",
    name: author?.name || author?.username || "Unknown",
  };
}

function isReplyPost(post: XPost): boolean {
  return post.referenced_tweets?.some((reference) => reference.type === "replied_to") ?? false;
}

function mergePost(existing: SourcePost, incoming: SourcePost): SourcePost {
  return {
    ...existing,
    matchedQueryLabels: Array.from(new Set([...existing.matchedQueryLabels, ...incoming.matchedQueryLabels])),
    matchedTopics: Array.from(new Set([...existing.matchedTopics, ...incoming.matchedTopics])),
    sourceSearchUrls: Array.from(new Set([...existing.sourceSearchUrls, ...incoming.sourceSearchUrls])),
  };
}

export async function collectXPosts(config: DigestConfig): Promise<CollectionResult> {
  if (!config.xBearerToken) {
    throw new Error("X_BEARER_TOKEN is required when DIGEST_DEMO_MODE=false.");
  }

  const postsById = new Map<string, SourcePost>();
  const searchQueries: SearchTrace[] = [];
  const returnedPostIds = new Set<string>();

  for (const builtQuery of buildSearchQueries(config)) {
    const response = await fetch(builtQuery.url, {
      headers: {
        Authorization: `Bearer ${config.xBearerToken}`,
        "User-Agent": "x-daily-hot-posts/0.1",
      },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`X search failed for ${builtQuery.label}: ${response.status} ${body.slice(0, 400)}`);
    }

    const payload = (await response.json()) as XSearchResponse;
    const usersById = new Map((payload.includes?.users ?? []).map((user) => [user.id, user]));
    const resultCount = payload.meta?.result_count ?? payload.data?.length ?? 0;

    searchQueries.push({
      label: builtQuery.label,
      query: builtQuery.query,
      url: builtQuery.url,
      readableUrl: builtQuery.readableUrl,
      resultCount,
    });

    for (const rawPost of payload.data ?? []) {
      returnedPostIds.add(rawPost.id);
      if (isReplyPost(rawPost)) {
        continue;
      }

      const metrics = rawPost.public_metrics ?? {};
      if ((metrics.like_count ?? 0) < config.minLikes) {
        continue;
      }

      const author = mapAuthor(rawPost, usersById);
      const post: SourcePost = {
        id: rawPost.id,
        text: rawPost.text,
        createdAt: rawPost.created_at ?? new Date().toISOString(),
        author,
        metrics,
        xUrl: `https://x.com/${author.username}/status/${rawPost.id}`,
        links: mapLinks(rawPost),
        matchedQueryLabels: [builtQuery.label],
        matchedTopics: builtQuery.topic ? [builtQuery.topic] : [],
        sourceSearchUrls: [builtQuery.readableUrl],
      };

      const existing = postsById.get(post.id);
      postsById.set(post.id, existing ? mergePost(existing, post) : post);
    }
  }

  return {
    posts: Array.from(postsById.values()),
    searchQueries,
    uniqueReturnedPostIds: Array.from(returnedPostIds),
  };
}
