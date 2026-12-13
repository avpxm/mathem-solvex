import { Suspense } from 'react';
import ClientComp from "./TestEnvironmentPage.jsx";

const SITE_URL = 'https://question.maarula.in';

export async function generateMetadata({ searchParams }) {
  const resolved = await searchParams;
  const exam = resolved?.exam || '';
  const subject = resolved?.subject || '';
  const topic = resolved?.topic || '';
  const year = resolved?.year || '';

  const bits = [exam, year, subject, topic].filter(Boolean);
  const prefix = bits.length ? `${bits.join(' ')} ` : 'NIMCET & CUET-PG ';
  const title = `${prefix}Online Mock Test | Free CBT Practice`;
  const description = `Attempt a free timed ${prefix}computer-based mock test on Mathem Solvex by Maarula Classes. Real exam timer, section palette, negative marking, and instant detailed solutions.`;

  const params = new URLSearchParams();
  if (exam) params.set('exam', exam);
  if (subject) params.set('subject', subject);
  if (topic) params.set('topic', topic);
  if (year) params.set('year', year);
  const query = params.toString();
  const canonicalUrl = `${SITE_URL}/test${query ? `?${query}` : ''}`;

  return {
    title,
    description,
    keywords: `${exam || 'NIMCET'} mock test, CUET PG mock test online, MCA entrance practice test, CBT exam simulator, ${topic || 'NIMCET practice paper'}`,
    robots: { index: true, follow: true },
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
      siteName: "Mathem Solvex by Maarula Classes",
      images: [{ url: `${SITE_URL}/maarulalogo.png`, width: 512, height: 512 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${SITE_URL}/maarulalogo.png`],
    },
  };
}

function LoadingFallback() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100vh',
      gap: 20,
      color: '#64748b',
      background: '#f1f5f9'
    }}>
      <div style={{
        width: 40,
        height: 40,
        border: '4px solid #e2e8f0',
        borderTopColor: 'var(--primary, #ff5e0e)',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite'
      }} />
      <p>Preparing Exam Environment...</p>
    </div>
  );
}

export default async function Page({ params, searchParams }) {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const exam = resolvedSearchParams?.exam || 'NIMCET & CUET-PG';

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": "Mock Test" },
    ],
  };

  const canonicalParams = new URLSearchParams();
  if (resolvedSearchParams?.exam) canonicalParams.set('exam', String(resolvedSearchParams.exam));
  if (resolvedSearchParams?.subject) canonicalParams.set('subject', String(resolvedSearchParams.subject));
  if (resolvedSearchParams?.topic) canonicalParams.set('topic', String(resolvedSearchParams.topic));
  if (resolvedSearchParams?.year) canonicalParams.set('year', String(resolvedSearchParams.year));
  const canonicalQuery = canonicalParams.toString();
  const pageUrl = `${SITE_URL}/test${canonicalQuery ? `?${canonicalQuery}` : ''}`;

  const learningResourceLd = {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    "name": `${exam} Free Online Mock Test Simulator`,
    "description": "Interactive computer-based MCA entrance mock test environment with real exam marking scheme, timer, and step-by-step solutions.",
    "url": pageUrl,
    "learningResourceType": "Practice Test",
    "educationalLevel": "Post-Graduate",
    "isAccessibleForFree": true,
    "provider": {
      "@type": "EducationalOrganization",
      "name": "Maarula Classes",
      "url": "https://maarula.in",
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(learningResourceLd) }} />
      <Suspense fallback={<LoadingFallback />}>
        <ClientComp params={resolvedParams} searchParams={resolvedSearchParams} />
      </Suspense>
    </>
  );
}
