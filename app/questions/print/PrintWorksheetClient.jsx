"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Printer, Columns, CheckSquare, ListOrdered } from "lucide-react";
import api from "@/api";
import MathPreview from "@/components/MathPreview";
import SmartImage from "@/components/SmartImage";
import styles from "./PrintWorksheet.module.css";

const SECTION_ORDER = {
  mathematics: 1,
  math: 1,
  "analytical ability & logical reasoning": 2,
  "logical reasoning": 2,
  reasoning: 2,
  "computer awareness": 3,
  "computer science": 3,
  computer: 3,
  "general english": 4,
  english: 4,
};

export default function PrintWorksheetClient() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const exam = searchParams.get("exam") || "";
  const subject = searchParams.get("subject") || "";
  const topic = searchParams.get("topic") || "";
  const year = searchParams.get("year") || "";
  const search = searchParams.get("search") || "";
  const ids = searchParams.get("ids") || "";
  const initialLimit = parseInt(searchParams.get("limit") || "50", 10) || 50;

  const [limit, setLimit] = useState(Math.min(Math.max(initialLimit, 10), 200));
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Print customization toggles
  const [showOptions, setShowOptions] = useState(true);
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
  const [twoColumn, setTwoColumn] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = {
      page: 1,
      limit,
      sort: "questionNumber",
    };
    if (exam) params.exam = exam;
    if (subject) params.subject = subject;
    if (topic) params.topic = topic;
    if (year) params.year = year;
    if (search) params.search = search;
    if (ids) params.ids = ids;

    api
      .get("/questions/public", { params, signal: controller.signal })
      .then((res) => {
        const list = Array.isArray(res?.data?.questions) ? [...res.data.questions] : [];
        list.sort((a, b) => {
          const wA = SECTION_ORDER[(a.subject || "").toLowerCase()] || 99;
          const wB = SECTION_ORDER[(b.subject || "").toLowerCase()] || 99;
          if (wA !== wB) return wA - wB;
          return (parseInt(a.questionNumber, 10) || 0) - (parseInt(b.questionNumber, 10) || 0);
        });
        setQuestions(list);
      })
      .catch((err) => {
        if (err?.name !== "CanceledError" && err?.message !== "canceled") {
          console.error("Failed to fetch printable worksheet:", err);
          setError("Could not load questions for printing. Please retry.");
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [exam, subject, topic, year, search, ids, limit]);

  const worksheetTitle = useMemo(() => {
    if (ids) return "Custom Revision Question Set";
    const parts = [exam, year, subject, topic].filter(Boolean);
    if (search) parts.push(`"${search}"`);
    return parts.length > 0 ? `${parts.join(" — ")} Practice Worksheet` : "MCA Entrance PYQ Worksheet";
  }, [exam, year, subject, topic, search, ids]);

  const answerKey = useMemo(
    () =>
      questions.map((q, idx) => {
        const correctIdx = Array.isArray(q.options) ? q.options.findIndex((o) => o?.isCorrect) : -1;
        const letter = correctIdx >= 0 ? String.fromCharCode(65 + correctIdx) : "—";
        return { num: idx + 1, letter, topic: q.topic || q.subject || "" };
      }),
    [questions]
  );

  return (
    <div className={styles.pageShell}>
      {/* Screen-only toolbar */}
      <div className={styles.toolbar} role="region" aria-label="Worksheet Print Controls">
        <div className={styles.toolbarLeft}>
          <button type="button" onClick={() => router.back()} className={styles.backBtn}>
            <ArrowLeft size={16} /> Back
          </button>
          <span className={styles.countBadge}>
            {loading ? "Loading..." : `${questions.length} Questions`}
          </span>
        </div>

        <div className={styles.toolbarControls}>
          {!ids && (
            <label className={styles.controlLabel}>
              Questions:
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className={styles.limitSelect}
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={() => setShowOptions((v) => !v)}
            aria-pressed={showOptions}
            className={`${styles.toggleBtn} ${showOptions ? styles.toggleBtnActive : ""}`}
          >
            <ListOrdered size={15} /> Options
          </button>

          <button
            type="button"
            onClick={() => setIncludeAnswerKey((v) => !v)}
            aria-pressed={includeAnswerKey}
            className={`${styles.toggleBtn} ${includeAnswerKey ? styles.toggleBtnActive : ""}`}
          >
            <CheckSquare size={15} /> Answer Key
          </button>

          <button
            type="button"
            onClick={() => setTwoColumn((v) => !v)}
            aria-pressed={twoColumn}
            className={`${styles.toggleBtn} ${twoColumn ? styles.toggleBtnActive : ""}`}
          >
            <Columns size={15} /> {twoColumn ? "2-Col" : "1-Col"}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={loading || questions.length === 0}
            className={styles.printBtn}
          >
            <Printer size={16} /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable Sheet */}
      <article className={styles.sheet}>
        <header className={styles.sheetHeader}>
          <div>
            <div className={styles.brandLine}>Mathem Solvex · Maarula Classes (question.maarula.in)</div>
            <h1 className={styles.sheetTitle}>{worksheetTitle}</h1>
          </div>
          <div className={styles.studentMetaBox}>
            <div>Name: _______________________</div>
            <div>Date: ____________ &nbsp; Score: ____ / {questions.length}</div>
          </div>
        </header>

        {loading ? (
          <div className={styles.stateBox}>Loading worksheet questions...</div>
        ) : error ? (
          <div className={styles.stateBox}>
            <p>{error}</p>
            <Link href="/questions" className={styles.fallbackLink}>
              Return to Question Bank
            </Link>
          </div>
        ) : questions.length === 0 ? (
          <div className={styles.stateBox}>
            <p>No questions matched these filters.</p>
            <Link href="/questions" className={styles.fallbackLink}>
              Browse Question Bank
            </Link>
          </div>
        ) : (
          <>
            <ol className={`${styles.questionList} ${twoColumn ? styles.twoColGrid : ""}`}>
              {questions.map((q, idx) => (
                <li key={q._id || idx} className={styles.questionItem}>
                  <div className={styles.qHeader}>
                    <span className={styles.qNum}>Q{idx + 1}.</span>
                    <span className={styles.qTags}>
                      {[q.exam, q.year, q.subject, q.topic].filter(Boolean).join(" · ")}
                    </span>
                  </div>

                  <div className={styles.qBody}>
                    <MathPreview latexString={q.questionText || ""} />
                    {(q.questionImageURL || q.questionImage) && (
                      <div className={styles.qImageWrap}>
                        <SmartImage
                          src={q.questionImageURL || q.questionImage}
                          alt={`Question ${idx + 1} figure`}
                          width={500}
                          height={280}
                          style={{ maxWidth: "100%", height: "auto" }}
                        />
                      </div>
                    )}
                  </div>

                  {showOptions && Array.isArray(q.options) && q.options.length > 0 && (
                    <div className={styles.optionsList}>
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className={styles.optionRow}>
                          <span className={styles.optLetter}>
                            ({String.fromCharCode(65 + optIdx)})
                          </span>
                          <div className={styles.optBody}>
                            <MathPreview latexString={typeof opt === "string" ? opt : opt?.text || ""} />
                            {opt?.imageURL && (
                              <SmartImage
                                src={opt.imageURL}
                                alt={`Option ${String.fromCharCode(65 + optIdx)}`}
                                width={220}
                                height={140}
                                style={{ maxWidth: "100%", height: "auto", marginTop: 4 }}
                              />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ol>

            {includeAnswerKey && answerKey.length > 0 && (
              <section className={styles.answerKeySection} aria-label="Answer Key">
                <h2 className={styles.answerKeyTitle}>Answer Key — {worksheetTitle}</h2>
                <div className={styles.answerKeyGrid}>
                  {answerKey.map((item) => (
                    <div key={item.num} className={styles.answerCell}>
                      <span className={styles.ansNum}>Q{item.num}</span>
                      <strong className={styles.ansLetter}>{item.letter}</strong>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </article>
    </div>
  );
}
