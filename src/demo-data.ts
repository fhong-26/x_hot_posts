import type { DigestConfig, LinkedArticle, SourcePost } from "./types";

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

export function getDemoPosts(config: DigestConfig): SourcePost[] {
  const topicA = config.topics[0] ?? "AI agents";
  const topicB = config.topics[1] ?? "open source LLMs";
  const topicC = config.topics[2] ?? "developer tools";

  return [
    {
      id: "demo-1001",
      text: `A small team shipped an ${topicA} workflow that turns noisy product feedback into prioritized engineering tasks. The interesting bit is the audit log: every recommendation links back to the original customer quote.`,
      createdAt: hoursAgo(2),
      author: { id: "demo-user-1", username: "signal_builder", name: "Signal Builder" },
      metrics: {
        like_count: 1820,
        retweet_count: 288,
        reply_count: 91,
        quote_count: 74,
        bookmark_count: 410,
        impression_count: 188000,
      },
      xUrl: "https://x.com/signal_builder/status/demo-1001",
      links: [
        {
          url: "https://example.com/agent-feedback-audit",
          expandedUrl: "https://example.com/agent-feedback-audit",
          displayUrl: "example.com/agent-feedback-audit",
          title: "Auditable Agents For Product Feedback",
        },
      ],
      matchedQueryLabels: [`topic:${topicA}`],
      matchedTopics: [topicA],
      sourceSearchUrls: ["https://api.x.com/2/tweets/search/recent?query=demo-agent-feedback"],
    },
    {
      id: "demo-1002",
      text: `The quiet unlock for ${topicB}: cheap long-context models make daily research products affordable enough for solo builders. Less magic, more instrumentation.`,
      createdAt: hoursAgo(5),
      author: { id: "demo-user-2", username: "infra_notes", name: "Infra Notes" },
      metrics: {
        like_count: 970,
        retweet_count: 140,
        reply_count: 55,
        quote_count: 41,
        bookmark_count: 390,
        impression_count: 92000,
      },
      xUrl: "https://x.com/infra_notes/status/demo-1002",
      links: [
        {
          url: "https://example.com/cheap-long-context",
          expandedUrl: "https://example.com/cheap-long-context",
          displayUrl: "example.com/cheap-long-context",
          title: "Long Context Costs For Daily Research Apps",
        },
      ],
      matchedQueryLabels: [`topic:${topicB}`],
      matchedTopics: [topicB],
      sourceSearchUrls: ["https://api.x.com/2/tweets/search/recent?query=demo-long-context"],
    },
    {
      id: "demo-1003",
      text: `A new ${topicC} pattern I like: every AI-generated brief includes the exact URLs searched, skipped items, token usage, and estimated cost. Trust grows when the machinery is visible.`,
      createdAt: hoursAgo(7),
      author: { id: "demo-user-3", username: "trace_first", name: "Trace First" },
      metrics: {
        like_count: 741,
        retweet_count: 99,
        reply_count: 38,
        quote_count: 32,
        bookmark_count: 221,
        impression_count: 67000,
      },
      xUrl: "https://x.com/trace_first/status/demo-1003",
      links: [],
      matchedQueryLabels: [`topic:${topicC}`],
      matchedTopics: [topicC],
      sourceSearchUrls: ["https://api.x.com/2/tweets/search/recent?query=demo-traceability"],
    },
    {
      id: "demo-1004",
      text: "Teams are discovering that the best daily digest is not the longest one. It is the one that tells you why five things matter and lets you inspect the source trail.",
      createdAt: hoursAgo(12),
      author: { id: "demo-user-4", username: "daily_signal", name: "Daily Signal" },
      metrics: {
        like_count: 620,
        retweet_count: 84,
        reply_count: 27,
        quote_count: 18,
        bookmark_count: 156,
        impression_count: 51000,
      },
      xUrl: "https://x.com/daily_signal/status/demo-1004",
      links: [
        {
          url: "https://example.com/source-trail-digests",
          expandedUrl: "https://example.com/source-trail-digests",
          displayUrl: "example.com/source-trail-digests",
          title: "Source Trails In Daily Digests",
        },
      ],
      matchedQueryLabels: [`people:${config.handles[0] ?? "tracked-person"}`],
      matchedTopics: [],
      sourceSearchUrls: ["https://api.x.com/2/tweets/search/recent?query=demo-source-trail"],
    },
    {
      id: "demo-1005",
      text: "A founder shared a neat launch metric: daily brief readers who click through to primary sources retain much better than readers who only consume summaries.",
      createdAt: hoursAgo(20),
      author: { id: "demo-user-5", username: "founder_metrics", name: "Founder Metrics" },
      metrics: {
        like_count: 498,
        retweet_count: 62,
        reply_count: 33,
        quote_count: 11,
        bookmark_count: 119,
        impression_count: 43000,
      },
      xUrl: "https://x.com/founder_metrics/status/demo-1005",
      links: [],
      matchedQueryLabels: [`people:${config.handles[1] ?? "tracked-person"}`],
      matchedTopics: [],
      sourceSearchUrls: ["https://api.x.com/2/tweets/search/recent?query=demo-founder-metrics"],
    },
  ];
}

export function getDemoArticle(url: string | undefined): LinkedArticle {
  if (!url) {
    return {
      url: "",
      status: "skipped",
      charCount: 0,
      error: "No linked article on this post.",
    };
  }

  const title = url.includes("long-context")
    ? "Long Context Costs For Daily Research Apps"
    : url.includes("source-trail")
      ? "Source Trails In Daily Digests"
      : "Auditable Agents For Product Feedback";

  const text = [
    `${title}.`,
    "The article argues that AI summaries become more trustworthy when the system exposes the exact source trail, ranking logic, and cost profile behind each recommendation.",
    "It recommends collecting fewer but higher quality items, preserving source URLs, and treating cost as a product metric rather than an internal implementation detail.",
    "The strongest examples combine public engagement signals with user-defined topics so the final brief reflects both broad relevance and personal taste.",
  ].join(" ");
  const isLongArticle = url.includes("agent-feedback") || url.includes("long-context");
  const body = isLongArticle
    ? [
        text,
        "The longer version walks through the workflow design, from noisy source collection to ranking, summarization, and human review.",
        "It spends extra time on practical safeguards: source links stay visible, raw content is not redistributed, repeated authors are capped, and every recommendation carries enough context for a reader to decide whether to click through.",
        "The article also compares several product choices, including shorter digest cadence, cheaper models for repetitive summaries, and stronger models for final synthesis.",
        "A recurring lesson is that the digest should not simply mirror the loudest account. Diversity across authors gives the reader a broader view of what is happening in the topic space.",
      ].join(" ").repeat(3)
    : text;

  return {
    url,
    status: "fetched",
    title,
    charCount: body.length,
    excerpt: body.slice(0, 600),
    text: body,
  };
}
