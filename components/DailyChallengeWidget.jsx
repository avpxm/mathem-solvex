"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Flame, CheckCircle2, XCircle, ArrowRight, Bookmark, Sparkles } from "lucide-react";
import api from "@/api";
import MathPreview from "@/components/MathPreview";
import {
  getStudySummary,
  recordQuestionAttempt,
  subscribeStudyProgress,
} from "@/lib/studyProgress";
import styles from "./DailyChallengeWidget.module.css";

export default function DailyChallengeWidget() {
  const [daily, setDaily] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [summary, setSummary] = useState({
    bookmarkIds: [],
    mistakeIds: [],
    solvedCorrectIds: [],
    attempts: {},
    streakCount: 0,
    bestStreak: 0,
    solvedToday: false,
  });

  useEffect(() => {
    setSummary(getStudySummary());
    const unsub = subscribeStudyProgress(setSummary);

    let active = true;
    api
      .get("/questions/daily")
      .then((res) => {
        if (!active) return;
        const q = res?.data?.question || null;
        if (q?._id) {
          setDaily({ dateKey: res.data.dateKey, question: q });
          const current = getStudySummary();
          const prevAttempt = current.attempts?.[String(q._id)];
          if (prevAttempt && typeof prevAttempt.selectedOption === "number") {
            setSelectedIdx(prevAttempt.selectedOption);
          }
        }
      })
      .catch(() => {
        // Silently skip if API is offline
      });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const q = daily?.question;
  if (!q) return null;

  const isAnswered = selectedIdx !== null;
  const chosenOpt = isAnswered ? q.options?.[selectedIdx] : null;
  const isCorrect = Boolean(chosenOpt?.isCorrect);

  const handleChoose = (idx) => {
    if (isAnswered || !q?._id) return;
    setSelectedIdx(idx);
    const right = Boolean(q.options?.[idx]?.isCorrect);
    recordQuestionAttempt(q._id, right ? "correct" : "wrong", idx);
  };

  return (
    <section className={styles.wrapper} aria-label="Question of the Day and Study Streak">
      <div className={styles.card}>
        <div className={styles.topBar}>
          <div className={styles.titleGroup}>
            <span className={styles.kicker}>
              <Sparkles size={14} aria-hidden="true" /> Question of the Day
            </span>
            <div className={styles.metaChips}>
              {q.exam && <span className={styles.metaChip}>{q.exam}</span>}
              {q.subject && <span className={styles.metaChip}>{q.subject}</span>}
              {q.topic && <span className={styles.metaChip}>{q.topic}</span>}
              {q.year && <span className={styles.metaChip}>{q.year}</span>}
            </div>
          </div>

          <div className={styles.streakBox}>
            <span
              className={`${styles.streakPill} ${
                summary.streakCount > 0 ? styles.streakActive : ""
              }`}
              title={`Best Streak: ${summary.bestStreak} days`}
            >
              <Flame size={15} aria-hidden="true" />
              {summary.streakCount} Day{summary.streakCount === 1 ? "" : "s"} Streak
            </span>
            {summary.solvedCorrectIds.length > 0 && (
              <Link href="/questions" className={styles.miniStat}>
                ✓ {summary.solvedCorrectIds.length} Solved
              </Link>
            )}
            {summary.bookmarkIds.length > 0 && (
              <Link href="/questions" className={styles.miniStat}>
                <Bookmark size={12} aria-hidden="true" /> {summary.bookmarkIds.length}
              </Link>
            )}
          </div>
        </div>

        <div className={styles.questionText}>
          <MathPreview latexString={q.questionText || ""} />
        </div>

        {Array.isArray(q.options) && q.options.length > 0 && (
          <div className={styles.optionsGrid}>
            {q.options.map((opt, idx) => {
              let cls = styles.optionBtn;
              if (isAnswered) {
                if (opt?.isCorrect) cls += ` ${styles.optionCorrect}`;
                else if (idx === selectedIdx) cls += ` ${styles.optionWrong}`;
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleChoose(idx)}
                  disabled={isAnswered}
                  className={cls}
                >
                  <span className={styles.optLetter}>{String.fromCharCode(65 + idx)}</span>
                  <div className={styles.optText}>
                    <MathPreview latexString={opt?.text || ""} />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className={styles.footerRow}>
          {isAnswered ? (
            <div className={`${styles.feedback} ${isCorrect ? styles.feedbackOk : styles.feedbackBad}`}>
              {isCorrect ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
              <span>
                {isCorrect
                  ? "Spot on! Streak updated for today."
                  : "Good try — review the step-by-step solution."}
              </span>
            </div>
          ) : (
            <span className={styles.promptHint}>Pick an option above to log today&apos;s streak.</span>
          )}

          <Link href={`/question/${q._id}`} className={styles.solutionLink}>
            View Solution &amp; Ask AI <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
