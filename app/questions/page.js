import { Suspense } from "react";
import ClientComp from "./QuestionLibraryPage.jsx";
import { API_BASE } from "@/lib/config";

export const revalidate = 3600;

export const metadata = {
  title: "MCA Entrance Question Bank",
  description:
    "Practice 17 years of MCA entrance PYQs (NIMCET, CUET PG & more) with detailed solutions and video explanations across Mathematics, Computer Science, English, Logical Reasoning, and Aptitude. Search and filter to prepare smarter.",
  alternates: {
    canonical: "https://question.maarula.in/questions",
  },
  openGraph: {
    title: "MCA Entrance Question Bank | Mathem Solvex",
    description:
      "Practice 17 years of MCA entrance PYQs (NIMCET, CUET PG & more) with detailed solutions and video explanations.",
    url: "https://question.maarula.in/questions",
    type: "website",
    images: [{ url: "https://question.maarula.in/maarulalogo.png" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "MCA Entrance Question Bank | Mathem Solvex",
    description:
      "Practice 17 years of MCA entrance PYQs (NIMCET, CUET PG & more) with detailed solutions and video explanations.",
    images: ["https://question.maarula.in/maarulalogo.png"],
  },
};

export default async function Page() {
  let initialQuestions = [];
  let initialTotalDocs = 0;
  let initialTotalPages = 1;

  try {
    const res = await fetch(`${API_BASE}/api/questions/public?page=1&limit=10&noOptions=true`, {
      next: { revalidate: 3600 },
    });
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
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://question.maarula.in" },
      { "@type": "ListItem", position: 2, name: "Question Bank" },
    ],
  };

  const webPageLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "MCA Entrance PYQ Question Bank",
    url: "https://question.maarula.in/questions",
    description:
      "Practice 17+ years of MCA entrance PYQs (NIMCET, CUET PG, JAMIA, MAH-CET, AMU, VITMEE) with step-by-step LaTeX and video solutions.",
    isPartOf: { "@type": "WebSite", name: "Mathem Solvex", url: "https://question.maarula.in" },
  };

  const itemListLd =
    initialQuestions.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: initialQuestions.slice(0, 20).map((q, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            url: `https://question.maarula.in/question/${q._id}`,
            name: (q.questionText || "Question").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120),
          })),
        }
      : null;

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Are these questions updated for the latest NIMCET/CUET PG pattern?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. We continuously update question tags and solutions to reflect the latest pattern and syllabus.",
        },
      },
      {
        "@type": "Question",
        name: "Do all questions have solutions or videos?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "All listed questions include detailed step-by-step solutions, and many also include short video explanations.",
        },
      },
      {
        "@type": "Question",
        name: "Can I filter by subject or specific topics?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Use the filters for exam and subject, and the search box for topics, keywords, or formula names.",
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
      <Suspense fallback={null}>
        <ClientComp
          initialQuestions={initialQuestions}
          initialTotalDocs={initialTotalDocs}
          initialTotalPages={initialTotalPages}
          initialPage={1}
        />
      </Suspense>
    </>
  );
}
