export type PublicMetrics = {
  retweet_count?: number;
  reply_count?: number;
  like_count?: number;
  quote_count?: number;
  bookmark_count?: number;
  impression_count?: number;
};

export type DigestConfig = {
  demoMode: boolean;
  timezone: string;
  itemCount: number;
  digestRunEveryDays: number;
  digestLookbackDays: number;
  longArticleCount: number;
  shortPostCount: number;
  longArticleMinChars: number;
  topics: string[];
  handles: string[];
  language: string;
  maxResultsPerQuery: number;
  minLikes: number;
  fetchArticles: boolean;
  outputDir: string;
  xBearerToken?: string;
  xPostReadCostUsd: number;
  openRouterApiKey?: string;
  openRouterSummaryModel: string;
  openRouterSynthesisModel: string;
  openRouterSiteUrl?: string;
  openRouterAppName: string;
  summaryInputCostPerMillion: number;
  summaryOutputCostPerMillion: number;
  synthesisInputCostPerMillion: number;
  synthesisOutputCostPerMillion: number;
  emailEnabled: boolean;
  emailFrom?: string;
  emailTo: string[];
  emailSubjectPrefix: string;
  smtpHost?: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser?: string;
  smtpPassword?: string;
};

export type SourceLink = {
  url: string;
  expandedUrl: string;
  displayUrl?: string;
  title?: string;
  description?: string;
};

export type SourceAuthor = {
  id: string;
  username: string;
  name: string;
};

export type SourcePost = {
  id: string;
  text: string;
  createdAt: string;
  author: SourceAuthor;
  metrics: PublicMetrics;
  xUrl: string;
  links: SourceLink[];
  matchedQueryLabels: string[];
  matchedTopics: string[];
  sourceSearchUrls: string[];
};

export type SearchTrace = {
  label: string;
  query: string;
  url: string;
  readableUrl: string;
  resultCount: number;
};

export type CollectionResult = {
  posts: SourcePost[];
  searchQueries: SearchTrace[];
  uniqueReturnedPostIds: string[];
};

export type ArticleFetchTrace = {
  url: string;
  status: "fetched" | "skipped" | "failed";
  title?: string;
  charCount: number;
  error?: string;
};

export type LinkedArticle = ArticleFetchTrace & {
  excerpt?: string;
  text?: string;
};

export type ScoreBreakdown = {
  weightedEngagement: number;
  recencyDecay: number;
  ageHours: number;
  metrics: Required<PublicMetrics>;
};

export type RankedPost = SourcePost & {
  score: number;
  scoreBreakdown: ScoreBreakdown;
};

export type ItemCost = {
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedUsd: number;
  usedFallback: boolean;
};

export type DigestItemContentType = "long_article" | "short_post";

export type DigestItem = {
  rank: number;
  id: string;
  contentType?: DigestItemContentType;
  title: string;
  summary: string;
  whyItMatters: string;
  author: SourceAuthor;
  createdAt: string;
  xUrl: string;
  articleUrl?: string;
  articleTitle?: string;
  postText: string;
  score: number;
  scoreBreakdown: ScoreBreakdown;
  metrics: Required<PublicMetrics>;
  matchedTopics: string[];
  matchedQueryLabels: string[];
  sourceSearchUrls: string[];
  articleFetch?: ArticleFetchTrace;
  cost: ItemCost;
};

export type DailySynthesis = {
  summary?: string;
  themes: string[];
  contradictions: string[];
  whyItMatters: string;
  cost: ItemCost;
};

export type DigestCosts = {
  total: ItemCost;
  synthesis?: ItemCost;
  xEstimate?: XCostEstimate;
  perItem: Array<{
    id: string;
    title: string;
    cost: ItemCost;
  }>;
};

export type XCostEstimate = {
  label: string;
  postReadUnitCostUsd: number;
  rawReturnedPosts: number;
  uniqueReturnedPosts: number;
  estimatedPostReadUsd: number;
  note: string;
};

export type DigestTrace = {
  searchedTopics: string[];
  searchedPeople: string[];
  searchQueries: SearchTrace[];
  articleFetches: ArticleFetchTrace[];
};

export type Digest = {
  schemaVersion: 1 | 2 | 3 | 4;
  generatedAt: string;
  digestDate: string;
  timezone: string;
  config: {
    demoMode: boolean;
    itemCount: number;
    digestRunEveryDays?: number;
    digestLookbackDays?: number;
    longArticleCount: number;
    shortPostCount: number;
    longArticleMinChars: number;
    topics: string[];
    handles: string[];
    language: string;
    model?: string;
    summaryModel: string;
    synthesisModel: string;
  };
  synthesis?: DailySynthesis;
  items: DigestItem[];
  trace: DigestTrace;
  costs: DigestCosts;
};
