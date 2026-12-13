"use client";
/**
 * QuestionInteractions — Client Component
 *
 * Handles all interactive state for the question page:
 *  - Option selection and submission
 *  - Explanation toggle
 *  - Video toggle
 *  - Keyboard shortcuts
 *
 * Core content (question text, options text, explanation text) is
 * rendered server-side in page.js and passed here as pre-rendered HTML.
 * This component only controls visibility / UI state.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Bookmark, CheckCircle2, AlertCircle, Eye, Flag } from 'lucide-react';
import ServerMathContent from '@/components/ServerMathContent';
import SmartImage from '@/components/SmartImage';
/* PERF: Removed dead reRenderMathJax import — KaTeX is server-rendered, no client re-rendering needed */
import styles from './SingleQuestionPage.module.css';
import * as gtag from '@/lib/gtag';
import {
  getStudyProgress,
  recordQuestionAttempt,
  subscribeStudyProgress,
  toggleQuestionBookmark,
} from '@/lib/studyProgress';

const ReactPlayer = dynamic(() => import('react-player'), { ssr: false });

const formatVideoURL = (url) => {
  if (!url || typeof url !== 'string') return '';
  const cleanUrl = url.trim();
  const liveMatch = cleanUrl.match(/https?:\/\/(?:www\.)?youtube\.com\/live\/([a-zA-Z0-9_-]+)/i);
  if (liveMatch) return `https://www.youtube.com/watch?v=${liveMatch[1]}`;
  const shortsMatch = cleanUrl.match(/https?:\/\/(?:www\.)?youtube\.com\/shorts\/([a-zA-Z0-9_-]+)/i);
  if (shortsMatch) return `https://www.youtube.com/watch?v=${shortsMatch[1]}`;
  return cleanUrl;
};
const AITutor = dynamic(() => import('@/components/AITutor'), { ssr: false });

/**
 * @param {object} props
 * @param {object}   props.question          - Raw question object from API
 * @param {string[]} props.optionHtmlList    - Pre-rendered KaTeX HTML for each option
 * @param {string}   props.explanationHtml   - Pre-rendered KaTeX HTML for explanation
 * @param {object[]} props.related           - Related questions array
 */
export default function QuestionInteractions({
  question,
  optionHtmlList,
  explanationHtml,
  related,
}) {
  const [selectedOption, setSelectedOption] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [savedStatus, setSavedStatus] = useState(null);

  const feedbackRef = useRef(null);

  const syncProgressState = useCallback(() => {
    if (!question?._id) return;
    const id = String(question._id);
    const progress = getStudyProgress();
    setBookmarked(progress.bookmarks.includes(id));
    setSavedStatus(progress.attempts[id]?.status || null);
  }, [question?._id]);

  useEffect(() => {
    syncProgressState();
    return subscribeStudyProgress(syncProgressState);
  }, [syncProgressState]);

  const handleToggleBookmark = useCallback(() => {
    if (!question?._id) return;
    const { bookmarked: nextState } = toggleQuestionBookmark(question._id);
    setBookmarked(nextState);
  }, [question?._id]);

  /* ── Keyboard shortcuts ── */
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;

      const k = e.key.toLowerCase();
      if (['1', '2', '3', '4', 'a', 'b', 'c', 'd'].includes(k) && !isSubmitted) {
        let idx;
        if (['1', '2', '3', '4'].includes(k)) idx = Number(k) - 1;
        else idx = { a: 0, b: 1, c: 2, d: 3 }[k];

        if (idx < (question?.options?.length ?? 0)) {
          e.preventDefault();
          handleOptionSelect(idx);
        }
      }
      if (k === 'e') { e.preventDefault(); toggleExplanation(); }
      if (k === 'v' && question?.videoURL) { e.preventDefault(); setShowVideo(s => !s); }
      if (k === 's') { e.preventDefault(); revealAnswer(); }
      if (k === 'b' && question?._id) { e.preventDefault(); handleToggleBookmark(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question, isSubmitted, handleToggleBookmark]);

  const handleOptionSelect = (idx) => {
    if (isSubmitted) return;
    const optionCorrect = question?.options?.[idx]?.isCorrect || false;
    setSelectedOption(idx);
    setIsSubmitted(true);
    setShowExplanation(true);

    if (question?._id) {
      recordQuestionAttempt(question._id, optionCorrect ? 'correct' : 'wrong', idx);
      setSavedStatus(optionCorrect ? 'correct' : 'wrong');
    }
    
    // Track Question Solve
    gtag.event('question_solve', {
      question_id: question?._id,
      is_correct: optionCorrect,
      exam_name: question?.exam
    });

    setTimeout(() => feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
  };

  const toggleExplanation = () => {
    const nextState = !showExplanation;
    setShowExplanation(nextState);
    
    if (nextState) {
      gtag.event('explanation_view', {
        question_id: question?._id
      });
    }


  };

  const revealAnswer = () => {
    setIsSubmitted(true);
    setShowExplanation(true);

    if (question?._id) {
      recordQuestionAttempt(question._id, 'revealed', null);
      setSavedStatus((prev) => (prev === 'correct' || prev === 'wrong' ? prev : 'revealed'));
    }
    
    // Track Answer Reveal
    gtag.event('question_reveal', {
      question_id: question?._id
    });


    setTimeout(() => feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
  };

  const isCorrect = question?.options?.[selectedOption]?.isCorrect || false;

  return (
    <>
      <AITutor questionId={question?._id} question={question} />

      {/* ── Study progress & bookmark bar ── */}
      {question?._id && (
        <div className={styles.studyBar}>
          <div className={styles.studyStatusGroup}>
            {savedStatus === 'correct' && (
              <span className={`${styles.studyBadge} ${styles.studyBadgeCorrect}`}>
                <CheckCircle2 size={14} aria-hidden="true" /> Solved Previously
              </span>
            )}
            {savedStatus === 'wrong' && (
              <span className={`${styles.studyBadge} ${styles.studyBadgeWrong}`}>
                <AlertCircle size={14} aria-hidden="true" /> In Mistakes Deck
              </span>
            )}
            {savedStatus === 'revealed' && (
              <span className={`${styles.studyBadge} ${styles.studyBadgeRevealed}`}>
                <Eye size={14} aria-hidden="true" /> Viewed Answer
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-pressed={bookmarked}
            className={`${styles.bookmarkBtn} ${bookmarked ? styles.bookmarkBtnActive : ''}`}
            title="Bookmark for revision (Shortcut: B)"
          >
            <Bookmark size={15} fill={bookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
            <span>{bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
          </button>
        </div>
      )}

      {/* ── Options (interactive buttons wrapping server-rendered content) ── */}
      <section aria-label="Answer options" className={styles.optionsGrid}>
        {question?.options?.map((opt, idx) => {
          let cls = styles.optionButton;
          if (isSubmitted) {
            if (opt.isCorrect) cls += ` ${styles.correct}`;
            else if (idx === selectedOption) cls += ` ${styles.incorrect}`;
          } else if (idx === selectedOption) {
            cls += ` ${styles.selected}`;
          }
          return (
            <button
              key={idx}
              className={cls}
              onClick={() => handleOptionSelect(idx)}
              disabled={isSubmitted}
              aria-label={`Option ${String.fromCharCode(65 + idx)}`}
              aria-pressed={idx === selectedOption}
            >
              <span className={styles.optionLetter} aria-hidden="true">
                {String.fromCharCode(65 + idx)}
              </span>
              <div className={styles.optionContent}>
                {/* Use pre-rendered HTML from server if available, else fallback */}
                {optionHtmlList?.[idx] ? (
                  <ServerMathContent html={optionHtmlList[idx]} />
                ) : (
                  <span>{opt.text}</span>
                )}
                {opt.imageURL && (
                  <SmartImage
                    src={opt.imageURL}
                    alt={`Option ${String.fromCharCode(65 + idx)} diagram`}
                    className={styles.optionImage}
                    width={500}
                    height={300}
                    style={{ width: '100%', height: 'auto' }}
                    loading="lazy"
                  />
                )}
              </div>
            </button>
          );
        })}
      </section>

      {/* ── Reveal answer shortcut ── */}
      {!isSubmitted && (
        <div style={{ marginTop: '20px', textAlign: 'right' }}>
          <button
            className={styles.secondaryBtn}
            onClick={revealAnswer}
            aria-label="Reveal the correct answer"
          >
            Show Answer <span className={styles.kbd}>S</span>
          </button>
        </div>
      )}

      {/* ── Feedback card ── */}
      {isSubmitted && (
        <div ref={feedbackRef} className={styles.feedbackCard} role="status" aria-live="polite">
          <p className={isCorrect ? styles.correctText : styles.incorrectText}>
            {isCorrect ? '✅ Correct!' : "❌ Let's review the explanation."}
          </p>
          <div className={styles.buttonGroup}>
            <button
              className={styles.primaryBtn}
              onClick={toggleExplanation}
              aria-expanded={showExplanation}
              aria-controls="explanation-section"
            >
              {showExplanation ? 'Hide Explanation' : 'Show Explanation'}
            </button>
            {question?.videoURL && (
              <button
                className={styles.secondaryBtn}
                onClick={() => setShowVideo(s => !s)}
                aria-expanded={showVideo}
                aria-controls="video-section"
              >
                {showVideo ? 'Hide Video' : 'Watch Video'}
              </button>
            )}
            {related?.length > 0 && (
              <Link href={`/question/${related[0]._id}`} className={styles.nextBtn}>
                Next Question »
              </Link>
            )}
          </div>
        </div>
      )}

      {/* ── Explanation (uses server-pre-rendered HTML) ── */}
      <section
        id="explanation-section"
        className={styles.explanationBox}
        style={{ display: showExplanation ? 'block' : 'none' }}
        aria-hidden={!showExplanation}
      >
        <h2 className={styles.explanationBox_heading}>Explanation</h2>
        {explanationHtml ? (
          <ServerMathContent html={explanationHtml} />
        ) : (
          <p>No text explanation available.</p>
        )}
        {question?.explanationImageURL && (
          <SmartImage
            src={question.explanationImageURL}
            alt="Explanation diagram"
            className={styles.mainImage}
            width={800}
            height={450}
            style={{ width: '100%', height: 'auto' }}
            loading="lazy"
          />
        )}
      </section>

      {/* ── Video Solution ── */}
      {showVideo && question?.videoURL && (
        <section id="video-section" className={styles.explanationBox}>
          <h2 className={styles.explanationBox_heading}>Video Solution</h2>
          <div className={styles.playerContainer}>
            <ReactPlayer src={formatVideoURL(question.videoURL)} width="100%" height="100%" controls />
          </div>
        </section>
      )}

      {/* ── Report Issue Link ── */}
      {question?._id && (
        <div className={styles.reportSection}>
          <Link href={`/report-issue/${question._id}`} rel="nofollow" className={styles.reportLink}>
            <Flag size={15} aria-hidden="true" />
            <span>Report an issue with this question</span>
          </Link>
        </div>
      )}
    </>
  );
}
