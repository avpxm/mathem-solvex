import React from "react";
import Link from "next/link";
import { Play, Printer, Filter } from "lucide-react";
import Breadcrumb from "@/components/Breadcrumb";
import ServerMathContent from "@/components/ServerMathContent";
import { renderMathSSR } from "@/utils/renderMathSSR";
import {
  fetchTopicHubCatalog,
  fromSlugFallback,
  toTopicSlug,
} from "@/lib/topicsCatalog";
import styles from "../../TopicsHub.module.css";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";
const SITE_URL = "https://question.maarula.in";

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  const catalog = await fetchTopicHubCatalog();
  return catalog.map((item) => ({
    subject: item.subjectSlug,
    topic: item.topicSlug,
  }));
}

async function resolveTopicEntry(subjectSlug, topicSlug) {
  const catalog = await fetchTopicHubCatalog();
  const sSlug = toTopicSlug(decodeURIComponent(subjectSlug));
  const tSlug = toTopicSlug(decodeURIComponent(topicSlug));

  const matched = catalog.find(
    (item) => item.subjectSlug === sSlug && item.topicSlug === tSlug
  );

  if (matched) return matched;

  return {
    subject: fromSlugFallback(subjectSlug),
    topic: fromSlugFallback(topicSlug),
    subjectSlug: sSlug,
    topicSlug: tSlug,
    count: 0,
    exams: ["NIMCET", "CUET PG"],
    weightage: null,
    tip: null,
  };
}

export async function generateMetadata({ params }) {
  const { subject, topic } = await params;
  const entry = await resolveTopicEntry(subject, topic);
  const url = `${SITE_URL}/topics/${entry.subjectSlug}/${entry.topicSlug}`;

  const title = `${entry.topic} (${entry.subject}) PYQs & Practice Test | Mathem Solvex`;
  const description = `Solve ${entry.topic} previous year questions in ${entry.subject} for NIMCET, CUET PG, JAMIA, and MAH-CET MCA entrance exams. Includes step-by-step solutions, timed topic drills, and printable worksheets.`;

  return {
    title,
    description,
    keywords: `${entry.topic} NIMCET PYQ, ${entry.topic} CUET PG MCA, ${entry.topic} ${entry.subject} questions with solutions, MCA entrance ${entry.topic}`,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: "Mathem Solvex by Maarula Classes",
      images: [`${SITE_URL}/maarulalogo.png`],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${SITE_URL}/maarulalogo.png`],
    },
  };
}

export default async function TopicDetailPage({ params }) {
  const { subject, topic } = await params;
  const entry = await resolveTopicEntry(subject, topic);
  const pageUrl = `${SITE_URL}/topics/${entry.subjectSlug}/${entry.topicSlug}`;

  let questions = [];
  let totalDocs = entry.count || 0;

  try {
    const query = new URLSearchParams({
      subject: entry.subject,
      topic: entry.topic,
      limit: "30",
      noOptions: "true",
    });
    const res = await fetch(`${API_BASE}/api/questions/public?${query.toString()}`, {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const data = await res.json();
      questions = Array.isArray(data?.questions) ? data.questions : [];
      totalDocs = data?.totalDocs ?? questions.length;
    }
  } catch {
    // Graceful fallback when backend unavailable
  }

  const renderedQuestions = questions.map((q) => ({
    ...q,
    renderedHtml: renderMathSSR(q.questionText || ""),
  }));

  const faqEntries = [
    {
      q: `How important is ${entry.topic} for NIMCET and CUET PG MCA?`,
      a: entry.weightage
        ? `${entry.topic} falls under ${entry.subject} (${entry.weightage}). Practicing solved previous year questions helps build both speed and accuracy.`
        : `${entry.topic} is a recurring ${entry.subject} topic in NIMCET, CUET PG, JAMIA, and MAH-CET MCA entrance exams.`,
    },
    {
      q: `Can I practice ${entry.topic} questions as a timed mock test?`,
      a: `Yes. Click "Start Timed Topic Drill" on this page to attempt ${entry.topic} questions with live countdown timer and instant solutions.`,
    },
    {
      q: `Can I download or print ${entry.topic} PYQs for offline practice?`,
      a: `Yes. Use the "Print Worksheet PDF" button to generate a printable question sheet with an answer key.`,
    },
  ];

  const jsonLdGraph = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Topics", item: `${SITE_URL}/topics` },
        { "@type": "ListItem", position: 3, name: `${entry.topic} (${entry.subject})`, item: pageUrl },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${entry.topic} — ${entry.subject} MCA Entrance PYQs`,
      description: `Solved ${entry.topic} previous year questions for NIMCET & CUET PG MCA entrance.`,
      url: pageUrl,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqEntries.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
  ];

  return (
    <div className={styles.pageWrapper}>
      {jsonLdGraph.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Topics", href: "/topics" },
          { label: entry.subject, href: `/questions?subject=${encodeURIComponent(entry.subject)}` },
          { label: entry.topic },
        ]}
      />

      <header className={styles.hero}>
        <span className={styles.heroKicker}>
          {entry.subject} · {totalDocs > 0 ? `${totalDocs} Solved PYQs` : "MCA Topic Hub"}
        </span>
        <h1>{entry.topic} — PYQs, Shortcuts & Timed Practice</h1>
        <p>
          Practice authentic {entry.topic} questions asked in NIMCET, CUET PG, JAMIA, MAH-CET, AMU, and VITMEE with step-by-step explanations and AI Tutor support.
        </p>

        {entry.tip && (
          <div className={styles.tipBanner}>
            <strong>Faculty Strategy Tip:</strong> {entry.tip}
          </div>
        )}

        <div className={styles.actionRow}>
          <Link
            href={`/test?subject=${encodeURIComponent(entry.subject)}&topic=${encodeURIComponent(entry.topic)}&limit=30`}
            className={styles.primaryBtn}
          >
            <Play size={16} aria-hidden="true" /> Start Timed Topic Drill
          </Link>
          <Link
            href={`/questions/print?subject=${encodeURIComponent(entry.subject)}&topic=${encodeURIComponent(entry.topic)}&limit=50`}
            className={styles.secondaryBtn}
          >
            <Printer size={16} aria-hidden="true" /> Print Worksheet PDF
          </Link>
          <Link
            href={`/questions?subject=${encodeURIComponent(entry.subject)}&search=${encodeURIComponent(entry.topic)}`}
            className={styles.secondaryBtn}
          >
            <Filter size={16} aria-hidden="true" /> Open in Question Bank
          </Link>
        </div>
      </header>

      <section aria-label={`${entry.topic} solved questions`}>
        <div className={styles.subjectHeader}>
          <h2>Solved Previous Year Questions</h2>
          <span>Showing {renderedQuestions.length}</span>
        </div>

        {renderedQuestions.length > 0 ? (
          <div className={styles.questionList}>
            {renderedQuestions.map((q) => (
              <Link href={`/question/${q._id}`} key={q._id} className={styles.questionCard}>
                <div className={styles.qMetaRow}>
                  {q.exam && <span className={styles.examTag}>{q.exam}</span>}
                  {q.year && <span className={styles.examTag}>{q.year}</span>}
                  {q.difficulty && <span className={styles.examTag}>{q.difficulty}</span>}
                </div>
                <div className={styles.qBody}>
                  <ServerMathContent html={q.renderedHtml} />
                </div>
                <div className={styles.qCta}>Solve &amp; View Explanation &rarr;</div>
              </Link>
            ))}
          </div>
        ) : (
          <div className={styles.emptyBox}>
            <p>
              Explore all {entry.topic} questions directly inside the main Question Bank filter.
            </p>
            <Link
              href={`/questions?subject=${encodeURIComponent(entry.subject)}&search=${encodeURIComponent(entry.topic)}`}
              className={styles.primaryBtn}
              style={{ marginTop: 12 }}
            >
              Browse Question Bank
            </Link>
          </div>
        )}
      </section>

      <section className={styles.faqSection}>
        <h2>Frequently Asked Questions — {entry.topic}</h2>
        {faqEntries.map((item) => (
          <details key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
