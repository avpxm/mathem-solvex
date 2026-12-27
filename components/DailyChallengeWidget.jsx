"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Flame, CheckCircle2, XCircle, ArrowRight, Bookmark, Sparkles } from "lucide-react";
import api from "@/api";
import MathPreview from "@/components/MathPreview";
import SmartImage from "@/components/SmartImage";
import {
  getStudySummary,
  recordQuestionAttempt,
  subscribeStudyProgress,
  toggleQuestionBookmark,
} from "@/lib/studyProgress";
import styles from "./DailyChallengeWidget.module.css";

const getIstDateKey = () =>
  new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);

const formatDisplayDate = (dateKey) => {
  if (!dateKey) return "";
  try {
    const [y, m, d] = dateKey.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  } catch {
    return dateKey;
  }
};

export default function DailyChallengeWidget({ inline = false }) {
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
    const todayKey = getIstDateKey();
    api
      .get("/questions/daily", { params: { d: todayKey } })
      .then((res) => {
        if (!active) return;
        const q = res?.data?.question || null;
        if (q?._id) {
          setDaily({ dateKey: res.data.dateKey || todayKey, question: q });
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

  const qId = String(q._id);
  const isBookmarked = summary.bookmarkIds.includes(qId);
  const isAnswered = selectedIdx !== null;
  const chosenOpt = isAnswered ? q.options?.[selectedIdx] : null;
  const isCorrect = Boolean(chosenOpt?.isCorrect);

  const handleChoose = (idx) => {
    if (isAnswered || !q?._id) return;
    setSelectedIdx(idx);
    const right = Boolean(q.options?.[idx]?.isCorrect);
    recordQuestionAttempt(q._id, right ? "correct" : "wrong", idx);
  };

  const displayDate = formatDisplayDate(daily?.dateKey);

  return (
    <section
      className={inline ? styles.wrapperInline : styles.wrapper}
      aria-label="Question of the Day and Study Streak"
    >
      <div className={styles.card}>
        <div className={styles.topBar}>
          <div className={styles.titleGroup}>
            <span className={styles.kicker}>
              <Sparkles size={14} aria-hidden="true" />
              Question of the Day{displayDate ? ` · ${displayDate}` : ""}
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
            <button
              type="button"
              onClick={() => toggleQuestionBookmark(qId)}
              aria-pressed={isBookmarked}
              aria-label={isBookmarked ? "Remove bookmark" : "Bookmark Question of the Day"}
              className={`${styles.bookmarkBtn} ${isBookmarked ? styles.bookmarkBtnActive : ""}`}
              title={isBookmarked ? "Bookmarked" : "Bookmark for revision"}
            >
              <Bookmark size={14} fill={isBookmarked ? "currentColor" : "none"} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className={styles.questionText}>
          <MathPreview latexString={q.questionText || ""} />
          {q.questionImageURL && (
            <div className={styles.qImageWrap}>
              <SmartImage
                src={q.questionImageURL}
                alt="Question of the Day figure"
                width={540}
                height={280}
                style={{ maxWidth: "100%", height: "auto", borderRadius: 10 }}
              />
            </div>
          )}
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
            <span className={styles.promptHint}>Changes daily at 12:00 AM IST · Pick an option to build your streak.</span>
          )}

          <Link href={`/question/${q._id}`} prefetch={false} className={styles.solutionLink}>
            View Solution &amp; Ask AI <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
