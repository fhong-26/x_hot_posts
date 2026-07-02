import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";
import { lookup } from "node:dns/promises";
import net from "node:net";

import type { LinkedArticle, SourceLink } from "./types";

const MAX_ARTICLE_BYTES = 1_000_000;
const MAX_REDIRECTS = 3;

function isPrivateIPv4(address: string): boolean {
  const parts = address.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }

  const [first, second] = parts;
  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 198 && (second === 18 || second === 19)) ||
    first >= 224
  );
}

function isUnsafeAddress(address: string): boolean {
  if (address.startsWith("::ffff:")) {
    return isPrivateIPv4(address.slice(7));
  }

  if (net.isIPv4(address)) {
    return isPrivateIPv4(address);
  }

  const normalized = address.toLowerCase();
  return (
    normalized === "::" ||
    normalized === "::1" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  );
}

function isBlockedHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  return (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized === "metadata.google.internal" ||
    normalized === "x.com" ||
    normalized.endsWith(".x.com") ||
    normalized === "twitter.com" ||
    normalized.endsWith(".twitter.com")
  );
}

async function validateFetchableUrl(url: string): Promise<{ ok: true; url: URL } | { ok: false; error: string }> {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.replace(/^\[/, "").replace(/\]$/, "");
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return { ok: false, error: "URL protocol is not fetchable." };
    }

    if (parsed.username || parsed.password) {
      return { ok: false, error: "URL credentials are not allowed." };
    }

    if (isBlockedHostname(hostname)) {
      return { ok: false, error: "URL hostname is blocked." };
    }

    if (net.isIP(hostname)) {
      return isUnsafeAddress(hostname)
        ? { ok: false, error: "URL points to a private or reserved IP address." }
        : { ok: true, url: parsed };
    }

    const addresses = await lookup(hostname, { all: true, verbatim: true });
    if (addresses.length === 0 || addresses.some((address) => isUnsafeAddress(address.address))) {
      return { ok: false, error: "URL resolves to a private or reserved IP address." };
    }

    return { ok: true, url: parsed };
  } catch {
    return { ok: false, error: "URL is invalid." };
  }
}

async function readLimitedText(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    return "";
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    totalBytes += value.byteLength;
    if (totalBytes > MAX_ARTICLE_BYTES) {
      throw new Error(`Article response exceeded ${MAX_ARTICLE_BYTES} bytes.`);
    }

    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder().decode(body);
}

async function fetchArticleHtml(
  url: string,
  signal: AbortSignal,
  redirectCount = 0,
): Promise<{ url: string; html: string }> {
  const validation = await validateFetchableUrl(url);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const response = await fetch(validation.url, {
    redirect: "manual",
    signal,
    headers: {
      "User-Agent": "x-daily-hot-posts/0.1 (+https://github.com)",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (response.status >= 300 && response.status < 400) {
    if (redirectCount >= MAX_REDIRECTS) {
      throw new Error("Too many redirects.");
    }

    const location = response.headers.get("location");
    if (!location) {
      throw new Error(`HTTP ${response.status} without redirect location.`);
    }

    return fetchArticleHtml(new URL(location, validation.url).toString(), signal, redirectCount + 1);
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const contentLength = Number(response.headers.get("content-length") ?? 0);
  if (contentLength > MAX_ARTICLE_BYTES) {
    throw new Error(`Article response exceeded ${MAX_ARTICLE_BYTES} bytes.`);
  }

  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (contentType && !contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
    throw new Error(`Unsupported content type: ${contentType}`);
  }

  return {
    url: response.url || validation.url.toString(),
    html: await readLimitedText(response),
  };
}

export async function fetchLinkedArticle(link: SourceLink | undefined): Promise<LinkedArticle> {
  if (!link) {
    return {
      url: "",
      status: "skipped",
      charCount: 0,
      error: "No linked article on this post.",
    };
  }

  const url = link.expandedUrl || link.url;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const htmlResponse = await fetchArticleHtml(url, controller.signal);
    const dom = new JSDOM(htmlResponse.html, { url: htmlResponse.url });
    const article = new Readability(dom.window.document).parse();
    const text = article?.textContent?.replace(/\s+/g, " ").trim() || "";
    const title = article?.title || link.title;

    return {
      url: htmlResponse.url,
      status: text ? "fetched" : "failed",
      title,
      charCount: text.length,
      excerpt: text.slice(0, 1_200),
      text: text.slice(0, 12_000),
      error: text ? undefined : "No readable article text found.",
    };
  } catch (error) {
    return {
      url,
      status: "failed",
      title: link.title,
      charCount: 0,
      error: error instanceof Error ? error.message : "Unknown article fetch error.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
