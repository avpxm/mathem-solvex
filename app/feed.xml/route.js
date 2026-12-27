import { NextResponse } from 'next/server';
import { API_BASE } from '@/lib/config';

const SITE_URL = 'https://question.maarula.in';

export const revalidate = 3600;

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function stripHtml(html = '') {
  return String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function GET() {
  let posts = [];
  try {
    const res = await fetch(`${API_BASE}/api/posts?page=1&limit=30`, {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const data = await res.json();
      posts = Array.isArray(data.posts) ? data.posts : (Array.isArray(data) ? data : []);
    }
  } catch (err) {
    console.error('RSS feed fetch error:', err.message);
  }

  const itemsXml = posts
    .filter((p) => p?.slug && p?.title)
    .map((p) => {
      const link = `${SITE_URL}/articles/${encodeURIComponent(p.slug)}`;
      const pubDate = p.createdAt ? new Date(p.createdAt).toUTCString() : new Date().toUTCString();
      const desc = stripHtml(p.metaDescription || p.content || '').slice(0, 300);
      return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <category>${escapeXml(p.category || 'MCA Entrance')}</category>
      <description>${escapeXml(desc)}</description>
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Mathem Solvex — MCA Entrance Updates &amp; Strategy Guides</title>
    <link>${SITE_URL}/articles</link>
    <description>Latest NIMCET, CUET-PG, JAMIA, MAH-CET, AMU &amp; VITMEE exam notifications, solved PYQs, and preparation guides by Maarula Classes.</description>
    <language>en-IN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}
