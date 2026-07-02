import { loadConfig } from "../src/config";
import { generateDigest } from "../src/digest";
import { sendDigestEmail } from "../src/email";

const config = loadConfig();
const digest = await generateDigest(config);
const email = await sendDigestEmail(digest, config);

console.log(
  [
    `Generated ${digest.items.length} digest items for ${digest.digestDate}.`,
    `Estimated LLM cost: $${digest.costs.total.estimatedUsd.toFixed(6)}.`,
    `Searches traced: ${digest.trace.searchQueries.length}.`,
    `Article fetches traced: ${digest.trace.articleFetches.length}.`,
    email.status === "sent"
      ? `Email sent to ${email.recipients.join(", ")}.`
      : "Email delivery disabled.",
  ].join("\n"),
);
