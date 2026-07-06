import { Activity, Clock, Coins, ExternalLink, FileText, LinkIcon, Search, Sparkles, Users } from "lucide-react";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { getItemContentType, getItemContentTypeLabel } from "@/src/content-type";
import type { Digest, DigestItem } from "@/src/types";

export const dynamic = "force-dynamic";

async function readLatestDigest(): Promise<Digest | undefined> {
  const candidates = [
    path.join(process.cwd(), "data", "digests", "latest.json"),
    path.join(process.cwd(), "public", "digests", "latest.json"),
  ];

  for (const candidate of candidates) {
    try {
      const body = await readFile(candidate, "utf8");
      return JSON.parse(body) as Digest;
    } catch {
      // Try the next location.
    }
  }

  return undefined;
}

function formatUsd(value: number): string {
  return `$${value.toFixed(value > 0.01 ? 4 : 6)}`;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en", { notation: value >= 10_000 ? "compact" : "standard" }).format(value);
}

function metricLine(item: DigestItem): string {
  const metrics = item.metrics;
  return [
    `${formatNumber(metrics.like_count)} likes`,
    `${formatNumber(metrics.retweet_count)} reposts`,
    `${formatNumber(metrics.quote_count)} quotes`,
    `${formatNumber(metrics.bookmark_count)} saves`,
  ].join(" · ");
}

function contentTypeLabel(item: DigestItem): string {
  return getItemContentTypeLabel(item);
}

function contentTypeClass(item: DigestItem): string {
  return getItemContentType(item) === "long_article" ? "long_article" : "short_post";
}

export default async function Home() {
  const digest = await readLatestDigest();

  if (!digest) {
    return (
      <main className="page">
        <section className="empty">
          <p className="eyebrow">X Daily Hot Posts</p>
          <h1>No digest yet</h1>
          <p>Run `npm run digest:generate` to create the first local digest.</p>
        </section>
      </main>
    );
  }

  const summaryModel = digest.config.summaryModel ?? digest.config.model ?? "unknown model";
  const synthesisModel = digest.config.synthesisModel ?? "none";
  const longArticleCount = digest.items.filter((item) => getItemContentType(item) === "long_article").length;
  const shortPostCount = digest.items.length - longArticleCount;
  const synthesisSummary = digest.synthesis?.summary ?? digest.synthesis?.whyItMatters;

  return (
    <main className="page">
      <header className="topbar">
        <div>
          <p className="eyebrow">Daily X Signal Brief</p>
          <h1>{digest.digestDate}</h1>
        </div>
        <div className="statusPills">
          <span>{digest.timezone}</span>
          <span>{digest.config.demoMode ? "Demo data" : "Live X data"}</span>
          <span>Summary: {summaryModel}</span>
          <span>Synthesis: {synthesisModel}</span>
        </div>
      </header>

      <section className="summaryGrid" aria-label="Run summary">
        <div className="metricPanel">
          <Coins aria-hidden="true" />
          <div>
            <span>Estimated LLM Cost</span>
            <strong>{formatUsd(digest.costs.total.estimatedUsd)}</strong>
          </div>
        </div>
        <div className="metricPanel">
          <Coins aria-hidden="true" />
          <div>
            <span>Estimated X Cost</span>
            <strong>{formatUsd(digest.costs.xEstimate?.estimatedPostReadUsd ?? 0)}</strong>
          </div>
        </div>
        <div className="metricPanel">
          <Activity aria-hidden="true" />
          <div>
            <span>Tokens</span>
            <strong>
              {formatNumber(digest.costs.total.inputTokens)} in / {formatNumber(digest.costs.total.outputTokens)} out
            </strong>
          </div>
        </div>
        <div className="metricPanel">
          <Search aria-hidden="true" />
          <div>
            <span>Searches</span>
            <strong>{digest.trace.searchQueries.length}</strong>
          </div>
        </div>
        <div className="metricPanel">
          <FileText aria-hidden="true" />
          <div>
            <span>Digest Mix</span>
            <strong>
              {longArticleCount} long / {shortPostCount} posts
            </strong>
          </div>
        </div>
        <div className="metricPanel">
          <LinkIcon aria-hidden="true" />
          <div>
            <span>Article Fetches</span>
            <strong>{digest.trace.articleFetches.length}</strong>
          </div>
        </div>
      </section>

      {digest.synthesis ? (
        <section className="synthesisPanel" aria-label="Daily synthesis">
          <div className="synthesisHeader">
            <div>
              <p className="eyebrow">Today&apos;s Synthesis</p>
              <h2>
                <Sparkles aria-hidden="true" size={20} />
                Unified Summary, Themes, and Tensions
              </h2>
            </div>
            <span className="costChip">{formatUsd(digest.synthesis.cost.estimatedUsd)}</span>
          </div>
          {synthesisSummary ? <p>{synthesisSummary}</p> : null}
          {digest.synthesis.summary ? (
            <p className="synthesisWhy">
              <strong>Why it matters:</strong> {digest.synthesis.whyItMatters}
            </p>
          ) : null}
          <div className="synthesisColumns">
            <div>
              <h3>Themes</h3>
              <div className="tagRow">
                {digest.synthesis.themes.map((theme) => (
                  <span key={theme}>{theme}</span>
                ))}
              </div>
            </div>
            <div>
              <h3>Tensions</h3>
              <ul>
                {digest.synthesis.contradictions.map((contradiction) => (
                  <li key={contradiction}>{contradiction}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      <section className="contentLayout">
        <div className="itemsList">
          {digest.items.map((item) => (
            <article className="digestItem" key={item.id}>
              <div className="rank">#{item.rank}</div>
              <div className="itemBody">
                <div className="itemHeader">
                  <div>
                    <a className="itemTitle" href={item.xUrl} rel="noreferrer" target="_blank">
                      {item.title}
                      <ExternalLink aria-hidden="true" size={18} />
                    </a>
                    <p className="byline">
                      @{item.author.username} · score {item.score.toFixed(2)} · {metricLine(item)}
                    </p>
                  </div>
                  <span className="costChip">{formatUsd(item.cost.estimatedUsd)}</span>
                </div>
                <span className={`contentTypeChip ${contentTypeClass(item)}`}>{contentTypeLabel(item)}</span>
                <p className="summary">{item.summary}</p>
                <p className="why">{item.whyItMatters}</p>
                <div className="tagRow">
                  {item.matchedQueryLabels.map((label) => (
                    <span key={label}>{label}</span>
                  ))}
                </div>
                <div className="sourceBlock">
                  <p>{item.postText}</p>
                  {item.articleUrl ? (
                    <a href={item.articleUrl} rel="noreferrer" target="_blank">
                      {item.articleTitle || item.articleUrl}
                    </a>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>

        <aside className="tracePanel">
          <section>
            <h2>
              <Users aria-hidden="true" size={18} />
              People
            </h2>
            <div className="tagRow compact">
              {digest.trace.searchedPeople.map((person) => (
                <span key={person}>@{person}</span>
              ))}
            </div>
          </section>

          <section>
            <h2>
              <Search aria-hidden="true" size={18} />
              Topics
            </h2>
            <div className="tagRow compact">
              {digest.trace.searchedTopics.map((topic) => (
                <span key={topic}>{topic}</span>
              ))}
            </div>
          </section>

          {digest.costs.xEstimate ? (
            <section>
              <h2>
                <Coins aria-hidden="true" size={18} />
                X Cost Estimate
              </h2>
              <div className="traceList">
                <div className="costTraceItem">
                  <strong>{formatUsd(digest.costs.xEstimate.estimatedPostReadUsd)}</strong>
                  <span>
                    {digest.costs.xEstimate.uniqueReturnedPosts} unique posts from{" "}
                    {digest.costs.xEstimate.rawReturnedPosts} returned results
                  </span>
                  <code>
                    {formatUsd(digest.costs.xEstimate.postReadUnitCostUsd)} per post read.{" "}
                    {digest.costs.xEstimate.note}
                  </code>
                </div>
              </div>
            </section>
          ) : null}

          <section>
            <h2>
              <Clock aria-hidden="true" size={18} />
              Searches
            </h2>
            <div className="traceList">
              {digest.trace.searchQueries.map((query) => (
                <div className="searchTraceItem" key={`${query.label}-${query.query}`}>
                  <a href={query.readableUrl ?? query.url} rel="noreferrer" target="_blank">
                    <strong>{query.label}</strong>
                    <span>{query.resultCount} results</span>
                    <code>{query.readableUrl ?? query.url}</code>
                  </a>
                  <details>
                    <summary>API trace</summary>
                    <code>{query.url}</code>
                  </details>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2>
              <LinkIcon aria-hidden="true" size={18} />
              Article URLs
            </h2>
            <div className="traceList">
              {digest.trace.articleFetches.map((article, index) => (
                <a
                  href={article.url || "#"}
                  key={`${article.url}-${index}`}
                  rel="noreferrer"
                  target={article.url ? "_blank" : undefined}
                >
                  <strong>{article.status}</strong>
                  <span>{article.charCount} chars</span>
                  <code>{article.url || article.error}</code>
                </a>
              ))}
            </div>
          </section>
        </aside>
      </section>
    </main>
  );
}
