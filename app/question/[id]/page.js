/**
 * /app/question/[id]/page.js  — Server Component (RSC)
 *
 * SEO Goals:
 *  - All question content present in initial HTML (no client-side fetch)
 *  - Math pre-rendered via KaTeX (server-side) — no MathJax needed for crawlers
 *  - Full schema.org QAPage + FAQPage JSON-LD with explanation text
 *  - Semantic HTML: <article>, <h1>, <section>, <aside>
 *  - Crawlable without JavaScript
 *  - Client interactivity (option selection, explanation toggle) isolated in QuestionInteractions.jsx
 *  - SSG via generateStaticParams for popular question IDs
 *  - Internal linking: same-topic / same-exam / topic-chip sidebar links
 */

import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import Breadcrumb from '@/components/Breadcrumb';
import ServerMathContent from '@/components/ServerMathContent';
import QuestionInteractions from './QuestionInteractions';
import { renderMathSSR, toPlainTextSSR } from '@/utils/renderMathSSR';
import { sanitizeHtml } from '@/utils/sanitizeHtml';
import { toTopicSlug } from '@/lib/topicsCatalog';
import { API_BASE } from '@/lib/config';
import styles from './SingleQuestionPage.module.css';

function formatSidebarSnippet(raw = '', maxLen = 100) {
  const clean = String(raw)
    .replace(/<\/(td|th|tr|p|div|h[1-6]|li)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (clean.length <= maxLen) return renderMathSSR(clean);

  // Avoid slicing inside LaTeX delimiters ($...$, $$...$$, \(...\), \[...\])
  const tokenRegex = /(\$\$[\s\S]*?\$\$|\$[^\n$]+?\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\))/g;
  let out = '';
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(clean)) !== null) {
    const prose = clean.slice(lastIndex, match.index);
    if (out.length + prose.length >= maxLen) {
      out += prose.slice(0, Math.max(0, maxLen - out.length)).trimEnd() + '…';
      return renderMathSSR(out);
    }
    out += prose;
    const mathTok = match[0];
    if (out.length + mathTok.length > maxLen + 20) {
      out = out.trimEnd() + '…';
      return renderMathSSR(out);
    }
    out += mathTok;
    lastIndex = tokenRegex.lastIndex;
  }

  const tail = clean.slice(lastIndex);
  if (out.length + tail.length > maxLen) {
    out += tail.slice(0, Math.max(0, maxLen - out.length)).trimEnd() + '…';
  } else {
    out += tail;
  }
  return renderMathSSR(out);
}


const SITE_URL = 'https://question.maarula.in';

export const revalidate = 86400;
export const dynamicParams = true;

/* ─────────────────────── generateStaticParams (SSG) ─────────────────────── */
/**
 * Pre-renders popular question pages at build time (ISR-compatible).
 * Falls back to on-demand SSR for any ID not in this list.
 * Extend by pulling more IDs from your API in CI.
 */
export async function generateStaticParams() {
  try {
    const res = await fetch(
      `${API_BASE}/api/questions/public?limit=150`,
      { next: { revalidate: 86400 } },
    );
    if (!res.ok) return [];
    const data = await res.json();
    const items = Array.isArray(data) ? data : (data?.questions ?? []);
    return items.slice(0, 150).map((q) => ({ id: String(q._id) }));
  } catch {
    // API unavailable at build time — skip SSG gracefully
    return [];
  }
}

/* ─────────────────────────── generateMetadata ─────────────────────────── */
export async function generateMetadata({ params }) {
  const { id } = await params;

  try {
    const res = await fetch(`${API_BASE}/api/questions/public/${id}`, {
      next: { revalidate: 86400 },
    });
    const question = await res.json();

    if (!question?.questionText) return { title: 'Question Not Found' };

    const plainText = toPlainTextSSR(question.questionText).slice(0, 160);
    const titleSnippet = plainText.slice(0, 65);
    const examLabel = question.exam || 'MCA Entrance';
    const subjectLabel = question.subject || '';
    const yearLabel = question.year || '';

    const title = `${examLabel} ${yearLabel} ${subjectLabel} PYQ — ${titleSnippet}…`;
    const description = `Practice this ${subjectLabel} question from ${examLabel} ${yearLabel} with step-by-step solution and video explanation. ${plainText}`;
    const image =
      question.questionImageURL ||
      `${SITE_URL}/maarulalogo.png`;
    const url = `${SITE_URL}/question/${id}`;

    return {
      title,
      description,
      alternates: { canonical: url },
      openGraph: {
        title: `${title} | Mathem Solvex`,
        description,
        url,
        images: [{ url: image }],
        type: 'article',
        siteName: 'Mathem Solvex by Maarula Classes',
      },
      twitter: {
        card: 'summary_large_image',
        title: `${title} | Mathem Solvex`,
        description,
        images: [image],
      },
    };
  } catch {
    return { title: 'Question PYQ Solutions' };
  }
}

/* ─────────────────────────── JSON-LD builders ────────────────────────── */

/** QAPage schema — primary structured data for this question page */
function buildQAPageJsonLd(q, id) {
  const plainQ = toPlainTextSSR(q.questionText).slice(0, 500);
  const correctOpt = q.options?.find((o) => o.isCorrect);
  const correctText = correctOpt
    ? toPlainTextSSR(correctOpt.text).slice(0, 300)
    : 'Correct answer available in explanation section';
  const explanationText = q.explanationText
    ? toPlainTextSSR(q.explanationText).slice(0, 800)
    : '';

  const answerBody = [
    correctText,
    explanationText ? `Explanation: ${explanationText}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    '@context': 'https://schema.org',
    '@type': 'QAPage',
    name: `${q.exam || 'MCA'} ${q.year || ''} ${q.subject || ''} Question`,
    url: `${SITE_URL}/question/${id}`,
    mainEntity: {
      '@type': 'Question',
      name: plainQ,
      text: plainQ,
      answerCount: 1,
      datePublished: q.createdAt || new Date().toISOString(),
      author: {
        '@type': 'Person',
        name: 'Vivek Kumar'
      },
      acceptedAnswer: {
        '@type': 'Answer',
        text: answerBody || 'Refer explanation section for detailed solution.',
        url: `${SITE_URL}/question/${id}#explanation-section`,
        author: {
          '@type': 'Person',
          name: 'Vivek Kumar'
        }
      },
    },
    about: {
      '@type': 'Thing',
      name: q.subject || q.topic || 'MCA Entrance',
    },
    provider: {
      '@type': 'Organization',
      name: 'Maarula Classes',
      url: 'https://maarula.in',
    },
  };
}

/**
 * FAQPage schema — supplements QAPage with contextual prep FAQs.
 * Google can surface these as rich results in SERPs alongside the QAPage entry.
 * Having both schemas on one page is valid per Google's guidelines.
 */
function buildFAQJsonLd(q) {
  const exam = q.exam || 'MCA entrance';
  const subject = q.subject || 'Mathematics';
  const year = q.year ? ` ${q.year}` : '';

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: `How do I solve ${exam}${year} ${subject} questions?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Practice ${exam}${year} ${subject} previous year questions with step-by-step solutions on Mathem Solvex. Each question includes a detailed explanation and video solution to help you master the concept quickly.`,
        },
      },
      {
        '@type': 'Question',
        name: `What is the difficulty level of ${exam} ${subject} questions?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `${exam} ${subject} questions range from moderate to advanced difficulty. Consistent practice with official previous year papers and topic-wise drills on Mathem Solvex is the most effective preparation strategy.`,
        },
      },
      {
        '@type': 'Question',
        name: `Are ${exam} previous year papers available for free?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Yes. Mathem Solvex provides free access to ${exam} previous year question papers and topic-wise PDFs. You can download them or attempt them as timed live mock tests directly on the platform.`,
        },
      },
    ],
  };
}


/* ──────────────────────────── Page Component ─────────────────────────── */
export default async function Page({ params }) {
  const resolvedParams = await params;
  const { id } = resolvedParams;

  /* ── Fetch data once on the server ── */
  let question = null;
  let related = [];
  let isPermanentNotFound = false;

  try {
    const [qRes, rRes] = await Promise.all([
      fetch(`${API_BASE}/api/questions/public/${id}`, { next: { revalidate: 86400 } }),
      fetch(`${API_BASE}/api/questions/public/${id}/related`, { next: { revalidate: 86400 } }),
    ]);
    if (qRes.status === 404 || qRes.status === 400) {
      isPermanentNotFound = true;
    } else if (qRes.ok) {
      question = await qRes.json();
      if (!question?.questionText) isPermanentNotFound = true;
    }
    if (rRes.ok) {
      const rData = await rRes.json();
      related = Array.isArray(rData) ? rData : [];
    }
  } catch {
    // Transient API failure handled below
  }

  if (isPermanentNotFound) {
    notFound();
  }

  /* ── Pre-render math server-side with KaTeX ── */
  const questionHtml = question?.questionText ? renderMathSSR(question.questionText) : '';
  const optionHtmlList = question?.options?.map((o) => renderMathSSR(o.text || '')) ?? [];
  const explanationHtml = question?.explanationText
    ? renderMathSSR(question.explanationText)
    : '';

  /* ── Build JSON-LD ── */
  const jsonLd = question?.questionText ? buildQAPageJsonLd(question, id) : null;
  const faqJsonLd = question?.questionText ? buildFAQJsonLd(question) : null;

  /* ── Unavailable fallback state (no Soft 404 indexing) ── */
  if (!question?.questionText) {
    notFound();
  }

  const examLabel = question.exam || 'Exam';
  const subjectLabel = question.subject || 'Subject';
  const yearLabel = question.year || '';
  const questionNumber = question.questionNumber || id.slice(-6);

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Questions', item: `${SITE_URL}/questions` },
      { '@type': 'ListItem', position: 3, name: examLabel, item: `${SITE_URL}/questions?exam=${encodeURIComponent(examLabel)}` },
      { '@type': 'ListItem', position: 4, name: subjectLabel, item: `${SITE_URL}/questions?exam=${encodeURIComponent(examLabel)}&subject=${encodeURIComponent(subjectLabel)}` },
      { '@type': 'ListItem', position: 5, name: `Q. ${questionNumber}`, item: `${SITE_URL}/question/${id}` },
    ],
  };

  return (
    <>
      {/* ── Structured Data: BreadcrumbList ── */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {/* ── Structured Data: QAPage ── */}
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {/* ── Structured Data: FAQPage (alongside QAPage) ── */}
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}

      <div className={styles.pageLayout}>
        {/* ══════════ MAIN CONTENT ══════════ */}
        <div className={styles.mainContent}>

          {/* Breadcrumb navigation */}
          <Breadcrumb
            items={[
              { label: 'Home', href: '/' },
              { label: 'Questions', href: '/questions' },
              { label: examLabel, href: `/questions?exam=${encodeURIComponent(examLabel)}` },
              {
                label: subjectLabel,
                href: `/questions?exam=${encodeURIComponent(examLabel)}&subject=${encodeURIComponent(subjectLabel)}`,
              },
              { label: `Q. ${questionNumber}` },
            ]}
          />

          {/* Keyboard shortcut tips */}
          <div className={styles.tipBar} aria-label="Keyboard shortcuts">
            <strong>Tip:</strong>
            <span><span className={styles.kbd}>A–D</span> to answer</span>
            <span><span className={styles.kbd}>E</span> for explanation</span>
            <span><span className={styles.kbd}>V</span> for video</span>
            <span><span className={styles.kbd}>S</span> to reveal answer</span>
            <span><span className={styles.kbd}>B</span> to bookmark</span>
          </div>

          {/* ── Question card ── */}
          <article className={styles.questionCard} itemScope itemType="https://schema.org/Question">

            {/* Semantic header: h1 for primary content */}
            <header className={styles.questionHeader}>
              <h1 className={styles.questionH1} itemProp="name">
                {examLabel} {yearLabel} — {subjectLabel}{question.topic ? ` (${question.topic})` : ''} PYQ
              </h1>
              <span className={styles.questionMeta} aria-label="Exam metadata">
                {examLabel} | {subjectLabel} | {yearLabel}
              </span>
            </header>

            {/* Question body — server-rendered KaTeX math, crawlable */}
            <section
              className={styles.questionBody}
              aria-label="Question"
              itemProp="text"
            >
              <ServerMathContent html={questionHtml} />
            </section>

            {/* Question image (if any) */}
            {question.questionImageURL && (
              <Image
                src={question.questionImageURL}
                alt={`Diagram for ${examLabel} ${yearLabel} ${subjectLabel} question`}
                className={styles.mainImage}
                width={800}
                height={400}
                unoptimized
                loading="lazy"
                decoding="async"
                style={{ width: '100%', height: 'auto' }}
              />
            )}

            {/* Options header */}
            <h2 className={styles.optionsHeader} id="options-heading">
              Choose the correct answer:
            </h2>

            {/* Correct answer — crawlable, hidden visually */}
            {(() => {
              const correctIdx = question.options?.findIndex((o) => o.isCorrect);
              return correctIdx >= 0 ? (
                <section
                  className={styles.seoOnly}
                  aria-hidden="true"
                  id="seo-answer"
                  itemScope
                  itemType="https://schema.org/Answer"
                >
                  <span itemProp="text">
                    Correct Answer:{' '}
                    <span
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(optionHtmlList[correctIdx]) }}
                    />
                  </span>
                </section>
              ) : null;
            })()}

            {/* Explanation — crawlable, hidden visually (interactive version below) */}
            {explanationHtml && (
              <section
                className={styles.seoOnly}
                aria-hidden="true"
                id="seo-explanation"
              >
                <h3>Explanation</h3>
                <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(explanationHtml) }} />
              </section>
            )}

            {/* ── Client-side interactions (option buttons, explanation toggle) ── */}
            <QuestionInteractions
              question={question}
              optionHtmlList={optionHtmlList}
              explanationHtml={explanationHtml}
              related={related}
            />
          </article>

        </div>

        {/* ══════════ SIDEBAR ══════════ */}
        <aside className={styles.sidebar} aria-label="Related content">

          {/* ── Related questions (same topic from API) ── */}
          {related.length > 0 && (
            <section className={styles.sidebarBlock}>
              <h2 className={styles.sidebarBlock_h}>Same Topic Questions</h2>
              <nav aria-label="Same topic questions">
                {related.slice(0, 6).map((r) => (
                  <Link
                    key={r._id}
                    href={`/question/${r._id}`}
                    prefetch={false}
                    className={styles.relatedItem}
                  >
                    {/* Label chips for exam/year context */}
                    {(r.exam || r.year) && (
                      <span className={styles.relatedChip}>
                        {r.exam}{r.year ? ` '${String(r.year).slice(-2)}` : ''}
                      </span>
                    )}
                    <span
                      dangerouslySetInnerHTML={{
                        __html: sanitizeHtml(formatSidebarSnippet(r.questionText || '', 100)),
                      }}
                    />
                  </Link>
                ))}
              </nav>
            </section>
          )}

          {/* ── Internal linking: topic + exam filtered ── */}
          <section
            className={styles.sidebarBlock}
            style={{ marginTop: related.length > 0 ? '20px' : 0 }}
          >
            <h2 className={styles.sidebarBlock_h}>Explore More</h2>
            <nav
              aria-label="Explore more practice links"
              className={styles.exploreNav}
            >
              {/* 1. Topic-scoped SEO Hub link (most specific) */}
              {question.topic && question.subject && (
                <Link
                  href={`/topics/${encodeURIComponent(toTopicSlug(question.subject))}/${encodeURIComponent(toTopicSlug(question.topic))}`}
                  prefetch={false}
                  className={`${styles.relatedItem} ${styles.relatedItemStrong}`}
                >
                  <span className={styles.relatedChip} style={{ background: 'var(--primary)', color: '#fff' }}>Topic</span>
                  All "{question.topic}" PYQs →
                </Link>
              )}

              {/* 2. Subject-scoped link */}
              {question.subject && (
                <Link
                  href={`/questions?exam=${encodeURIComponent(question.exam || '')}&subject=${encodeURIComponent(question.subject)}`}
                  prefetch={false}
                  className={`${styles.relatedItem} ${styles.relatedItemStrong}`}
                >
                  <span className={styles.relatedChip}>Subject</span>
                  More {question.subject} Questions →
                </Link>
              )}

              {/* 3. Year-paper link */}
              {question.year && question.exam && (
                <Link
                  href={`/questions?exam=${encodeURIComponent(question.exam)}&year=${encodeURIComponent(question.year)}`}
                  prefetch={false}
                  className={`${styles.relatedItem} ${styles.relatedItemStrong}`}
                >
                  <span className={styles.relatedChip}>Year</span>
                  {question.exam} {question.year} Paper →
                </Link>
              )}

              {/* 4. All exam questions */}
              {question.exam && (
                <Link
                  href={`/questions?exam=${encodeURIComponent(question.exam)}`}
                  prefetch={false}
                  className={styles.relatedItem}
                >
                  All {question.exam} Questions →
                </Link>
              )}

              {/* 5. Cross-links to other site sections */}
              <Link href="/resources" prefetch={false} className={styles.relatedItem}>
                📄 Download {question.exam || ''} PYQ Papers →
              </Link>
              <Link href="/articles" className={styles.relatedItem}>
                📝 Preparation Tips & Articles →
              </Link>
            </nav>
          </section>
        </aside>
      </div>
    </>
  );
}
