"use client";
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams, useRouter } from 'next/navigation';
import { 
  Check, X, ChevronLeft, ChevronRight, 
  Clock, Award, Flag, LogOut, LayoutGrid, Bookmark, RotateCcw
} from 'lucide-react';
import api from "@/api";
import MathPreview from '@/components/MathPreview';
import SmartImage from '@/components/SmartImage';
import useMathJax from '@/hooks/useMathJax';
import styles from "./TestEnvironmentPage.module.css";
import * as gtag from '@/lib/gtag';
import {
  getStudyProgress,
  recordBatchAttempts,
  subscribeStudyProgress,
  toggleQuestionBookmark,
} from '@/lib/studyProgress';

// Dynamically import ReactPlayer and AITutor to prevent hydration issues
const ReactPlayer = dynamic(() => import('react-player'), { ssr: false });
const AITutor = dynamic(() => import('@/components/AITutor'), { ssr: false });

const formatVideoURL = (url) => {
  if (!url || typeof url !== 'string') return '';
  const cleanUrl = url.trim();
  const liveMatch = cleanUrl.match(/https?:\/\/(?:www\.)?youtube\.com\/live\/([a-zA-Z0-9_-]+)/i);
  if (liveMatch) return `https://www.youtube.com/watch?v=${liveMatch[1]}`;
  const shortsMatch = cleanUrl.match(/https?:\/\/(?:www\.)?youtube\.com\/shorts\/([a-zA-Z0-9_-]+)/i);
  if (shortsMatch) return `https://www.youtube.com/watch?v=${shortsMatch[1]}`;
  return cleanUrl;
};

// Substring-based ordering for exam sections in palette & analytics
const getSectionOrderWeight = (subjectName = '') => {
  const s = String(subjectName).toUpperCase();
  if (s.includes('MATH')) return 1;
  if (s.includes('REASON') || s.includes('ANALYTICAL') || s.includes('APTITUDE') || s.includes('QUANT')) return 2;
  if (s.includes('COMP') || s.includes('DSA') || s.includes('OPERATING') || s.includes('DBMS') || s.includes('DIGITAL')) return 3;
  if (s.includes('ENGLISH')) return 4;
  return 99;
};

const EXAM_CONFIGS = {
  'NIMCET': {
    label: 'NIMCET',
    time: 120, // minutes
    defaultLimit: 120,
    marking: 'special',
    correct: 12,
    incorrect: -3,
    sectionQuotas: [
      { subject: 'Mathematics', limit: 50 },
      { subject: 'Reasoning', limit: 40 },
      { subject: 'Computer', limit: 20 },
      { subject: 'English', limit: 10 },
    ],
  },
  'CUET PG': {
    label: 'CUET PG',
    time: 75,
    defaultLimit: 75,
    marking: 'standard',
    correct: 4,
    incorrect: -1,
  },
  'JAMIA': {
    label: 'JAMIA',
    time: 120,
    defaultLimit: 100,
    marking: 'standard',
    correct: 1,
    incorrect: -0.25,
  },
  'MAH-CET': {
    label: 'MAH-CET',
    time: 90,
    defaultLimit: 100,
    marking: 'standard',
    correct: 2,
    incorrect: 0,
  },
  'AMU': {
    label: 'AMU',
    time: 120,
    defaultLimit: 100,
    marking: 'standard',
    correct: 1,
    incorrect: -0.25,
  },
  'VITMEE': {
    label: 'VITMEE',
    time: 120,
    defaultLimit: 100,
    marking: 'standard',
    correct: 1,
    incorrect: 0,
  },
};

const QUICK_EXAM_PRESETS = ['NIMCET', 'CUET PG', 'JAMIA', 'MAH-CET', 'AMU', 'VITMEE'];

const resolveExamConfig = ({ examName, year, topic, idsParam, questionCount }) => {
  const key = (examName || '').toUpperCase();
  const base = EXAM_CONFIGS[key] || EXAM_CONFIGS['NIMCET'];
  if (idsParam && !year) {
    return { time: Math.max(15, (questionCount || 10) * 2), defaultLimit: 100, marking: 'standard', correct: 4, incorrect: -1 };
  }
  if (!year && topic) {
    return { time: 60, defaultLimit: 20, marking: 'standard', correct: 1, incorrect: 0 };
  }
  return base;
};

const getQuestionPoints = (q, examName, config) => {
  if ((examName || '').toUpperCase() === 'NIMCET' && config?.marking === 'special') {
    const sub = (q?.subject || '').toUpperCase();
    if (sub.includes('MATH')) return { pos: 12, neg: -3 };
    if (sub.includes('ENGLISH')) return { pos: 4, neg: -1 };
    return { pos: 6, neg: -1.5 };
  }
  return { pos: config?.correct ?? 1, neg: config?.incorrect ?? 0 };
};

const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const TestEnvironmentPage = () => {
  const searchParams = useSearchParams();
  const router = useRouter();

  const examName = searchParams.get('exam') || '';
  const subject  = searchParams.get('subject') || '';
  const topic    = searchParams.get('topic') || '';
  const year     = searchParams.get('year') || '';
  const idsParam = searchParams.get('ids') || '';
  const page     = parseInt(searchParams.get('page') || '1', 10);
  const rawLimit = searchParams.get('limit');
  const explicitLimit = rawLimit ? parseInt(rawLimit, 10) : null;
  const titleQuery = searchParams.get('search') || '';

  // When visiting /test directly without exam/topic/ids, default to NIMCET exam pattern
  const effectiveExam = examName || (!subject && !topic && !idsParam && !titleQuery ? 'NIMCET' : '');

  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isTestStarted, setIsTestStarted] = useState(false);
  const [isTestSubmitted, setIsTestSubmitted] = useState(false);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [reviewWrongOnly, setReviewWrongOnly] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [questionTimes, setQuestionTimes] = useState({});
  const [savedSession, setSavedSession] = useState(null);
  const [bookmarkedIds, setBookmarkedIds] = useState([]);
  const [isQuestionRevealed, setIsQuestionRevealed] = useState(false);
  const [status, setStatus] = useState({});
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [fullQuestions, setFullQuestions] = useState({});
  const [loadingFullQuestions, setLoadingFullQuestions] = useState({});

  const sessionStorageKey = useMemo(
    () =>
      `maarula_test_session_v1:${effectiveExam}|${subject}|${topic}|${year}|${page}|${explicitLimit || 'auto'}|${titleQuery}|${idsParam}`,
    [effectiveExam, subject, topic, year, page, explicitLimit, titleQuery, idsParam]
  );

  const activeConfig = useMemo(
    () =>
      resolveExamConfig({
        examName: effectiveExam,
        year,
        topic,
        idsParam,
        questionCount: questions.length,
      }),
    [effectiveExam, year, topic, idsParam, questions.length]
  );

  // Keep bookmark indicator synced with localStorage
  useEffect(() => {
    const sync = () => setBookmarkedIds(getStudyProgress().bookmarks);
    sync();
    return subscribeStudyProgress(sync);
  }, []);

  // Fetch Questions according to exam schedule / year paper / topic drill
  useEffect(() => {
    const fetchQuestions = async () => {
      setLoading(true);
      setSavedSession(null);
      setIsTestStarted(false);
      setIsTestSubmitted(false);
      setIsReviewMode(false);
      setReviewWrongOnly(false);
      setCurrentIndex(0);
      setAnswers({});
      setQuestionTimes({});

      try {
        const config = resolveExamConfig({
          examName: effectiveExam,
          year,
          topic,
          idsParam,
          questionCount: 0,
        });

        let data = [];

        if (idsParam) {
          const res = await api.get('/questions/public', {
            params: { ids: idsParam, limit: explicitLimit || 100 },
          });
          data = res.data?.questions || [];
        } else if (
          !year &&
          !subject &&
          !topic &&
          !titleQuery &&
          !explicitLimit &&
          effectiveExam.toUpperCase() === 'NIMCET' &&
          Array.isArray(config.sectionQuotas)
        ) {
          // Exact NIMCET blueprint: 50 Maths + 40 Reasoning + 20 Computer + 10 English = 120 Qs (1000 Marks)
          const responses = await Promise.all(
            config.sectionQuotas.map((sec) =>
              api.get('/questions/public', {
                params: {
                  exam: 'NIMCET',
                  subject: sec.subject,
                  page,
                  limit: sec.limit,
                },
              })
            )
          );
          const seen = new Set();
          responses.forEach((r) => {
            (r.data?.questions || []).forEach((q) => {
              const qId = String(q._id || '');
              if (qId && !seen.has(qId)) {
                seen.add(qId);
                data.push(q);
              }
            });
          });
        } else {
          const targetLimit = explicitLimit || (year ? 300 : config.defaultLimit || 30);
          const params = { page, limit: targetLimit };
          if (effectiveExam) params.exam = effectiveExam;
          if (subject) params.subject = subject;
          if (topic) params.topic = topic;
          if (titleQuery) params.search = titleQuery;
          if (year) params.year = year;

          const res = await api.get('/questions/public', { params });
          data = res.data?.questions || [];
        }

        // Sort based on official Section Order
        data.sort((a, b) => {
          const wA = getSectionOrderWeight(a.subject);
          const wB = getSectionOrderWeight(b.subject);
          if (wA !== wB) return wA - wB;
          return (parseInt(a.questionNumber) || 0) - (parseInt(b.questionNumber) || 0);
        });

        setQuestions(data);

        const initialStatus = {};
        data.forEach((_, index) => {
          initialStatus[index] = 'unvisited';
        });
        setStatus(initialStatus);

        const resolvedAfter = resolveExamConfig({
          examName: effectiveExam,
          year,
          topic,
          idsParam,
          questionCount: data.length,
        });
        const initialDuration = resolvedAfter.time * 60;
        setTimeLeft(initialDuration);

        // Check for saved in-progress attempt matching this test
        if (typeof window !== 'undefined' && data.length > 0) {
          try {
            const rawSaved = window.localStorage.getItem(sessionStorageKey);
            if (rawSaved) {
              const parsed = JSON.parse(rawSaved);
              const fresh = parsed?.updatedAt && Date.now() - parsed.updatedAt < SESSION_MAX_AGE_MS;
              const matchesPaper =
                Array.isArray(parsed?.questionIds) &&
                parsed.questionIds.length === data.length &&
                parsed.questionIds[0] === String(data[0]?._id || '');
              const hasProgress =
                Object.keys(parsed?.answers || {}).length > 0 ||
                (typeof parsed?.timeLeft === 'number' && parsed.timeLeft < initialDuration - 5);
              if (fresh && matchesPaper && hasProgress) {
                setSavedSession(parsed);
              } else {
                window.localStorage.removeItem(sessionStorageKey);
              }
            }
          } catch {
            // ignore corrupted storage
          }
        }
      } catch (err) {
        console.error("Failed to fetch questions", err);
      } finally {
        setLoading(false);
      }
    };
    fetchQuestions();
  }, [effectiveExam, subject, topic, page, explicitLimit, year, titleQuery, idsParam, sessionStorageKey]);

  // Auto-save active test session & track per-question time
  useEffect(() => {
    if (!isTestStarted || isTestSubmitted || isReviewMode || questions.length === 0) return;
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        sessionStorageKey,
        JSON.stringify({
          answers,
          status,
          timeLeft,
          currentIndex,
          questionTimes,
          questionIds: questions.map((q) => String(q._id || '')),
          updatedAt: Date.now(),
        })
      );
    } catch {
      // ignore quota error
    }
  }, [isTestStarted, isTestSubmitted, isReviewMode, questions, answers, status, timeLeft, currentIndex, questionTimes, sessionStorageKey]);

  // Clear saved session once test is submitted
  useEffect(() => {
    if (!isTestSubmitted || typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(sessionStorageKey);
    } catch {
      // ignore
    }
  }, [isTestSubmitted, sessionStorageKey]);

  // Reveal questions after a short delay to allow MathJax to typeset
  useEffect(() => {
    if (!loading && questions.length > 0) {
      const timer = setTimeout(() => setIsQuestionRevealed(true), 300);
      return () => clearTimeout(timer);
    } else {
      setIsQuestionRevealed(false);
    }
  }, [loading, questions, currentIndex]);

  // Timer logic & per-question time counter
  useEffect(() => {
    if (!isTestStarted || isTestSubmitted || isReviewMode || timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
      setQuestionTimes((prev) => ({
        ...prev,
        [currentIndex]: (prev[currentIndex] || 0) + 1,
      }));
    }, 1000);
    return () => clearInterval(interval);
  }, [isTestStarted, isTestSubmitted, isReviewMode, timeLeft, currentIndex]);

  const submitTest = useCallback(() => {
    setIsTestSubmitted(true);
    setIsSidebarOpen(false);

    // Track Test Submit (scores tracked separately after results computed)
    gtag.event('test_submit', {
      exam_name: effectiveExam,
      total_questions: questions.length,
    });
  }, [effectiveExam, questions.length]);

  useEffect(() => {
    if (isTestStarted && !isTestSubmitted && !isReviewMode && timeLeft === 0 && questions.length > 0) {
      submitTest();
    }
  }, [isTestStarted, isTestSubmitted, isReviewMode, timeLeft, questions.length, submitTest]);

  const startTest = () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(sessionStorageKey);
      } catch {
        // ignore
      }
    }
    setSavedSession(null);
    setIsTestStarted(true);
    setStatus(prev => ({ ...prev, [0]: 'visited' }));
    
    // Track Test Start
    gtag.event('test_start', {
      exam_name: effectiveExam,
      subject: subject,
      topic: topic,
      year: year,
      total_questions: questions.length
    });
  };

  const resumeSavedTest = () => {
    if (!savedSession) return;
    setAnswers(savedSession.answers || {});
    setStatus(savedSession.status || { 0: 'visited' });
    setTimeLeft(typeof savedSession.timeLeft === 'number' ? savedSession.timeLeft : activeConfig.time * 60);
    setCurrentIndex(savedSession.currentIndex || 0);
    setQuestionTimes(savedSession.questionTimes || {});
    setSavedSession(null);
    setIsTestStarted(true);
  };

  const discardSavedTest = () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(sessionStorageKey);
      } catch {
        // ignore
      }
    }
    setSavedSession(null);
  };

  // Record attempted mock-test answers into local study progress (Solved / My Mistakes)
  useEffect(() => {
    if (!isTestSubmitted || questions.length === 0) return;
    const entries = [];
    questions.forEach((q, idx) => {
      const selectedIdx = answers[idx];
      if (selectedIdx === undefined || !q?._id) return;
      const isCorrect = Boolean(q.options?.[selectedIdx]?.isCorrect);
      entries.push({
        id: q._id,
        status: isCorrect ? 'correct' : 'wrong',
        selectedOption: selectedIdx,
      });
    });
    if (entries.length > 0) {
      recordBatchAttempts(entries);
    }
  }, [isTestSubmitted, questions, answers]);

  const handleExit = () => {
    setShowExitConfirm(true);
  };

  const confirmExit = () => {
    router.back();
  };

  const handleOptionSelect = (index, optionIndex) => {
    if (isTestSubmitted || isReviewMode) return;
    setAnswers(prev => ({ ...prev, [index]: optionIndex }));
    setStatus(prev => ({ ...prev, [index]: 'answered' }));
  };

  const toggleMarkForReview = (index) => {
    if (isTestSubmitted || isReviewMode) return;
    setStatus(prev => ({
      ...prev,
      [index]: prev[index] === 'marked' ? (answers[index] !== undefined ? 'answered' : 'visited') : 'marked'
    }));
  };

  const goToQuestion = (index) => {
    setCurrentIndex(index);
    if (status[index] === 'unvisited') {
      setStatus(prev => ({ ...prev, [index]: 'visited' }));
    }
    
    // Track Question View
    gtag.event('test_question_view', {
      exam_name: effectiveExam,
      question_index: index + 1,
      total_questions: questions.length
    });

    if (window.innerWidth < 1024) setIsSidebarOpen(false);
  };

  const wrongIndices = useMemo(() => {
    if (!isTestSubmitted) return [];
    const list = [];
    questions.forEach((q, idx) => {
      const userAns = answers[idx];
      if (userAns === undefined) return;
      const correctIdx = Array.isArray(q.options) ? q.options.findIndex((opt) => opt?.isCorrect) : -1;
      const correctAns = correctIdx >= 0 ? correctIdx : q.correctOption;
      if (userAns !== correctAns) list.push(idx);
    });
    return list;
  }, [isTestSubmitted, questions, answers]);

  const activeNavList = useMemo(() => {
    if (isReviewMode && reviewWrongOnly && wrongIndices.length > 0) return wrongIndices;
    return questions.map((_, idx) => idx);
  }, [isReviewMode, reviewWrongOnly, wrongIndices, questions]);

  const activeNavPos = activeNavList.indexOf(currentIndex);

  const nextQuestion = () => {
    if (activeNavPos >= 0 && activeNavPos < activeNavList.length - 1) {
      goToQuestion(activeNavList[activeNavPos + 1]);
    } else if (currentIndex < questions.length - 1 && !(isReviewMode && reviewWrongOnly)) {
      goToQuestion(currentIndex + 1);
    }
  };

  const prevQuestion = () => {
    if (activeNavPos > 0) {
      goToQuestion(activeNavList[activeNavPos - 1]);
    } else if (currentIndex > 0 && !(isReviewMode && reviewWrongOnly)) {
      goToQuestion(currentIndex - 1);
    }
  };

  const clearResponse = (index) => {
    if (isTestSubmitted || isReviewMode) return;
    const newAnswers = { ...answers };
    delete newAnswers[index];
    setAnswers(newAnswers);
    setStatus(prev => ({ ...prev, [index]: 'visited' }));
  };

  const startReviewMode = (wrongOnly = false) => {
    setReviewWrongOnly(Boolean(wrongOnly));
    if (wrongOnly) {
      const firstWrongIdx = questions.findIndex((q, idx) => {
        const userAns = answers[idx];
        const correctIdx = Array.isArray(q.options) ? q.options.findIndex((opt) => opt?.isCorrect) : -1;
        const correctAns = correctIdx >= 0 ? correctIdx : q.correctOption;
        return userAns !== undefined && userAns !== correctAns;
      });
      setCurrentIndex(firstWrongIdx >= 0 ? firstWrongIdx : 0);
    } else {
      setCurrentIndex(0);
    }
    setIsReviewMode(true);
    window.scrollTo(0, 0);
  };

  const fetchFullQuestion = async (index) => {
    if (fullQuestions[index]) return;
    const q = questions[index];
    setLoadingFullQuestions(prev => ({ ...prev, [index]: true }));
    try {
      const res = await api.get(`/questions/public/${q._id}`);
      setFullQuestions(prev => ({ ...prev, [index]: res.data }));
    } catch (err) {
      console.error('Failed to load full question data', err);
    } finally {
      setLoadingFullQuestions(prev => ({ ...prev, [index]: false }));
    }
  };

  useEffect(() => {
    if (isReviewMode) {
      fetchFullQuestion(currentIndex);
    }
  }, [currentIndex, isReviewMode]);

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? `${h}:` : ''}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Quick status counts for mobile toolbar
  const statusCounts = useMemo(() => {
    const counts = { answered: 0, marked: 0, visited: 0, unvisited: 0 };
    Object.values(status).forEach(s => { counts[s] = (counts[s] || 0) + 1; });
    return counts;
  }, [status]);

  // Score & Section-Wise Analytics Calculation
  const results = useMemo(() => {
    if (!isTestSubmitted) return null;
    let score = 0;
    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    let totalTimeSpent = 0;
    const sectionMap = {};

    questions.forEach((q, idx) => {
      const sectionName = (q.subject || 'General').trim();
      if (!sectionMap[sectionName]) {
        sectionMap[sectionName] = {
          subject: sectionName,
          total: 0,
          correct: 0,
          incorrect: 0,
          unattempted: 0,
          score: 0,
          maxScore: 0,
          timeSpent: 0,
        };
      }
      const sec = sectionMap[sectionName];
      const { pos, neg } = getQuestionPoints(q, effectiveExam, activeConfig);
      const qTime = questionTimes[idx] || 0;

      sec.total += 1;
      sec.maxScore += pos;
      sec.timeSpent += qTime;
      totalTimeSpent += qTime;

      const userAns = answers[idx];
      const correctOptionIdx = Array.isArray(q.options)
        ? q.options.findIndex((opt) => opt?.isCorrect)
        : -1;
      const correctAns = correctOptionIdx >= 0 ? correctOptionIdx : q.correctOption;
      
      if (userAns === undefined) {
        unattempted++;
        sec.unattempted += 1;
      } else if (userAns === correctAns) {
        correct++;
        score += pos;
        sec.correct += 1;
        sec.score += pos;
      } else {
        incorrect++;
        score += neg;
        sec.incorrect += 1;
        sec.score += neg;
      }
    });

    const sections = Object.values(sectionMap).sort(
      (a, b) => getSectionOrderWeight(a.subject) - getSectionOrderWeight(b.subject)
    );
    const attemptedCount = correct + incorrect;
    const avgTimePerAttempt = attemptedCount > 0 ? Math.round(totalTimeSpent / attemptedCount) : 0;

    return {
      score,
      correct,
      incorrect,
      unattempted,
      total: questions.length,
      totalTimeSpent,
      avgTimePerAttempt,
      sections,
    };
  }, [isTestSubmitted, questions, answers, effectiveExam, activeConfig, questionTimes]);

  const maxMarkString = useMemo(() => {
    const totalMax = questions.reduce(
      (acc, q) => acc + getQuestionPoints(q, effectiveExam, activeConfig).pos,
      0
    );
    return totalMax.toString();
  }, [effectiveExam, questions, activeConfig]);

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.loader}></div>
        <p>Preparing Exam Environment...</p>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className={styles.errorContainer}>
        <h2>No Questions Found</h2>
        <p>We couldn&apos;t find questions for this criteria. Please try another topic.</p>
        <button onClick={() => router.back()}>Go Back</button>
      </div>
    );
  }

  // Question Groups by Subject (for palette)
  const groupedQuestions = questions.reduce((acc, q, idx) => {
    const sub = q.subject || 'General';
    if (!acc[sub]) acc[sub] = [];
    acc[sub].push({ ...q, originalIndex: idx });
    return acc;
  }, {});

  const sortedSubjects = Object.keys(groupedQuestions).sort((a, b) => {
    return getSectionOrderWeight(a) - getSectionOrderWeight(b);
  });

  return (
    <div className={styles.testWrapper}>
      {/* Exit Confirmation Modal */}
      {showExitConfirm && (
        <div className={styles.exitOverlay}>
          <div className={styles.exitModal}>
            <LogOut size={40} className={styles.exitIcon} />
            <h3>Exit Test?</h3>
            <p>Your progress will be lost. Are you sure you want to leave this test?</p>
            <div className={styles.exitActions}>
              <button className={styles.exitCancelBtn} onClick={() => setShowExitConfirm(false)}>
                Continue Test
              </button>
              <button className={styles.exitConfirmBtn} onClick={confirmExit}>
                Yes, Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className={styles.testHeader}>
        <div className={styles.headerLeft}>
          <button className={styles.exitBtn} onClick={handleExit} aria-label="Exit test">
            <LogOut size={18} />
            <span className={styles.exitBtnText}>Exit</span>
          </button>
          <div className={styles.examInfo}>
            <h1>{(effectiveExam || 'Practice').toUpperCase()} Mock Test</h1>
            <span>{topic || subject || (year ? `${year} Full Paper` : 'Full Pattern Mock')}</span>
          </div>
        </div>
        
        {isTestStarted && !isTestSubmitted && !isReviewMode && (
          <div className={`${styles.timer} ${timeLeft < 300 ? styles.timerUrgent : ''}`}>
            <Clock size={16} />
            <span>{formatTime(timeLeft)}</span>
          </div>
        )}
        {isReviewMode && (
          <div className={styles.timerBadge}>
             <Clock size={16} /> 
             <span>Review Mode</span>
          </div>
        )}

        <div className={styles.headerRight}>
          {isTestStarted && !isTestSubmitted && !isReviewMode && (
            <>
              <button className={styles.menuBtn} onClick={() => setIsSidebarOpen(!isSidebarOpen)} aria-label="Question palette">
                <LayoutGrid size={20} />
              </button>
              <button className={styles.submitBtn} onClick={submitTest}>Submit</button>
            </>
          )}
          {isReviewMode && (
            <>
              <button
                type="button"
                className={styles.actionBtn}
                onClick={() => setIsReviewMode(false)}
              >
                Summary
              </button>
              <button className={styles.menuBtn} onClick={() => setIsSidebarOpen(!isSidebarOpen)} aria-label="Question palette">
                <LayoutGrid size={20} />
              </button>
            </>
          )}
        </div>
      </header>

      {!isTestStarted ? (
        <div className={styles.instructionsOverlay}>
          <div className={styles.instructionsContent}>
            <h2>Exam Instructions</h2>

            {!idsParam && !topic && !year && (
              <div className={styles.presetLauncher}>
                <span className={styles.presetLabel}>Switch Exam Pattern:</span>
                <div className={styles.presetPills}>
                  {QUICK_EXAM_PRESETS.map((preset) => {
                    const active = effectiveExam.toUpperCase() === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => router.push(`/test?exam=${encodeURIComponent(preset)}`)}
                        className={`${styles.presetPill} ${active ? styles.presetPillActive : ''}`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {savedSession && (
              <div className={styles.resumeBanner} role="region" aria-label="Resume saved test">
                <div className={styles.resumeText}>
                  <strong>Unfinished attempt saved</strong>
                  <span>
                    Answered {Object.keys(savedSession.answers || {}).length} / {questions.length} · {formatTime(savedSession.timeLeft || 0)} left
                  </span>
                </div>
                <div className={styles.resumeActions}>
                  <button type="button" onClick={resumeSavedTest} className={styles.resumeBtn}>
                    <RotateCcw size={15} /> Resume Test
                  </button>
                  <button type="button" onClick={discardSavedTest} className={styles.discardBtn}>
                    Discard
                  </button>
                </div>
              </div>
            )}

            <div className={styles.statsRow}>
              <div className={styles.infoCard}>
                <span>Duration</span>
                <span>{activeConfig.time} Min</span>
              </div>
              <div className={styles.infoCard}>
                <span>Total Questions</span>
                <span>{questions.length}</span>
              </div>
              <div className={styles.infoCard}>
                <span>Max Marks</span>
                <span>{maxMarkString}</span>
              </div>
            </div>

            <div className={styles.markingBox}>
               <h3>General Instructions & Marking Scheme</h3>
               <ul>
                 <li>Progress is auto-saved locally so accidental refreshes won&apos;t lose your attempt.</li>
                 <li>When the timer reaches zero, the examination will end automatically.</li>
                 <li>The Question Palette shows the status of each question using different colors.</li>
                 {(effectiveExam.toUpperCase() === 'NIMCET' && activeConfig.marking === 'special') ? (
                   <>
                    <li><strong>Mathematics:</strong> +12 / -3</li>
                    <li><strong>Analytical Ability:</strong> +6 / -1.5</li>
                    <li><strong>Computer Awareness:</strong> +6 / -1.5</li>
                    <li><strong>General English:</strong> +4 / -1</li>
                   </>
                 ) : (
                   <li><strong>Marking:</strong> +{activeConfig.correct} / {activeConfig.incorrect}</li>
                 )}
               </ul>
            </div>

            <div className={styles.instructionsBtnRow}>
              <button className={styles.startBtn} onClick={startTest}>
                {savedSession ? 'Start Fresh Attempt' : 'Start Examination'}
              </button>
              <button className={styles.backBtn} onClick={() => router.back()}>← Go Back</button>
            </div>
          </div>
        </div>
      ) : (isTestSubmitted && !isReviewMode) ? (
        <div className={styles.resultsOverlay}>
          <div className={styles.resultsCard}>
            <Award className={styles.awardIcon} size={56} />
            <h2>Test Results</h2>
            <div className={styles.scoreCircle}>
              <span className={styles.finalScore}>{results.score}</span>
              <span className={styles.totalPossible}>/ {maxMarkString}</span>
            </div>
            
            <div className={styles.resultStatsGrid}>
              <div className={styles.resStat}>
                <span className={styles.statLabel}>Correct</span>
                <span className={`${styles.statValue} ${styles.correctText}`}>{results.correct}</span>
              </div>
              <div className={styles.resStat}>
                <span className={styles.statLabel}>Incorrect</span>
                <span className={`${styles.statValue} ${styles.incorrectText}`}>{results.incorrect}</span>
              </div>
              <div className={styles.resStat}>
                <span className={styles.statLabel}>Unattempted</span>
                <span className={styles.statValue}>{results.unattempted}</span>
              </div>
              <div className={styles.resStat}>
                <span className={styles.statLabel}>Accuracy</span>
                <span className={styles.statValue}>
                  {results.total > results.unattempted 
                    ? Math.round((results.correct / (results.total - results.unattempted)) * 100) 
                    : 0}%
                </span>
              </div>
              <div className={styles.resStat}>
                <span className={styles.statLabel}>Total Time</span>
                <span className={styles.statValue}>{formatTime(results.totalTimeSpent)}</span>
              </div>
              <div className={styles.resStat}>
                <span className={styles.statLabel}>Avg / Question</span>
                <span className={styles.statValue}>{results.avgTimePerAttempt}s</span>
              </div>
            </div>

            {results.sections.length > 0 && (
              <div className={styles.sectionAnalytics}>
                <h3>Section-Wise Breakdown</h3>
                <div className={styles.sectionTableWrap}>
                  <table className={styles.sectionTable}>
                    <thead>
                      <tr>
                        <th>Section</th>
                        <th>Right / Wrong</th>
                        <th>Accuracy</th>
                        <th>Score</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.sections.map((sec) => {
                        const att = sec.correct + sec.incorrect;
                        const acc = att > 0 ? Math.round((sec.correct / att) * 100) : 0;
                        return (
                          <tr key={sec.subject}>
                            <td>{sec.subject}</td>
                            <td>
                              <span className={styles.correctText}>{sec.correct}</span> /{' '}
                              <span className={styles.incorrectText}>{sec.incorrect}</span>
                            </td>
                            <td>{acc}%</td>
                            <td>
                              <strong>{sec.score}</strong> / {sec.maxScore}
                            </td>
                            <td>{formatTime(sec.timeSpent)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className={styles.resultsActions}>
              <button className={styles.primaryBtn} onClick={() => startReviewMode(false)} style={{background: '#1e293b'}}>Review All Solutions</button>
              {results.incorrect > 0 && (
                <button className={styles.primaryBtn} onClick={() => startReviewMode(true)}>
                  Review Mistakes ({results.incorrect})
                </button>
              )}
              <button className={styles.secondaryBtn} onClick={() => router.back()}>Exit</button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <main className={styles.mainArea}>
            {/* Question Viewer */}
            <section className={styles.questionSection}>
              <div className={styles.questionHeader}>
                <span className={styles.qNumber}>
                   {isReviewMode ? `Reviewing Q ${currentIndex + 1} / ${questions.length}` : `Q ${currentIndex + 1} / ${questions.length}`}
                </span>
                <div className={styles.qActions}>
                  {questions[currentIndex]?._id && (
                    <button
                      type="button"
                      className={`${styles.actionBtn} ${
                        bookmarkedIds.includes(String(questions[currentIndex]._id)) ? styles.actionActive : ''
                      }`}
                      onClick={() => toggleQuestionBookmark(questions[currentIndex]._id)}
                    >
                      <Bookmark
                        size={14}
                        fill={bookmarkedIds.includes(String(questions[currentIndex]._id)) ? 'currentColor' : 'none'}
                      />
                      <span className={styles.actionBtnText}>
                        {bookmarkedIds.includes(String(questions[currentIndex]._id)) ? 'Saved' : 'Bookmark'}
                      </span>
                    </button>
                  )}
                  {!isReviewMode && (
                    <button 
                      className={`${styles.actionBtn} ${status[currentIndex] === 'marked' ? styles.actionActive : ''}`}
                      onClick={() => toggleMarkForReview(currentIndex)}
                    >
                      <Flag size={14} /> <span className={styles.actionBtnText}>Mark</span>
                    </button>
                  )}
                  {isReviewMode && (
                    <button
                      type="button"
                      className={`${styles.actionBtn} ${reviewWrongOnly ? styles.actionActive : ''}`}
                      onClick={() => {
                        setReviewWrongOnly((prev) => {
                          const next = !prev;
                          if (next && wrongIndices.length > 0 && !wrongIndices.includes(currentIndex)) {
                            setCurrentIndex(wrongIndices[0]);
                          }
                          return next;
                        });
                      }}
                    >
                      <span>{reviewWrongOnly ? 'Mistakes Filter: On' : 'All Questions'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className={styles.questionBody}>
                <div className={`${styles.questionText} ${isQuestionRevealed ? styles.revealed : styles.hidden}`}>
                  <MathPreview latexString={fullQuestions[currentIndex]?.questionText || questions[currentIndex]?.questionText} />
                </div>

                {(fullQuestions[currentIndex]?.questionImageURL || questions[currentIndex]?.questionImageURL || fullQuestions[currentIndex]?.questionImage || questions[currentIndex]?.questionImage) && (
                  <div className={styles.qImage}>
                    <SmartImage
                      src={fullQuestions[currentIndex]?.questionImageURL || questions[currentIndex]?.questionImageURL || fullQuestions[currentIndex]?.questionImage || questions[currentIndex].questionImage}
                      alt="Question"
                      width={800}
                      height={450}
                      style={{ maxWidth: '100%', width: 'auto', height: 'auto' }}
                    />
                  </div>
                )}

                <div className={`${styles.optionsGrid} ${isQuestionRevealed ? styles.revealed : styles.hidden}`}>
                  {(fullQuestions[currentIndex]?.options || questions[currentIndex]?.options)?.map((option, idx) => {
                    const isSelected = answers[currentIndex] === idx;
                    const isCorrectNode = isReviewMode && option.isCorrect;
                    const isWrongNode = isReviewMode && isSelected && !option.isCorrect;
                    
                    let itemClass = styles.optionBtn;
                    if (!isReviewMode && isSelected) itemClass += ` ${styles.selectedOption}`;
                    if (isCorrectNode) itemClass += ` ${styles.correctOption}`;
                    if (isWrongNode) itemClass += ` ${styles.incorrectOption}`;

                    return (
                      <button
                        key={idx}
                        className={itemClass}
                        onClick={() => handleOptionSelect(currentIndex, idx)}
                        style={{ cursor: isReviewMode ? 'default' : 'pointer' }}
                      >
                        <span className={styles.optionLabel}>{String.fromCharCode(65 + idx)}</span>
                        <div className={styles.optionContent}>
                          <MathPreview latexString={typeof option === 'string' ? option : option?.text || ''} />
                          {option?.imageURL && (
                            <SmartImage
                              src={option.imageURL}
                              alt="Option"
                              className={styles.optionImage}
                              width={300}
                              height={200}
                              style={{ width: 'auto', height: 'auto', maxWidth: '100%' }}
                            />
                          )}
                        </div>
                        {isCorrectNode && <Check className={styles.correctIcon} size={24} />}
                      </button>
                    );
                  })}
                </div>

                {isReviewMode && (
                  <div className={styles.solutionBox}>
                     <div className={styles.solutionTitle}><Check size={18} /> Solution & Explanation</div>
                     {loadingFullQuestions[currentIndex] ? (
                       <div>Loading solution detailed resources...</div>
                     ) : (
                       <div className={styles.solutionContent}>
                          {fullQuestions[currentIndex]?.explanationText && <MathPreview latexString={fullQuestions[currentIndex].explanationText} />}
                          {!fullQuestions[currentIndex]?.explanationText && !fullQuestions[currentIndex]?.explanationImageURL && !fullQuestions[currentIndex]?.videoURL && (
                            <p>No detailed explanation available. The correct option is highlighted above.</p>
                          )}
                          {fullQuestions[currentIndex]?.explanationImageURL && (
                            <SmartImage
                              src={fullQuestions[currentIndex].explanationImageURL}
                              alt="Explanation"
                              width={800}
                              height={450}
                              style={{ maxWidth: '100%', width: 'auto', height: 'auto', borderRadius: 8, marginTop: 16 }}
                            />
                          )}
                           {fullQuestions[currentIndex]?.videoURL && (
                             <div style={{marginTop: 16, height: 400}}>
                                <ReactPlayer src={formatVideoURL(fullQuestions[currentIndex].videoURL)} width="100%" height="100%" controls />
                             </div>
                           )}
                       </div>
                     )}
                  </div>
                )}
              </div>

              <div className={styles.footerNav}>
                <button 
                  className={styles.navBtn} 
                  onClick={prevQuestion} 
                  disabled={activeNavPos <= 0}
                >
                  <ChevronLeft size={18} /> <span className={styles.navBtnLabel}>Prev</span>
                </button>
                
                {!isReviewMode && answers[currentIndex] !== undefined && (
                   <button className={styles.clearBtn} onClick={() => clearResponse(currentIndex)}>Clear</button>
                )}

                {!isReviewMode && currentIndex === questions.length - 1 ? (
                  <button className={styles.submitBtnInline} onClick={submitTest}>Submit</button>
                ) : (
                  <button
                    className={styles.navBtnPrimary}
                    onClick={nextQuestion}
                    disabled={activeNavPos === -1 || activeNavPos >= activeNavList.length - 1}
                  >
                    <span className={styles.navBtnLabel}>Next</span> <ChevronRight size={18} />
                  </button>
                )}
              </div>
            </section>

            {/* Mobile backdrop */}
            {isSidebarOpen && (
              <div className={styles.sidebarBackdrop} onClick={() => setIsSidebarOpen(false)} />
            )}

            {/* Sidebar / Palette */}
            <aside className={`${styles.sidebar} ${isSidebarOpen ? styles.sidebarOpen : ''}`}>
               <div className={styles.sidebarHeader}>
                  <h3>Question Palette</h3>
                  <button className={styles.closeSidebar} onClick={() => setIsSidebarOpen(false)}>
                    <X size={20} />
                  </button>
               </div>

               <div className={styles.paletteScroll}>
                  {sortedSubjects.map(sub => {
                    const visibleInSub = groupedQuestions[sub].filter(
                      (q) => !(isReviewMode && reviewWrongOnly && !wrongIndices.includes(q.originalIndex))
                    );
                    if (visibleInSub.length === 0) return null;
                    return (
                      <div key={sub} className={styles.paletteSection}>
                        <h4>{sub}</h4>
                        <div className={styles.paletteGrid}>
                          {visibleInSub.map(q => {
                            const idx = q.originalIndex;
                            const qStatus = status[idx];
                            return (
                              <button
                                key={idx}
                                onClick={() => goToQuestion(idx)}
                                className={`${styles.pCell} ${styles[`status-${qStatus}`]} ${currentIndex === idx ? styles.currentPCell : ''}`}
                              >
                                {idx + 1}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
               </div>

               <div className={styles.legend}>
                  <div className={styles.legendItem}><span className={`${styles.lBox} ${styles.status_answered}`}></span> Answered</div>
                  <div className={styles.legendItem}><span className={`${styles.lBox} ${styles.status_marked}`}></span> Marked</div>
                  <div className={styles.legendItem}><span className={`${styles.lBox} ${styles.status_visited}`}></span> Not Answered</div>
                  <div className={styles.legendItem}><span className={`${styles.lBox} ${styles.status_unvisited}`}></span> Not Visited</div>
               </div>
            </aside>
          </main>

          {/* Mobile bottom toolbar */}
          <div className={styles.mobileToolbar}>
            <div className={styles.toolbarStats}>
              <span className={styles.toolbarStatItem} style={{color:'#16A34A'}}>{statusCounts.answered} ✓</span>
              <span className={styles.toolbarStatItem} style={{color:'#7C3AED'}}>{statusCounts.marked} ⚑</span>
              <span className={styles.toolbarStatItem} style={{color:'#DC2626'}}>{statusCounts.visited} ○</span>
            </div>
            <button className={styles.toolbarPaletteBtn} onClick={() => setIsSidebarOpen(true)}>
              <LayoutGrid size={18} /> Palette
            </button>
          </div>

          {isReviewMode && (fullQuestions[currentIndex] || questions[currentIndex])?._id && (() => {
            const activeQ = fullQuestions[currentIndex] || questions[currentIndex];
            const chosenIdx = answers[currentIndex];
            const isWrong =
              chosenIdx !== undefined && !Boolean(activeQ.options?.[chosenIdx]?.isCorrect);
            const selectedOptionLabel =
              chosenIdx !== undefined ? String.fromCharCode(65 + chosenIdx) : null;
            return (
              <AITutor
                questionId={activeQ._id}
                question={activeQ}
                selectedOptionLabel={selectedOptionLabel}
                isWrongAttempt={isWrong}
              />
            );
          })()}
        </>
      )}
    </div>
  );
};

export default TestEnvironmentPage;
