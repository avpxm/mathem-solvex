import ClientComp from "./QuestionLibraryPage.jsx";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

export async function generateMetadata({ searchParams }) {
  const resolvedSearchParams = await searchParams;
  const exam = resolvedSearchParams.exam || '';
  const subject = resolvedSearchParams.subject || '';
  const topic = resolvedSearchParams.topic || '';
  const year = resolvedSearchParams.year || '';
  const search = resolvedSearchParams.search || '';
  const view = resolvedSearchParams.view || '';
  const pageStr = resolvedSearchParams.page || '1';
  const page = parseInt(pageStr, 10) || 1;

  const bits = [];
  if (exam) bits.push(exam);
  if (subject) bits.push(subject);
  if (topic) bits.push(topic);
  if (year) bits.push(year);
  if (search) bits.push(`"${search}"`);
  
  const prefix = bits.length ? `${bits.join(' ')} PYQs | ` : '';
  const pageNum = page > 1 ? ` - Page ${page}` : '';
  const title = `${prefix}MCA Entrance Question Bank${pageNum}`;

  const descBits = [];
  if (exam) descBits.push(exam);
  if (subject) descBits.push(subject);
  if (topic) descBits.push(topic);
  if (year) descBits.push(`Year ${year}`);
  if (search) descBits.push(`matching "${search}"`);
  
  const filterDesc = descBits.length ? `Filtered by ${descBits.join(', ')}. ` : '';
  const description = `Practice 17 years of MCA entrance PYQs (NIMCET, CUET PG & more) with detailed solutions and video explanations across Mathematics, Computer Science, English, Logical Reasoning, and Aptitude. ${filterDesc}Search and filter to prepare smarter.`;

  // Build self-referencing canonical URL for indexable filter & pagination views
  const canonicalParams = new URLSearchParams();
  if (exam) canonicalParams.set('exam', exam);
  if (subject) canonicalParams.set('subject', subject);
  if (topic) canonicalParams.set('topic', topic);
  if (year) canonicalParams.set('year', year);
  if (page > 1) canonicalParams.set('page', String(page));
  const canonicalQuery = canonicalParams.toString();
  const canonicalUrl = `https://question.maarula.in/questions${canonicalQuery ? `?${canonicalQuery}` : ''}`;
  const image = "https://question.maarula.in/maarulalogo.png";

  return {
    title,
    description,
    robots: search || view ? { index: false, follow: true } : { index: true, follow: true },
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${title} | Mathem Solvex`,
      description,
      url: canonicalUrl,
      type: "website",
      images: [{ url: image }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Mathem Solvex`,
      description,
      images: [image],
    },
  };
}

export default async function Page({ params, searchParams }) {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const pageStr = resolvedSearchParams?.page || '1';
  const page = Math.max(parseInt(String(pageStr), 10) || 1, 1);

  let initialQuestions = [];
  let initialTotalDocs = 0;
  let initialTotalPages = 1;

  try {
    const queryParams = new URLSearchParams();
    Object.entries(resolvedSearchParams || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        queryParams.set(k, Array.isArray(v) ? String(v[0]) : String(v));
      }
    });
    queryParams.set('noOptions', 'true');
    const res = await fetch(`${API_BASE}/api/questions/public?${queryParams.toString()}`, { next: { revalidate: 3600 } });
    if (res.ok) {
      const data = await res.json();
      initialQuestions = Array.isArray(data.questions) ? data.questions : [];
      initialTotalDocs = data.totalDocs || 0;
      initialTotalPages = data.totalPages || 1;
    }
  } catch (error) {
    console.error("Failed to fetch initial questions:", error);
  }

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://question.maarula.in" },
      { "@type": "ListItem", "position": 2, "name": "Question Bank" },
    ],
  };

  const canonicalParams = new URLSearchParams();
  if (resolvedSearchParams?.exam) canonicalParams.set('exam', String(resolvedSearchParams.exam));
  if (resolvedSearchParams?.subject) canonicalParams.set('subject', String(resolvedSearchParams.subject));
  if (resolvedSearchParams?.topic) canonicalParams.set('topic', String(resolvedSearchParams.topic));
  if (resolvedSearchParams?.year) canonicalParams.set('year', String(resolvedSearchParams.year));
  if (page > 1) canonicalParams.set('page', String(page));
  const canonicalQuery = canonicalParams.toString();
  const pageCanonicalUrl = `https://question.maarula.in/questions${canonicalQuery ? `?${canonicalQuery}` : ''}`;

  const webPageLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": "MCA Entrance PYQ Question Bank",
    "url": pageCanonicalUrl,
    "description": "Practice 17+ years of MCA entrance PYQs (NIMCET, CUET PG, JAMIA, MAH-CET, AMU, VITMEE) with step-by-step LaTeX and video solutions.",
    "isPartOf": { "@type": "WebSite", "name": "Mathem Solvex", "url": "https://question.maarula.in" },
  };

  const itemListLd = initialQuestions.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "itemListElement": initialQuestions.slice(0, 20).map((q, idx) => ({
      "@type": "ListItem",
      "position": idx + 1 + (page - 1) * 10,
      "url": `https://question.maarula.in/question/${q._id}`,
      "name": (q.questionText || "Question").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120),
    })),
  } : null;

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "Are these questions updated for the latest NIMCET/CUET PG pattern?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Yes. We continuously update question tags and solutions to reflect the latest pattern and syllabus.",
        },
      },
      {
        "@type": "Question",
        "name": "Do all questions have solutions or videos?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "All listed questions include detailed step-by-step solutions, and many also include short video explanations.",
        },
      },
      {
        "@type": "Question",
        "name": "Can I filter by subject or specific topics?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Use the filters for exam and subject, and the search box for topics, keywords, or formula names.",
        },
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageLd) }} />
      {itemListLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }} />
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <ClientComp 
        params={resolvedParams} 
        searchParams={resolvedSearchParams} 
        initialQuestions={initialQuestions}
        initialTotalDocs={initialTotalDocs}
        initialTotalPages={initialTotalPages}
        initialPage={page}
      />
    </>
  );
}
