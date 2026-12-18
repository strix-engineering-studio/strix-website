---
import rss from "@astrojs/rss";
import { getCollection } from "astro:content";

const posts = (await getCollection("insights", ({ data }) => !data.draft))
  .sort((a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf());

export async function GET(context) {
  const items = await Promise.all(posts.map(async (post) => {
    const canonicalUrl = new URL(`/insights/${post.id}/`, context.site ?? "https://strix.website").toString();
    const content = [
      `<p>${post.data.excerpt}</p>`,
      post.data.cover
        ? `<p><img src="${new URL(post.data.cover, "https://strix.website").toString()}" alt="${post.data.title}" /></p>`
        : ""
    ].join("\n");

    return {
      title: post.data.title,
      description: post.data.excerpt,
      link: canonicalUrl,
      pubDate: post.data.publishedAt,
      author: `team@strix.website (${post.data.author})`,
      categories: [post.data.tag],
      customData: `<content:encoded><![CDATA[${content.replace(/]]>/g, "]]]]><![CDATA[>")}]]></content:encoded>
        <dc:creator><![CDATA[${post.data.author.replace(/]]>/g, "]]]]><![CDATA[>")}]]></dc:creator>
        <atom:updated>${(post.data.updatedAt ?? post.data.publishedAt).toISOString()}</atom:updated>`
    };
  }));

  return rss({
    title: "Strix Engineering Studio — Insights",
    description: "Engineering insights on product development, software architecture, cloud systems, and technology from Strix Engineering Studio.",
    site: context.site ?? "https://strix.website",
    items,
    xmlns: {
      atom: "http://www.w3.org/2005/Atom",
      content: "http://purl.org/rss/1.0/modules/content/",
      dc: "http://purl.org/dc/elements/1.1/"
    },
    customData: `<language>en-IN</language>
      <atom:link href="https://strix.website/rss.xml" rel="self" type="application/rss+xml" />
      <managingEditor>team@strix.website (Strix Engineering Studio)</managingEditor>
      <webMaster>team@strix.website (Strix Engineering Studio)</webMaster>
      <copyright>Copyright ${new Date().getFullYear()} Strix Engineering Studio</copyright>
      <image>
        <url>https://strix.website/strix.svg</url>
        <title>Strix Engineering Studio</title>
        <link>https://strix.website</link>
      </image>
      <generator>Astro static site generator</generator>`
  });
}
