import { getDynamicResources, getAllPdfs } from "@/utils/pdf";
import { fetchTopicHubCatalog } from "@/lib/topicsCatalog";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';
const SITE_URL = 'https://question.maarula.in';

export const revalidate = 86400; // 24 hours ISR sitemap cache

export default async function sitemap() {
  const [dynamicResources, allPdfs, topicCatalog] = await Promise.all([
    getDynamicResources(),
    getAllPdfs(),
    fetchTopicHubCatalog(),
  ]);

  // Stable reference date for static/hub pages avoids unnecessary lastmod churn
  const staticLastMod = new Date('2026-04-01T00:00:00Z');
  const todayBucket = new Date();
  todayBucket.setUTCHours(0, 0, 0, 0);

  // Static & primary hub pages
  const staticRoutes = [
    { url: `${SITE_URL}`, lastModified: todayBucket, changeFrequency: 'daily', priority: 1.0 },
    { url: `${SITE_URL}/questions`, lastModified: todayBucket, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/topics`, lastModified: staticLastMod, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/test`, lastModified: staticLastMod, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/articles`, lastModified: todayBucket, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/resources`, lastModified: staticLastMod, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${SITE_URL}/about`, lastModified: staticLastMod, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/results`, lastModified: staticLastMod, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/contact`, lastModified: staticLastMod, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/llms.txt`, lastModified: staticLastMod, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE_URL}/llms-full.txt`, lastModified: staticLastMod, changeFrequency: 'weekly', priority: 0.6 },
  ];

  const examHubNames = ['NIMCET', 'CUET PG', 'JAMIA', 'MAH-CET', 'AMU', 'VITMEE'];
  const questionHubRoutes = examHubNames.map((exam) => ({
    url: `${SITE_URL}/questions?exam=${encodeURIComponent(exam)}`,
    lastModified: todayBucket,
    changeFrequency: 'daily',
    priority: 0.85,
  }));
  const testHubRoutes = ['NIMCET', 'CUET PG'].map((exam) => ({
    url: `${SITE_URL}/test?exam=${encodeURIComponent(exam)}`,
    lastModified: staticLastMod,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  let questionRoutes = [];
  let postRoutes = [];

  try {
    const res = await fetch(`${API_BASE}/api/sitemap-urls`, {
      next: { revalidate: 86400 },
    });
    if (res.ok) {
      const data = await res.json();

      // Include up to 45,000 questions (stays safely under Google's 50k limit per sitemap)
      if (data.questions?.length) {
        questionRoutes = data.questions.slice(0, 45000).map((q) => ({
          url: `${SITE_URL}/question/${q._id}`,
          lastModified: q.updatedAt ? new Date(q.updatedAt) : new Date(),
          changeFrequency: 'weekly',
          priority: 0.75,
        }));
      }

      // Article pages
      if (data.posts?.length) {
        postRoutes = data.posts
          .filter((p) => p.slug)
          .map((p) => ({
            url: `${SITE_URL}/articles/${p.slug}`,
            lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
            changeFrequency: 'weekly',
            priority: 0.85,
          }));
      }
    }
  } catch (err) {
    console.error('Sitemap: Failed to fetch dynamic URLs', err.message);
  }

  // Exam Resource pages (e.g., /resources/NIMCET)
  const examRoutes = Object.keys(dynamicResources).map((exam) => ({
    url: `${SITE_URL}/resources/${encodeURIComponent(exam)}`,
    lastModified: staticLastMod,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  // PDF Viewer pages (e.g., /resources/viewer/nimcet-2026-official-paper...)
  const pdfViewerRoutes = allPdfs.map((pdf) => ({
    url: `${SITE_URL}/resources/viewer/${encodeURIComponent(pdf.slug)}`,
    lastModified: staticLastMod,
    changeFrequency: 'monthly',
    priority: 0.7,
  }));

  // Paper/exam/year pages (e.g., /paper/NIMCET/2024)
  const paperRoutes = [];
  Object.entries(dynamicResources).forEach(([exam, data]) => {
    if (data.yearwise?.length) {
      data.yearwise.forEach((paper) => {
        if (paper.year) {
          paperRoutes.push({
            url: `${SITE_URL}/paper/${encodeURIComponent(exam)}/${encodeURIComponent(paper.year)}`,
            lastModified: staticLastMod,
            changeFrequency: 'monthly',
            priority: 0.65,
          });
        }
      });
    }
  });

  const topicHubRoutes = topicCatalog.map((item) => ({
    url: `${SITE_URL}/topics/${encodeURIComponent(item.subjectSlug)}/${encodeURIComponent(item.topicSlug)}`,
    lastModified: todayBucket,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  return [
    ...staticRoutes,
    ...topicHubRoutes,
    ...questionHubRoutes,
    ...testHubRoutes,
    ...postRoutes,
    ...examRoutes,
    ...pdfViewerRoutes,
    ...paperRoutes,
    ...questionRoutes,
  ];
}
