import { getItemContentType } from "../src/content-type";
import { loadConfig } from "../src/config";
import { generateDigest } from "../src/digest";
import { sendDigestEmail } from "../src/email";

const config = loadConfig();
const digest = await generateDigest(config);
const email = await sendDigestEmail(digest, config);
const longArticleCount = digest.items.filter((item) => getItemContentType(item) === "long_article").length;
const shortPostCount = digest.items.length - longArticleCount;

console.log(
  [
    `Generated ${digest.items.length} digest items for ${digest.digestDate}.`,
    `Digest mix: ${longArticleCount} long articles, ${shortPostCount} posts.`,
    `Estimated LLM cost: $${digest.costs.total.estimatedUsd.toFixed(6)}.`,
    `Estimated X cost: $${(digest.costs.xEstimate?.estimatedPostReadUsd ?? 0).toFixed(6)}.`,
    `Searches traced: ${digest.trace.searchQueries.length}.`,
    `Article fetches traced: ${digest.trace.articleFetches.length}.`,
    email.status === "sent"
      ? `Email sent to ${email.recipients.join(", ")}.`
      : "Email delivery disabled.",
  ].join("\n"),
);
