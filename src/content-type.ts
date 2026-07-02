import type { DigestItem, DigestItemContentType } from "./types";

export function getItemContentType(item: DigestItem): DigestItemContentType {
  return item.contentType ?? "short_post";
}

export function getItemContentTypeLabel(item: DigestItem): string {
  return getItemContentType(item) === "long_article" ? "Long Article" : "Post";
}
