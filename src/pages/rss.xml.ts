---
import { getCollection } from "astro:content";
import type { APIContext } from "astro";

const SITE_URL = "https://strix.website";
const FEED_URL = `${SITE_URL}/rss.xml`;
const posts = (await getCollection("insights", ({ data }) => !data.draft))
  .sort((a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf());

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const cdata = (value: string) => `<![CDATA[${value.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;

export async function GET(_context: APIContext) {
  const items = await Promise.all(posts.map(async (post) => {
    const { render } = await import("astro:content");
    const { Content } = await render(post);
    const { renderToString } = await import("astro/runtime/server/index.js");
    const rendered = await renderToString(Content);
    const canonicalUrl = new URL(`/insights/${post.id}/`, SITE_URL).toString();
    const updatedAt = post.data.updatedAt ?? post.data.publishedAt;
    const contentHtml = [
      `<p>${escapeXml(post.data.excerpt)}</p>`,
      post.data.cover
        ? `<p><img src="${escapeXml(new URL(post.data.cover, SITE_URL).toString())}" alt="${escapeXml(post.data.title)}" /></p>`
        : "",
      rendered
    ].join("\n");

    return `<item>
      <title>${escapeXml(post.data.title)}</title>
      <link>${canonicalUrl}</link>
      <guid isPermaLink="true">${canonicalUrl}</guid>
      <pubDate>${post.data.publishedAt.toUTCString()}</pubDate>
      <description>${escapeXml(post.data.excerpt)}</description>
      <author>team@strix.website (${escapeXml(post.data.author)})</author>
      <category>${escapeXml(post.data.tag)}</category>
      <content:encoded>${cdata(contentHtml)}</content:encoded>
      <dc:creator>${cdata(post.data.author)}</dc:creator>
      <atom:updated>${updatedAt.toISOString()}</atom:updated>
    </item>`;
  }));

  const lastBuildDate = posts.reduce<Date | null>((latest, post) => {
    const candidate = post.data.updatedAt ?? post.data.publishedAt;
    return !latest || candidate > latest ? candidate : latest;
  }, null) ?? new Date();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
  xmlns:atom="http://www.w3.org/2005/Atom"
  xmlns:content="http://purl.org/rss/1.0/modules/content/"
  xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Strix Engineering Studio — Insights</title>
    <link>${SITE_URL}/insights/</link>
    <description>Engineering insights on product development, software architecture, cloud systems, and technology from Strix Engineering Studio.</description>
    <language>en-IN</language>
    <lastBuildDate>${lastBuildDate.toUTCString()}</lastBuildDate>
    <atom:link href="${FEED_URL}" rel="self" type="application/rss+xml" />
    <managingEditor>team@strix.website (Strix Engineering Studio)</managingEditor>
    <webMaster>team@strix.website (Strix Engineering Studio)</webMaster>
    <copyright>Copyright ${new Date().getFullYear()} Strix Engineering Studio</copyright>
    <image>
      <url>${SITE_URL}/strix.svg</url>
      <title>Strix Engineering Studio</title>
      <link>${SITE_URL}</link>
    </image>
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
