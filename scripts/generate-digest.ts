import { generateDigest } from "../src/digest";

const digest = await generateDigest();

console.log(
  [
    `Generated ${digest.items.length} digest items for ${digest.digestDate}.`,
    `Estimated LLM cost: $${digest.costs.total.estimatedUsd.toFixed(6)}.`,
    `Searches traced: ${digest.trace.searchQueries.length}.`,
    `Article fetches traced: ${digest.trace.articleFetches.length}.`,
  ].join("\n"),
);
