---
import { getCollection, render } from "astro:content";
import { renderToString } from "astro/runtime/server/index.js";
import type { APIContext } from "astro";

const posts = (await getCollection("insights", ({ data }) => !data.draft))
  .sort((a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf());

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const safeCdata = (value: string) => `<![CDATA[${value.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;

export async function GET(context: APIContext) {
  const site = context.site ?? new URL("https://strix.website");
  const items = await Promise.all(posts.map(async (post) => {
    const { Content } = await render(post);
    const renderedArticle = await renderToString(Content);
    const articleUrl = new URL(`/insights/${post.id}/`, site).toString();
    const contentHtml = [
      `<p>${escapeXml(post.data.excerpt)}</p>`,
      post.data.cover
        ? `<p><img src="${escapeXml(new URL(post.data.cover, site).toString())}" alt="${escapeXml(post.data.title)}" /></p>`
        : "",
      renderedArticle
    ].join("\n");

    return `<item>
      <title>${escapeXml(post.data.title)}</title>
      <link>${articleUrl}</link>
      <guid isPermaLink="true">${articleUrl}</guid>
      <pubDate>${post.data.publishedAt.toUTCString()}</pubDate>
      <description>${escapeXml(post.data.excerpt)}</description>
      <author>team@strix.website (${escapeXml(post.data.author)})</author>
      <category>${escapeXml(post.data.tag)}</category>
      <content:encoded>${safeCdata(contentHtml)}</content:encoded>
      <dc:creator>${safeCdata(post.data.author)}</dc:creator>
      <atom:updated>${(post.data.updatedAt ?? post.data.publishedAt).toISOString()}</atom:updated>
    </item>`;
  }));

  const lastBuildDate = posts.reduce<Date | null>((latest, post) => {
    const date = post.data.updatedAt ?? post.data.publishedAt;
    return !latest || date > latest ? date : latest;
  }, null) ?? new Date();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Strix Engineering Studio — Insights</title>
    <link>${site}/insights/</link>
    <description>Engineering insights on product development, software architecture, cloud systems, and technology from Strix Engineering Studio.</description>
    <language>en-IN</language>
    <lastBuildDate>${lastBuildDate.toUTCString()}</lastBuildDate>
    <atom:link href="${new URL("/rss.xml", site)}" rel="self" type="application/rss+xml" />
    <managingEditor>team@strix.website (Strix Engineering Studio)</managingEditor>
    <webMaster>team@strix.website (Strix Engineering Studio)</webMaster>
    <copyright>Copyright ${new Date().getFullYear()} Strix Engineering Studio</copyright>
    <image><url>${site}/strix.svg</url><title>Strix Engineering Studio</title><link>${site}</link></image>
    <generator>Astro static site generator</generator>
    ${items.join("\n")}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
