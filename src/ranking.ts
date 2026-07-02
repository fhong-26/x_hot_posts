import type { PublicMetrics, RankedPost, ScoreBreakdown, SourcePost } from "./types";

function withMetricDefaults(metrics: PublicMetrics): Required<PublicMetrics> {
  return {
    retweet_count: metrics.retweet_count ?? 0,
    reply_count: metrics.reply_count ?? 0,
    like_count: metrics.like_count ?? 0,
    quote_count: metrics.quote_count ?? 0,
    bookmark_count: metrics.bookmark_count ?? 0,
    impression_count: metrics.impression_count ?? 0,
  };
}

export function scorePost(post: SourcePost, now = new Date()): { score: number; breakdown: ScoreBreakdown } {
  const metrics = withMetricDefaults(post.metrics);
  const createdAt = new Date(post.createdAt);
  const ageHours = Math.max(0, (now.getTime() - createdAt.getTime()) / (60 * 60 * 1000));
  const recencyDecay = 1 / (1 + ageHours / 36);

  const weightedEngagement =
    metrics.like_count +
    2 * metrics.retweet_count +
    2.5 * metrics.quote_count +
    1.5 * metrics.reply_count +
    3 * metrics.bookmark_count +
    0.02 * metrics.impression_count;

  const score = Math.log1p(weightedEngagement) * recencyDecay;

  return {
    score,
    breakdown: {
      weightedEngagement,
      recencyDecay,
      ageHours,
      metrics,
    },
  };
}

export function rankPosts(posts: SourcePost[], limit: number, now = new Date()): RankedPost[] {
  const deduped = new Map<string, SourcePost>();

  for (const post of posts) {
    const canonicalUrl = post.links[0]?.expandedUrl;
    const dedupeKey = canonicalUrl ? `url:${canonicalUrl}` : `post:${post.id}`;
    const existing = deduped.get(dedupeKey);

    if (!existing) {
      deduped.set(dedupeKey, post);
      continue;
    }

    existing.matchedQueryLabels = Array.from(
      new Set([...existing.matchedQueryLabels, ...post.matchedQueryLabels]),
    );
    existing.matchedTopics = Array.from(new Set([...existing.matchedTopics, ...post.matchedTopics]));
    existing.sourceSearchUrls = Array.from(new Set([...existing.sourceSearchUrls, ...post.sourceSearchUrls]));
  }

  return Array.from(deduped.values())
    .map((post) => {
      const result = scorePost(post, now);
      return {
        ...post,
        score: result.score,
        scoreBreakdown: result.breakdown,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
