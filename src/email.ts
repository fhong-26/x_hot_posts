import nodemailer from "nodemailer";

import { getItemContentTypeLabel } from "./content-type";
import type { Digest, DigestConfig, DigestItem, SearchTrace } from "./types";

export type EmailDeliveryResult =
  | { status: "disabled" }
  | { status: "sent"; messageId?: string; recipients: string[] };

const PROJECT_NAME = "X hot posts";
const PROJECT_URL = "https://github.com/fhong-26/x_hot_posts";
const AUTHOR_NAME = "fhong-26";
const AUTHOR_URL = "https://github.com/fhong-26";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatUsd(value: number): string {
  return `$${value.toFixed(value > 0.01 ? 4 : 6)}`;
}

function metricLine(item: DigestItem): string {
  return [
    `${item.metrics.like_count} likes`,
    `${item.metrics.retweet_count} reposts`,
    `${item.metrics.quote_count} quotes`,
    `${item.metrics.bookmark_count} saves`,
  ].join(" | ");
}

function renderTextItem(item: DigestItem): string {
  return [
    `${item.rank}. [${getItemContentTypeLabel(item)}] ${item.title}`,
    `By @${item.author.username} | score ${item.score.toFixed(2)} | ${metricLine(item)}`,
    item.summary,
    item.whyItMatters,
    `X: ${item.xUrl}`,
    item.articleUrl ? `Article: ${item.articleUrl}` : undefined,
  ]
    .filter(Boolean)
    .join("\n");
}

function renderTextSearch(query: SearchTrace): string {
  return `- ${query.label}: ${query.resultCount} results\n  ${query.readableUrl}`;
}

function renderTextFooter(): string {
  return `Generated using the project ${PROJECT_NAME} (${PROJECT_URL}) by ${AUTHOR_NAME} (${AUTHOR_URL}).`;
}

function renderTextDigest(digest: Digest): string {
  const synthesis = digest.synthesis
    ? [
        "Synthesis",
        digest.synthesis.summary || digest.synthesis.whyItMatters,
        digest.synthesis.summary ? `Why it matters: ${digest.synthesis.whyItMatters}` : undefined,
        `Themes: ${digest.synthesis.themes.join(", ")}`,
        `Tensions: ${digest.synthesis.contradictions.join(" | ")}`,
      ]
        .filter(Boolean)
        .join("\n")
    : "Synthesis: not generated";

  return [
    `${digest.digestDate} X Digest`,
    `Timezone: ${digest.timezone}`,
    `Estimated LLM cost: ${formatUsd(digest.costs.total.estimatedUsd)}`,
    `Estimated X cost: ${formatUsd(digest.costs.xEstimate?.estimatedPostReadUsd ?? 0)}`,
    digest.costs.xEstimate
      ? `${digest.costs.xEstimate.uniqueReturnedPosts} unique posts from ${digest.costs.xEstimate.rawReturnedPosts} returned results. ${digest.costs.xEstimate.note}`
      : undefined,
    "",
    synthesis,
    "",
    "Items",
    digest.items.map(renderTextItem).join("\n\n"),
    "",
    "Search Trace",
    digest.trace.searchQueries.map(renderTextSearch).join("\n"),
    "",
    renderTextFooter(),
  ].join("\n");
}

function renderHtmlItem(item: DigestItem): string {
  const article = item.articleUrl
    ? `<p><a href="${escapeHtml(item.articleUrl)}">${escapeHtml(item.articleTitle || item.articleUrl)}</a></p>`
    : "";

  return `
    <article style="border-top:1px solid #ddd7ce;padding:18px 0;">
      <h3 style="font-size:20px;line-height:1.25;margin:0 0 6px;">
        ${item.rank}. <a href="${escapeHtml(item.xUrl)}" style="color:#255c99;text-decoration:none;">${escapeHtml(item.title)}</a>
      </h3>
      <p style="color:#68635f;font-size:13px;margin:0 0 12px;">
        ${escapeHtml(getItemContentTypeLabel(item))} | @${escapeHtml(item.author.username)} | score ${item.score.toFixed(2)} | ${escapeHtml(metricLine(item))}
      </p>
      <p style="color:#77726c;font-size:15px;line-height:1.55;margin:0 0 8px;">${escapeHtml(item.summary)}</p>
      <p style="border-left:3px solid #9a6a16;color:#302d29;line-height:1.5;margin:0 0 12px;padding-left:12px;">
        ${escapeHtml(item.whyItMatters)}
      </p>
      ${article}
    </article>
  `;
}

function renderHtmlSearch(query: SearchTrace): string {
  return `
    <li style="margin:0 0 8px;">
      <a href="${escapeHtml(query.readableUrl)}" style="color:#255c99;">${escapeHtml(query.label)}</a>
      <span style="color:#68635f;"> - ${query.resultCount} results</span>
    </li>
  `;
}

function renderHtmlFooter(): string {
  return `
    <p style="border-top:1px solid #ddd7ce;color:#68635f;font-size:13px;line-height:1.45;margin:18px 0 0;padding-top:16px;">
      Generated using the project
      <a href="${escapeHtml(PROJECT_URL)}" style="color:#255c99;">${escapeHtml(PROJECT_NAME)}</a>
      by
      <a href="${escapeHtml(AUTHOR_URL)}" style="color:#255c99;">${escapeHtml(AUTHOR_NAME)}</a>.
    </p>
  `;
}

function renderHtmlDigest(digest: Digest): string {
  const synthesis = digest.synthesis
    ? `
      <section style="background:#f5f2eb;border:1px solid #e4ded4;border-radius:8px;padding:16px;margin:18px 0;">
        <h2 style="font-size:20px;margin:0 0 10px;">Today's Synthesis</h2>
        <p style="line-height:1.55;margin:0 0 12px;">${escapeHtml(digest.synthesis.summary || digest.synthesis.whyItMatters)}</p>
        ${
          digest.synthesis.summary
            ? `<p style="line-height:1.5;margin:0 0 12px;"><strong>Why it matters:</strong> ${escapeHtml(digest.synthesis.whyItMatters)}</p>`
            : ""
        }
        <p style="margin:0 0 8px;"><strong>Themes:</strong> ${escapeHtml(digest.synthesis.themes.join(", "))}</p>
        <p style="margin:0;"><strong>Tensions:</strong> ${escapeHtml(digest.synthesis.contradictions.join(" | "))}</p>
      </section>
    `
    : "";

  return `
    <!doctype html>
    <html>
      <body style="background:#f7f5f0;color:#171717;font-family:Inter,Arial,sans-serif;margin:0;padding:24px;">
        <main style="background:#fffdf8;border:1px solid #ddd7ce;border-radius:8px;margin:0 auto;max-width:760px;padding:24px;">
          <p style="color:#1f7a55;font-size:12px;font-weight:700;letter-spacing:0;margin:0 0 8px;text-transform:uppercase;">
            X Daily Hot Posts
          </p>
          <h1 style="font-size:32px;line-height:1.1;margin:0 0 8px;">${escapeHtml(digest.digestDate)}</h1>
          <p style="color:#68635f;margin:0 0 16px;">
            ${escapeHtml(digest.timezone)} | LLM ${formatUsd(digest.costs.total.estimatedUsd)} | X estimate ${formatUsd(digest.costs.xEstimate?.estimatedPostReadUsd ?? 0)}
          </p>
          ${
            digest.costs.xEstimate
              ? `<p style="color:#68635f;font-size:13px;line-height:1.45;margin:0 0 16px;">${digest.costs.xEstimate.uniqueReturnedPosts} unique posts from ${digest.costs.xEstimate.rawReturnedPosts} returned results. ${escapeHtml(digest.costs.xEstimate.note)}</p>`
              : ""
          }
          ${synthesis}
          <section>
            ${digest.items.map(renderHtmlItem).join("")}
          </section>
          <section style="border-top:1px solid #ddd7ce;margin-top:18px;padding-top:16px;">
            <h2 style="font-size:18px;margin:0 0 10px;">Search Trace</h2>
            <ul style="padding-left:18px;margin:0;">
              ${digest.trace.searchQueries.map(renderHtmlSearch).join("")}
            </ul>
          </section>
          ${renderHtmlFooter()}
        </main>
      </body>
    </html>
  `;
}

function requireEmailConfig(config: DigestConfig): void {
  const missing = [
    config.emailFrom ? undefined : "EMAIL_FROM",
    config.emailTo.length > 0 ? undefined : "EMAIL_TO",
    config.smtpHost ? undefined : "SMTP_HOST",
    config.smtpUser ? undefined : "SMTP_USER",
    config.smtpPassword ? undefined : "SMTP_PASSWORD",
  ].filter(Boolean);

  if (missing.length > 0) {
    throw new Error(`Email is enabled but missing required settings: ${missing.join(", ")}.`);
  }
}

export async function sendDigestEmail(digest: Digest, config: DigestConfig): Promise<EmailDeliveryResult> {
  if (!config.emailEnabled) {
    return { status: "disabled" };
  }

  requireEmailConfig(config);

  const transporter = nodemailer.createTransport({
    host: config.smtpHost!,
    port: config.smtpPort,
    secure: config.smtpSecure,
    auth: {
      user: config.smtpUser!,
      pass: config.smtpPassword!,
    },
  });

  const info = await transporter.sendMail({
    from: config.emailFrom!,
    to: config.emailTo,
    subject: `${config.emailSubjectPrefix}: ${digest.digestDate}`,
    text: renderTextDigest(digest),
    html: renderHtmlDigest(digest),
  });

  return {
    status: "sent",
    messageId: info.messageId,
    recipients: config.emailTo,
  };
}
