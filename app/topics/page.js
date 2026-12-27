import React from "react";
import Link from "next/link";
import { fetchTopicHubCatalog } from "@/lib/topicsCatalog";
import Breadcrumb from "@/components/Breadcrumb";
import styles from "./TopicsHub.module.css";

const SITE_URL = "https://question.maarula.in";

export const revalidate = 3600;

export const metadata = {
  title: "MCA Entrance Topic-Wise PYQ Hubs (NIMCET & CUET PG)",
  description:
    "Explore topic-wise previous year questions, high-yield study tips, printable worksheets, and mock tests across Mathematics, Computer Science, Logical Reasoning, and English for NIMCET & CUET PG.",
  alternates: {
    canonical: `${SITE_URL}/topics`,
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "MCA Entrance Topic-Wise PYQ Hubs | Mathem Solvex",
    description:
      "Browse topic-wise solved PYQs, quick formulas, printable sheets, and timed mock drills for NIMCET, CUET PG, JAMIA, MAH-CET, AMU, and VITMEE.",
    url: `${SITE_URL}/topics`,
    type: "website",
    siteName: "Mathem Solvex by Maarula Classes",
    images: [`${SITE_URL}/maarulalogo.png`],
  },
};

export default async function TopicsDirectoryPage() {
  const catalog = await fetchTopicHubCatalog();

  const groupedBySubject = catalog.reduce((acc, entry) => {
    const key = entry.subject || "General";
    if (!acc[key]) acc[key] = [];
    acc[key].push(entry);
    return acc;
  }, {});

  const subjectNames = Object.keys(groupedBySubject).sort((a, b) => a.localeCompare(b));

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "MCA Entrance Topic-Wise PYQ Hubs",
    description: metadata.description,
    url: `${SITE_URL}/topics`,
    isPartOf: {
      "@type": "WebSite",
      name: "Mathem Solvex",
      url: SITE_URL,
    },
  };

  return (
    <div className={styles.pageWrapper}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />

      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Topics" }]} />

      <header className={styles.hero}>
        <h1>Topic-Wise MCA Entrance PYQ Hubs</h1>
        <p>
          Pick any syllabus topic across Mathematics, Computer Science, Logical Reasoning, and English to practice solved previous year questions, timed topic drills, and printable worksheets.
        </p>
      </header>

      <div className={styles.subjectSections}>
        {subjectNames.map((subjectName) => (
          <section key={subjectName} className={styles.subjectSection}>
            <div className={styles.subjectHeader}>
              <h2>{subjectName}</h2>
              <span>{groupedBySubject[subjectName].length} Topics</span>
            </div>

            <div className={styles.topicGrid}>
              {groupedBySubject[subjectName].map((item) => (
                <Link
                  key={`${item.subjectSlug}-${item.topicSlug}`}
                  href={`/topics/${item.subjectSlug}/${item.topicSlug}`}
                  prefetch={false}
                  className={styles.topicCard}
                >
                  <div className={styles.topicCardTop}>
                    <h3>{item.topic}</h3>
                    {item.count > 0 && <span className={styles.countPill}>{item.count} PYQs</span>}
                  </div>
                  {item.weightage && <p className={styles.weightageText}>{item.weightage}</p>}
                  {item.tip && <p className={styles.tipSnippet}>{item.tip}</p>}
                  <div className={styles.examTags}>
                    {(item.exams?.length ? item.exams.slice(0, 3) : ["NIMCET", "CUET PG"]).map((ex) => (
                      <span key={ex} className={styles.examTag}>
                        {ex}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
