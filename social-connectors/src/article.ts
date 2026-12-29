import MarkdownIt from "markdown-it";
import { z } from "zod";

const markdown = new MarkdownIt({ html: false, breaks: true, linkify: true });
export function articleHtml(text: string) {
  return markdown.render(text);
}

export const identifier = z.union([z.string().min(1), z.int().positive()]).transform(String);
export const publishedArticle = z.object({ id: identifier, url: z.string().nullish() });

export function publicLink(value?: string | null) {
  const url = value && URL.parse(value);
  return url && url.protocol === "https:" && !url.username && !url.password ? url.href : null;
}
