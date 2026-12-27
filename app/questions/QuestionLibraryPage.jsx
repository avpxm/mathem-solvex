"use client";
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import React, { useState, useEffect, useMemo, useRef } from 'react';

import api from "@/api";

const DailyChallengeWidget = dynamic(() => import('@/components/DailyChallengeWidget'), { ssr: false });

import MathPreview from '@/components/MathPreview';
import {
  Filter,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  AlertCircle,
  Bookmark,
  CheckCircle2,
  Play,
  Printer
} from 'lucide-react';
import {
  getStudySummary,
  subscribeStudyProgress,
  toggleQuestionBookmark
} from '@/lib/studyProgress';
import styles from "./QuestionLibraryPage.module.css";

const SITE_URL = 'https://question.maarula.in';
const DEFAULT_OG_IMAGE = `${SITE_URL}/maarulalogo.png`;
const absUrl = (path, query = '') => `${SITE_URL}${path}${query ? `?${query}` : ''}`;
const sanitizePath = (p) => p.replace(/\/{2,}/g, '/');


/* -------------------------------------------------------------------------- */
/*  STABLE FILTER FORM (OUTSIDE PARENT) — includes Year + filter skeleton     */
/* -------------------------------------------------------------------------- */
const FilterFormContent = React.memo(function FilterFormContent({
  onSubmitSearch,
  searchTerm,
  setSearchTerm,
  filterOptions,
  pendingExam,
  setPendingExam,
  pendingSubject,
  setPendingSubject,
  pendingYear,
  setPendingYear,
  applyFilters,
  clearAllFilters,
  filterLoading,
}) {
  // Simple skeleton for filter loading state
  if (filterLoading) {
    return (
      <div className={styles.filterContent}>
        <div className={styles.filterSkeleton}>
          <div className={styles.skelLine} style={{ width: '80%' }} />
          <div className={styles.skelLine} style={{ width: '60%' }} />
          <div className={styles.skelLine} style={{ width: '90%' }} />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.filterContent}>
      <form
        className={styles.searchForm}
        role="search"
        aria-label="Question search"
        onSubmit={onSubmitSearch}
      >
        <Search size={20} className={styles.searchIcon} />
        <input
          type="search"
          placeholder="Search questions..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={styles.searchInput}
          aria-label="Search questions by text"
        />
        <button type="submit" className={styles.searchSubmitButton} aria-label="Apply search">
          Search
        </button>
      </form>

      <div className={styles.filterGroup}>
        <h4>Exam</h4>
        <div className={styles.filterOptionsContainer}>
          {(filterOptions.exams ?? []).map((exam) => {
            const isActive = pendingExam === exam;
            return (
              <button
                type="button"
                key={exam}
                className={`${styles.filterLink} ${isActive ? styles.activeFilter : ''}`}
                aria-pressed={isActive}
                onClick={() => setPendingExam((prev) => (prev === exam ? '' : exam))}
              >
                {exam}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.filterGroup}>
        <h4>Subject</h4>
        <div className={styles.filterOptionsContainer}>
          {(filterOptions.subjects ?? []).map((subject) => {
            const isActive = pendingSubject === subject;
            return (
              <button
                type="button"
                key={subject}
                className={`${styles.filterLink} ${isActive ? styles.activeFilter : ''}`}
                aria-pressed={isActive}
                onClick={() => setPendingSubject((prev) => (prev === subject ? '' : subject))}
              >
                {subject}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.filterGroup}>
        <h4>Year</h4>
        <div className={styles.filterOptionsContainer}>
          {(filterOptions.years ?? []).map((year) => {
            const isActive = String(pendingYear) === String(year);
            return (
              <button
                type="button"
                key={year}
                className={`${styles.filterLink} ${isActive ? styles.activeFilter : ''}`}
                aria-pressed={isActive}
                onClick={() => setPendingYear((prev) => (String(prev) === String(year) ? '' : year))}
              >
                {year}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.filterActions}>
        <button type="button" onClick={applyFilters} className={styles.applyFiltersButton}>
          Done
        </button>

        <button
          type="button"
          onClick={() => {
            setPendingExam('');
            setPendingSubject('');
            setPendingYear('');
            clearAllFilters();
          }}
          className={styles.clearAllFiltersButton}
        >
          Clear All
        </button>
      </div>
    </div>
  );
});

/* -------------------------------------------------------------------------- */
/*  EXAM ACCORDION CARD                                                       */
/* -------------------------------------------------------------------------- */
const ExamAccordionCard = ({ title, meta, children }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={styles.examCard}>
      <div
        className={styles.examCardHeader}
        onClick={() => setIsOpen(!isOpen)}
      >
        <div>
          <h3>{title}</h3>
          <div className={styles.examMeta}>
            {meta}
          </div>
        </div>
        <div className={styles.accordionIconLarge}>
          {isOpen ? '▲' : '▼'}
        </div>
      </div>
      {isOpen && (
        <div className={styles.examSections}>
          {children}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  TOPIC ACCORDION CARD                                                      */
/* -------------------------------------------------------------------------- */
const TopicAccordionCard = ({ topic, exam, subject }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={styles.topicCard}>
      <div className={styles.topicCardTitle} onClick={() => setIsOpen(!isOpen)}>
        <div className={styles.topicCardTitleContent}>{topic}</div>
        <div className={styles.accordionIcon}>
          {isOpen ? '▲' : '▼'}
        </div>
      </div>
      {isOpen && (
        <div className={styles.testBtnGroup}>
          {[1, 2, 3, 4, 5, 6].map(testNum => {
            const safeExam = exam || '';
            const safeSubject = subject || '';
            const safeTopic = topic || '';
            const href = `/test?exam=${encodeURIComponent(safeExam)}${safeSubject ? `&subject=${encodeURIComponent(safeSubject)}` : ''}&topic=${encodeURIComponent(safeTopic)}&page=${testNum}&limit=20`;

            return (
              <Link
                key={testNum}
                href={href}
                className={styles.testBtn}
              >
                Test {testNum}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                               PAGE COMPONENT                                */
/* -------------------------------------------------------------------------- */
const QuestionLibraryPage = ({ initialQuestions = [], initialTotalDocs = 0, initialTotalPages = 1, initialPage = 1 }) => {
  // Data + UI state
  const [questions, setQuestions] = useState(initialQuestions);
  const [loading, setLoading] = useState(initialQuestions.length === 0);
  const [filterOptions, setFilterOptions] = useState({ exams: [], subjects: [], years: [] });
  const [filterLoading, setFilterLoading] = useState(true);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [error, setError] = useState(null);

  // Router + pagination
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [totalDocs, setTotalDocs] = useState(initialTotalDocs);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [limit, setLimit] = useState(10);

  // Search input (uncommitted text)
  const [searchTerm, setSearchTerm] = useState('');

  // STAGED selections (not applied until Search/Done)
  const [pendingExam, setPendingExam] = useState('');
  const [pendingSubject, setPendingSubject] = useState('');
  const [pendingYear, setPendingYear] = useState('');

  // Go-to input (optional)
  const [jumpPage, setJumpPage] = useState('');

  // Personal Study View & localStorage Progress
  const [studyView, setStudyView] = useState('all'); // 'all' | 'bookmarked' | 'mistakes'
  const [deckPage, setDeckPage] = useState(1);
  const [mounted, setMounted] = useState(false);
  const [studySummary, setStudySummary] = useState({
    bookmarkIds: [],
    mistakeIds: [],
    solvedCorrectIds: [],
    attempts: {},
  });

  // Refs
  const questionListRef = useRef(null);
  const filterToggleBtnRef = useRef(null);
  const isFirstMount = useRef(true);

  useEffect(() => {
    setMounted(true);
    setStudySummary(getStudySummary());
    return subscribeStudyProgress((next) => setStudySummary(next));
  }, []);

  // URL → applied filters
  const currentAppliedFilters = useMemo(
    () => ({
      search: searchParams.get('search') || '',
      exam: searchParams.get('exam') || '',
      subject: searchParams.get('subject') || '',
      year: searchParams.get('year') || '',
      page: parseInt(searchParams.get('page') || '1', 10),
      limit: parseInt(searchParams.get('limit') || '10', 10),
    }),
    [searchParams]
  );

  // Keep input synced with URL
  useEffect(() => {
    setSearchTerm(currentAppliedFilters.search);
  }, [currentAppliedFilters.search]);

  // When opening the filter panel, hydrate STAGED selections from applied ones
  useEffect(() => {
    if (isFilterOpen) {
      setPendingExam(currentAppliedFilters.exam || '');
      setPendingSubject(currentAppliedFilters.subject || '');
      setPendingYear(currentAppliedFilters.year || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFilterOpen]);

  // Build & apply URL (used by Search submit and Done button)
  const applyFilters = () => {
    const newParams = new URLSearchParams(searchParams);

    // staged exam/subject/year
    if (pendingExam) newParams.set('exam', pendingExam);
    else newParams.delete('exam');

    if (pendingSubject) newParams.set('subject', pendingSubject);
    else newParams.delete('subject');

    if (pendingYear) newParams.set('year', String(pendingYear));
    else newParams.delete('year');

    // current search text
    const trimmed = searchTerm.trim();
    if (trimmed) newParams.set('search', trimmed);
    else newParams.delete('search');

    newParams.set('page', '1');
    router.push('?' + newParams.toString(), { scroll: false });

    // close panel & return focus
    setIsFilterOpen(false);
    filterToggleBtnRef.current?.focus();
  };

  // Submit-to-apply search (Enter or Search button) — also applies staged filters
  const onSubmitSearch = (e) => {
    e.preventDefault();
    applyFilters();
  };

  // Fetch filters once
  useEffect(() => {
    let active = true;
    setFilterLoading(true);
    (async () => {
      try {
        const res = await api.get('/questions/filters');
        if (!active) return;
        const f = res?.data ?? {};
        setFilterOptions({
          exams: f.exams ?? [],
          subjects: f.subjects ?? [],
          years: f.years ?? [],
        });
      } catch (e) {
        console.error('Failed to fetch filters', e);
        setFilterOptions({ exams: [], subjects: [], years: [] });
      } finally {
        if (active) setFilterLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const targetIdsKey = useMemo(() => {
    if (studyView === 'bookmarked') return studySummary.bookmarkIds.slice(0, 100).join(',');
    if (studyView === 'mistakes') return studySummary.mistakeIds.slice(0, 100).join(',');
    return null;
  }, [studyView, studySummary.bookmarkIds, studySummary.mistakeIds]);

  // Fetch questions on applied URL or studyView change
  useEffect(() => {
    const hasActiveUrlFilters = Boolean(
      currentAppliedFilters.exam ||
      currentAppliedFilters.subject ||
      currentAppliedFilters.year ||
      currentAppliedFilters.search ||
      currentAppliedFilters.page > 1 ||
      currentAppliedFilters.limit !== 10
    );
    if (studyView === 'all' && isFirstMount.current && initialQuestions.length > 0 && !hasActiveUrlFilters) {
      isFirstMount.current = false;
      return;
    }
    isFirstMount.current = false;

    if (targetIdsKey !== null && targetIdsKey === '') {
      setQuestions([]);
      setTotalDocs(0);
      setTotalPages(1);
      setCurrentPage(1);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const controller = new AbortController();
    const { signal } = controller;

    const params = {
      page: studyView === 'all' ? currentAppliedFilters.page : deckPage,
      limit: currentAppliedFilters.limit,
      search: currentAppliedFilters.search,
      exam: currentAppliedFilters.exam,
      subject: currentAppliedFilters.subject,
      year: currentAppliedFilters.year,
      noOptions: true,
    };
    if (targetIdsKey) {
      params.ids = targetIdsKey;
    }

    api
      .get('/questions/public', { params, signal })
      .then((res) => {
        const q = res?.data ?? {};
        setQuestions(Array.isArray(q.questions) ? q.questions : []);
        setTotalDocs(q.totalDocs ?? 0);
        setTotalPages(q.totalPages ?? 1);
        setCurrentPage(q.page ?? 1);
        setLimit(q.limit ?? 10);
      })
      .catch((err) => {
        // ignore Abort / Canceled exceptions
        if (err?.name !== 'CanceledError' && err?.message !== 'canceled') {
          console.error('Failed to fetch data', err);
          setError('Failed to load questions. Please check your connection and retry.');
          setQuestions([]);
          setTotalDocs(0);
          setTotalPages(1);
          setCurrentPage(1);
          setLimit(10);
        }
      })
      .finally(() => {
        setLoading(false);
        if (questionListRef.current) {
          questionListRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });

    return () => controller.abort();
  }, [currentAppliedFilters, studyView, deckPage, targetIdsKey]); // Make sure this runs on filter/deck changes

  // Clamp URL page to server-corrected page (only in main 'all' mode)
  useEffect(() => {
    if (studyView === 'all' && !loading && totalPages > 0) {
      const urlPage = parseInt(searchParams.get('page') || '1', 10);
      if (urlPage !== currentPage) {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('page', String(currentPage));
        router.push('?' + newParams.toString(), { scroll: false });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, totalPages, currentPage, studyView, totalDocs]);

  // Clear filters (applied + staged)
  const clearAllFilters = () => {
    setSearchTerm('');
    setPendingExam('');
    setPendingSubject('');
    setPendingYear('');
    router.push('?' + new URLSearchParams({ page: '1', limit: String(limit) }).toString(), { scroll: false });
    setIsFilterOpen(false);
    filterToggleBtnRef.current?.focus();
  };

  const clearIndividualFilter = (filterName) => {
    const newParams = new URLSearchParams(searchParams);
    if (filterName === 'search') {
      setSearchTerm('');
      newParams.delete('search');
    } else {
      newParams.delete(filterName);
      // also sync staged if panel open
      if (isFilterOpen) {
        if (filterName === 'exam') setPendingExam('');
        if (filterName === 'subject') setPendingSubject('');
        if (filterName === 'year') setPendingYear('');
      }
    }
    newParams.set('page', '1');
    router.push('?' + newParams.toString(), { scroll: false });
  };

  // Pagination helpers
  const goToPage = (pageNumber) => {
    if (pageNumber > 0 && pageNumber <= totalPages && pageNumber !== currentPage) {
      if (studyView !== 'all') {
        setDeckPage(pageNumber);
        return;
      }
      const newParams = new URLSearchParams(searchParams);
      newParams.set('page', String(pageNumber));
      router.push('?' + newParams.toString(), { scroll: false });
    }
  };
  const nextPage = () => goToPage(currentPage + 1);
  const prevPage = () => goToPage(currentPage - 1);

  // Active filter chips
  const activeFilterDisplay = useMemo(() => {
    const active = [];
    if (currentAppliedFilters.exam) active.push({ name: 'Exam', value: currentAppliedFilters.exam, key: 'exam' });
    if (currentAppliedFilters.subject) active.push({ name: 'Subject', value: currentAppliedFilters.subject, key: 'subject' });
    if (currentAppliedFilters.year) active.push({ name: 'Year', value: currentAppliedFilters.year, key: 'year' });
    if (currentAppliedFilters.search) active.push({ name: 'Search', value: currentAppliedFilters.search, key: 'search' });
    return active;
  }, [currentAppliedFilters]);

  const hasActiveFilters = !!(
    currentAppliedFilters.exam ||
    currentAppliedFilters.subject ||
    currentAppliedFilters.year ||
    currentAppliedFilters.search
  );

  const printSetHref = useMemo(() => {
    const qp = new URLSearchParams();
    if (studyView === 'bookmarked' && studySummary.bookmarkIds.length > 0) {
      qp.set('ids', studySummary.bookmarkIds.slice(0, 100).join(','));
    } else if (studyView === 'mistakes' && studySummary.mistakeIds.length > 0) {
      qp.set('ids', studySummary.mistakeIds.slice(0, 100).join(','));
    } else {
      if (currentAppliedFilters.exam) qp.set('exam', currentAppliedFilters.exam);
      if (currentAppliedFilters.subject) qp.set('subject', currentAppliedFilters.subject);
      if (currentAppliedFilters.year) qp.set('year', String(currentAppliedFilters.year));
      if (currentAppliedFilters.search) qp.set('search', currentAppliedFilters.search);
    }
    const qs = qp.toString();
    return `/questions/print${qs ? `?${qs}` : ''}`;
  }, [currentAppliedFilters, studyView, studySummary.bookmarkIds, studySummary.mistakeIds]);

  // pageTitle helper
  const pageTitle = useMemo(() => {
    const bits = [];
    if (currentAppliedFilters.exam) bits.push(currentAppliedFilters.exam);
    if (currentAppliedFilters.subject) bits.push(currentAppliedFilters.subject);
    if (currentAppliedFilters.year) bits.push(currentAppliedFilters.year);
    if (currentAppliedFilters.search) bits.push(`"${currentAppliedFilters.search}"`);
    const prefix = bits.length ? `${bits.join(' ')} PYQs | ` : '';
    const pageNum = totalPages > 1 ? `Page ${currentPage} of ${totalPages} | ` : '';
    return `${prefix}MCA Entrance Question Bank ${pageNum}| Maarula Classes`;
  }, [currentAppliedFilters, currentPage, totalPages]);

  const pageDescription = useMemo(() => {
    const bits = [];
    if (currentAppliedFilters.exam) bits.push(currentAppliedFilters.exam);
    if (currentAppliedFilters.subject) bits.push(currentAppliedFilters.subject);
    if (currentAppliedFilters.year) bits.push(`Year ${currentAppliedFilters.year}`);
    if (currentAppliedFilters.search) bits.push(`matching "${currentAppliedFilters.search}"`);
    const filterDesc = bits.length ? `Filtered by ${bits.join(', ')}. ` : '';
    return `Practice 17 years of MCA entrance PYQs (NIMCET, CUET PG & more) with detailed solutions and video explanations across Mathematics, Computer Science, English, Logical Reasoning, and Aptitude. ${filterDesc}Search and filter to prepare smarter.`;
  }, [currentAppliedFilters]);

  // prev/next urls for SEO
  const canonicalUrl = absUrl(pathname, searchParams.toString());
  const prevQuery = new URLSearchParams(searchParams);
  prevQuery.set('page', String(currentPage - 1));
  const nextQuery = new URLSearchParams(searchParams);
  nextQuery.set('page', String(currentPage + 1));
  const showPrevNext = totalPages > 1;
  const prevPageUrl =
    showPrevNext && currentPage > 1 ? absUrl(pathname, prevQuery.toString()) : null;
  const nextPageUrl =
    showPrevNext && currentPage < totalPages ? absUrl(pathname, nextQuery.toString()) : null;

  // Retry fetch (for error state)
  const retryFetch = () => {
    // Keep params same — trigger useEffect by nudging page param (or call fetch directly)
    const newParams = new URLSearchParams(searchParams);
    newParams.set('page', String(currentAppliedFilters.page || 1));
    router.push('?' + newParams.toString(), { scroll: false });
  };

  // Page number generation (compact with ellipses)
  const renderPageButtons = () => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - 2);
    let end = Math.min(totalPages, currentPage + 2);

    if (currentPage <= 3) end = Math.min(totalPages, maxVisible);
    if (currentPage > totalPages - 3) start = Math.max(1, totalPages - maxVisible + 1);

    if (start > 1) {
      pages.push(
        <button
          key={1}
          onClick={() => goToPage(1)}
          className={`${styles.paginationButton} ${currentPage === 1 ? styles.activePage : ''}`}
          aria-label="Page 1"
        >
          1
        </button>
      );
      if (start > 2) pages.push(<span key="sep-start" className={styles.ellipsis}>...</span>);
    }

    for (let i = start; i <= end; i++) {
      pages.push(
        <button
          key={i}
          onClick={() => goToPage(i)}
          className={`${styles.paginationButton} ${currentPage === i ? styles.activePage : ''}`}
          aria-label={`Page ${i}`}
          disabled={loading}
        >
          {i}
        </button>
      );
    }

    if (end < totalPages) {
      if (end < totalPages - 1) pages.push(<span key="sep-end" className={styles.ellipsis}>...</span>);
      pages.push(
        <button
          key={totalPages}
          onClick={() => goToPage(totalPages)}
          className={`${styles.paginationButton} ${currentPage === totalPages ? styles.activePage : ''}`}
          aria-label={`Page ${totalPages}`}
        >
          {totalPages}
        </button>
      );
    }

    return pages;
  };

  return (
    <>
      {/* Hero / Intro */}
      <section className={styles.heroSection}>
        <h1>MCA Entrance <span>Previous Year Question Bank</span></h1>
        <p className={styles.subheading}>
          Master your MCA entrance preparation with over 17 years of solved PYQs from NIMCET, CUET PG, and top universities.
          Get detailed step-by-step solutions and expert insights—all 100% free.
        </p>

        <ul className={styles.benefitList}>
          <li>
            <strong>Topic-wise Mapping</strong>
            Mapped to the latest exam patterns for pinpoint focus.
          </li>
          <li>
            <strong>Expert Solutions</strong>
            Step-by-step verified explanations and video solutions.
          </li>
          <li>
            <strong>Smart Filters</strong>
            Fast keywords and exam filters to target your weak areas.
          </li>
          <li>
            <strong>Always 100% Free</strong>
            Access NIMCET and CUET PG PYQs at zero cost.
          </li>
        </ul>

        <div className={styles.pyqPromo}>
          <h3>Looking for Full-Length Papers?</h3>
          <p>
            Don't just practice questions—simulate the real exam. Browse our interactive
            Full Year-wise Question Papers to build your speed and accuracy.
          </p>
          <Link href="/resources" prefetch={false} className={styles.pyqPromoBtn}>
            Browse Full Papers →
          </Link>
        </div>

        <nav className={styles.hubNav} aria-label="Browse by category">
          <h3>Quick Access by Exam or Subject</h3>
          <ul>
            <li><Link href="/questions?exam=NIMCET" prefetch={false}>NIMCET Library</Link></li>
            <li><Link href="/questions?exam=CUET PG" prefetch={false}>CUET PG Hub</Link></li>
            <li><Link href="/questions?subject=Mathematics" prefetch={false}>Mathematics</Link></li>
            <li><Link href="/questions?subject=Computer" prefetch={false}>Computer Science</Link></li>
            <li><Link href="/questions?subject=English" prefetch={false}>General English</Link></li>
            <li><Link href="/questions?subject=Logical%20Reasoning" prefetch={false}>Logical Reasoning</Link></li>
            <li><Link href="/questions?subject=Aptitude" prefetch={false}>Quantitative Aptitude</Link></li>
          </ul>
        </nav>
      </section>

      {/* ─── Topic-wise Practice Cards with Marks & Time ─── */}
      <section className={styles.topicSection}>
        <div className={styles.topicContainer}>
          <h2 className={styles.topicSectionTitle}>Practice by Exam & Topic</h2>
          <p className={styles.topicSectionSub}>Jump directly into topic-wise PYQs with exam details — marks, time, and negative marking.</p>

          {/* NIMCET Exam Card */}
          <ExamAccordionCard
            title="NIMCET — NIT MCA Common Entrance Test"
            meta={
              <>
                <span className={styles.metaBadge}>🕐 120 Minutes</span>
                <span className={styles.metaBadge}>📝 120 Questions</span>
                <span className={styles.metaBadge}>🏆 1000 Marks</span>
                <span className={`${styles.metaBadge} ${styles.metaNeg}`}>⚠️ Negative Marking: 1/4th deduction</span>
              </>
            }
          >
            {/* Part I — Mathematics */}
            <div className={styles.sectionBlock}>
              <div className={styles.sectionHeader2}>
                <h4>Part I — Mathematics</h4>
                <div className={styles.sectionMeta}>
                  <span>50 Qs</span><span>+12 / −3</span><span>70 min</span><span>600 marks</span>
                </div>
              </div>
              <div className={styles.topicCardGrid}>
                {[
                  'Calculus', 'Algebra', 'Matrices', 'Determinants', 'Probability', 'Statistics',
                  'Trigonometry', 'Coordinate Geometry', 'Differential Equations', 'Integration',
                  'Sequences & Series', 'Set Theory', 'Relations & Functions', 'Limits & Continuity',
                  'Complex Numbers', 'Binomial Theorem', 'Straight Lines', 'Circles', 'Conic Sections',
                  'Vectors', '3D Geometry', 'Permutations & Combinations', 'Mathematical Induction',
                  'Quadratic Equations', 'Logarithms'
                ].map(topic => <TopicAccordionCard key={topic} topic={topic} exam="NIMCET" subject="Mathematics" />)}
              </div>
            </div>

            {/* Part II — Analytical Ability & Logical Reasoning */}
            <div className={styles.sectionBlock}>
              <div className={styles.sectionHeader2}>
                <h4>Part II — Analytical Ability & Logical Reasoning</h4>
                <div className={styles.sectionMeta}>
                  <span>40 Qs</span><span>+6 / −1.5</span><span>30 min</span><span>240 marks</span>
                </div>
              </div>
              <div className={styles.topicCardGrid}>
                {[
                  'Coding-Decoding', 'Blood Relations', 'Syllogisms', 'Arrangements',
                  'Puzzles', 'Data Interpretation', 'Number Series', 'Analogies',
                  'Direction Sense', 'Seating Arrangement', 'Data Sufficiency', 'Venn Diagrams'
                ].map(topic => <TopicAccordionCard key={topic} topic={topic} exam="NIMCET" subject="Logical Reasoning" />)}
              </div>
            </div>

            {/* Part III — Computer Awareness */}
            <div className={styles.sectionBlock}>
              <div className={styles.sectionHeader2}>
                <h4>Part III — Computer Awareness</h4>
                <div className={styles.sectionMeta}>
                  <span>20 Qs</span><span>+6 / −1.5</span><span>20 min</span><span>120 marks</span>
                </div>
              </div>
              <div className={styles.topicCardGrid}>
                {[
                  'Data Structures', 'Algorithms', 'DBMS', 'Operating Systems',
                  'Computer Networks', 'C Programming', 'Boolean Algebra', 'Number Systems',
                  'Digital Logic', 'Computer Architecture'
                ].map(topic => <TopicAccordionCard key={topic} topic={topic} exam="NIMCET" subject="Computer" />)}
              </div>
            </div>

            {/* Part III — General English */}
            <div className={styles.sectionBlock}>
              <div className={styles.sectionHeader2}>
                <h4>Part III — General English</h4>
                <div className={styles.sectionMeta}>
                  <span>10 Qs</span><span>+4 / −1</span><span>20 min</span><span>40 marks</span>
                </div>
              </div>
              <div className={styles.topicCardGrid}>
                {[
                  'Reading Comprehension', 'Grammar', 'Vocabulary', 'Sentence Correction',
                  'Fill in the Blanks', 'Synonyms & Antonyms', 'Idioms & Phrases',
                  'Error Spotting'
                ].map(topic => <TopicAccordionCard key={topic} topic={topic} exam="NIMCET" subject="English" />)}
              </div>
            </div>
          </ExamAccordionCard>

          {/* CUET PG Exam Card */}
          <ExamAccordionCard
            title="CUET PG — Common University Entrance Test (MCA)"
            meta={
              <>
                <span className={styles.metaBadge}>🕐 75 Minutes</span>
                <span className={styles.metaBadge}>📝 75 Questions</span>
                <span className={styles.metaBadge}>🏆 300 Marks</span>
                <span className={styles.metaBadge}>✅ +4 per correct</span>
                <span className={`${styles.metaBadge} ${styles.metaNeg}`}>⚠️ −1 per wrong</span>
              </>
            }
          >
            <div className={styles.sectionBlock}>
              <div className={styles.sectionHeader2}>
                <h4>Mathematics</h4>
                <div className={styles.sectionMeta}>
                  <span>+4 / −1</span>
                </div>
              </div>
              <div className={styles.topicCardGrid}>
                {[
                  'Calculus', 'Algebra', 'Matrices', 'Probability', 'Statistics',
                  'Coordinate Geometry', 'Differential Equations', 'Trigonometry',
                  'Set Theory', 'Number Theory', 'Linear Programming', 'Sequences & Series'
                ].map(topic => <TopicAccordionCard key={topic} topic={topic} exam="CUET PG" subject="Mathematics" />)}
              </div>
            </div>

            <div className={styles.sectionBlock}>
              <div className={styles.sectionHeader2}>
                <h4>Computer Science</h4>
                <div className={styles.sectionMeta}>
                  <span>+4 / −1</span>
                </div>
              </div>
              <div className={styles.topicCardGrid}>
                {[
                  'Data Structures', 'Algorithms', 'DBMS', 'Operating Systems',
                  'Computer Networks', 'C Programming', 'Software Engineering',
                  'Theory of Computation', 'Compiler Design', 'Boolean Algebra',
                  'Digital Logic', 'Computer Architecture'
                ].map(topic => <TopicAccordionCard key={topic} topic={topic} exam="CUET PG" subject="Computer" />)}
              </div>
            </div>

            <div className={styles.sectionBlock}>
              <div className={styles.sectionHeader2}>
                <h4>Reasoning & English</h4>
                <div className={styles.sectionMeta}>
                  <span>+4 / −1</span>
                </div>
              </div>
              <div className={styles.topicCardGrid}>
                {[
                  'Logical Reasoning', 'Analytical Ability', 'Data Interpretation',
                  'Reading Comprehension', 'Grammar', 'Vocabulary'
                ].map(topic => <TopicAccordionCard key={topic} topic={topic} exam="CUET PG" subject="" />)}
              </div>
            </div>
          </ExamAccordionCard>
        </div>
      </section>

      {/* Mobile overlay + sidebar */}
      {isFilterOpen && (
        <div
          className={styles.overlay}
          onClick={() => {
            setIsFilterOpen(false);
            filterToggleBtnRef.current?.focus();
          }}
          aria-hidden="true"
          role="presentation"
        />
      )}

      <aside
        id="filter-panel"
        className={`${styles.filterSidebar} ${isFilterOpen ? styles.open : ''}`}
        aria-label="Filters"
      >
        <div className={styles.filterSidebarInner}>
          <button
            className={styles.closeFilterButton}
            onClick={() => {
              setIsFilterOpen(false);
              filterToggleBtnRef.current?.focus();
            }}
          >
            <X size={24} /> Close Filters
          </button>

          {/* Mobile filter form (staged) */}
          <FilterFormContent
            onSubmitSearch={onSubmitSearch}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            filterOptions={filterOptions}
            pendingExam={pendingExam}
            setPendingExam={setPendingExam}
            pendingSubject={pendingSubject}
            setPendingSubject={setPendingSubject}
            pendingYear={pendingYear}
            setPendingYear={setPendingYear}
            applyFilters={applyFilters}
            clearAllFilters={clearAllFilters}
            filterLoading={filterLoading}
          />
        </div>
      </aside>

      {/* Main content */}
      <div className={styles.container}>
        <main aria-busy={loading} aria-live="polite" aria-describedby="list-status">
          {/* Breadcrumbs (visual) */}
          <nav aria-label="Breadcrumb" className={styles.visualBreadcrumbs}>
            <Link href="/">Home</Link>
            <span aria-hidden="true">›</span>
            <Link href="/questions">Question Bank</Link>
            {currentAppliedFilters.exam && (
              <>
                <span aria-hidden="true">›</span>
                <span>{currentAppliedFilters.exam}</span>
              </>
            )}
            {currentAppliedFilters.subject && (
              <>
                <span aria-hidden="true">›</span>
                <span>{currentAppliedFilters.subject}</span>
              </>
            )}
            {currentAppliedFilters.year && (
              <>
                <span aria-hidden="true">›</span>
                <span>{currentAppliedFilters.year}</span>
              </>
            )}
          </nav>

          {/* Daily Question of the Day Challenge (rotates daily at 00:00 IST) */}
          <DailyChallengeWidget inline />

          {/* List header & controls */}
          <div className={styles.listControlsContainer}>
            {/* Personal Study Decks (hydrated client-side) */}
            {mounted && (
              <div className={styles.studyDeckBar} role="tablist" aria-label="Question Study Views">
                <div className={styles.studyTabs}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={studyView === 'all'}
                    onClick={() => setStudyView('all')}
                    className={`${styles.studyTab} ${studyView === 'all' ? styles.studyTabActive : ''}`}
                  >
                    All Questions
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={studyView === 'bookmarked'}
                    onClick={() => { setDeckPage(1); setStudyView('bookmarked'); }}
                    className={`${styles.studyTab} ${studyView === 'bookmarked' ? styles.studyTabActive : ''}`}
                  >
                    <Bookmark size={15} aria-hidden="true" />
                    Bookmarked ({studySummary.bookmarkIds.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={studyView === 'mistakes'}
                    onClick={() => { setDeckPage(1); setStudyView('mistakes'); }}
                    className={`${styles.studyTab} ${studyView === 'mistakes' ? styles.studyTabActive : ''}`}
                  >
                    <AlertCircle size={15} aria-hidden="true" />
                    My Mistakes ({studySummary.mistakeIds.length})
                  </button>
                </div>

                {studySummary.solvedCorrectIds.length > 0 && studyView === 'all' && (
                  <span className={styles.solvedCounterPill}>
                    <CheckCircle2 size={14} aria-hidden="true" />
                    {studySummary.solvedCorrectIds.length} Solved
                  </span>
                )}

                {studyView === 'mistakes' && studySummary.mistakeIds.length > 0 && (
                  <Link
                    href={`/test?ids=${encodeURIComponent(studySummary.mistakeIds.slice(0, 100).join(','))}`}
                    className={styles.practiceDeckBtn}
                  >
                    <Play size={14} aria-hidden="true" />
                    Practice Mistakes Test
                  </Link>
                )}

                {studyView === 'bookmarked' && studySummary.bookmarkIds.length > 0 && (
                  <Link
                    href={`/test?ids=${encodeURIComponent(studySummary.bookmarkIds.slice(0, 100).join(','))}`}
                    className={styles.practiceDeckBtn}
                  >
                    <Play size={14} aria-hidden="true" />
                    Practice Bookmarks Test
                  </Link>
                )}
              </div>
            )}

            <div className={styles.listHeader}>
              <span id="list-status" role="status" aria-live="polite">
                {loading ? (
                  <>
                    <Loader2 size={18} className={styles.spinner} /> Loading…
                  </>
                ) : (
                  `Showing ${questions.length} of ${totalDocs} questions`
                )}
              </span>

              <div className={styles.headerControls}>
                <Link href={printSetHref} prefetch={false} className={styles.printSetLink}>
                  <Printer size={16} aria-hidden="true" /> Print Set
                </Link>
                <button
                  ref={filterToggleBtnRef}
                  className={styles.filterToggleButton}
                  onClick={() => setIsFilterOpen(!isFilterOpen)}
                  aria-expanded={isFilterOpen}
                  aria-controls="filter-panel"
                >
                  <Filter size={18} /> Filters
                </button>
              </div>
            </div>

            {/* Inline filter panel (desktop) */}
            <div
              id="filter-panel-inline"
              className={`${styles.filterPanel} ${isFilterOpen ? styles.open : ''}`}
            >
              <FilterFormContent
                onSubmitSearch={onSubmitSearch}
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                filterOptions={filterOptions}
                pendingExam={pendingExam}
                setPendingExam={setPendingExam}
                pendingSubject={pendingSubject}
                setPendingSubject={setPendingSubject}
                pendingYear={pendingYear}
                setPendingYear={setPendingYear}
                applyFilters={applyFilters}
                clearAllFilters={clearAllFilters}
                filterLoading={filterLoading}
              />
            </div>

            {/* Active filter chips */}
            {activeFilterDisplay.length > 0 && (
              <div className={styles.activeFiltersDisplay}>
                {activeFilterDisplay.map((f) => (
                  <span key={f.key} className={styles.activeFilterTag}>
                    {f.name}: <strong>{f.value}</strong>
                    <button
                      onClick={() => clearIndividualFilter(f.key)}
                      className={styles.clearFilterTagButton}
                      aria-label={`Clear ${f.name} filter: ${f.value}`}
                    >
                      <X size={14} />
                    </button>
                  </span>
                ))}
                <button onClick={clearAllFilters} className={styles.clearAllActiveTagsButton}>
                  Clear All
                </button>
              </div>
            )}
          </div>

          {/* Results */}
          <div className={styles.questionList} ref={questionListRef}>
            {error ? (
              <div className={styles.errorBox} role="alert" aria-live="assertive">
                <p>{error}</p>
                <div className={styles.errorActions}>
                  <button onClick={retryFetch} className={styles.retryButton}>
                    <RefreshCw size={16} /> Retry
                  </button>
                  <button onClick={clearAllFilters} className={styles.clearAllFiltersButton}>
                    Clear All Filters
                  </button>
                </div>
              </div>
            ) : loading ? (
              <div className={styles.skeletonContainer}>
                {Array.from({ length: limit }).map((_, i) => (
                  <div key={i} className={styles.questionCardSkeleton}>
                    <div className={styles.skeletonLine} style={{ width: '30%' }} />
                    <div className={styles.skeletonLine} style={{ width: '90%' }} />
                    <div className={styles.skeletonLine} style={{ width: '75%' }} />
                    <div className={styles.skeletonLine} style={{ width: '20%', marginTop: 20 }} />
                  </div>
                ))}
              </div>
            ) : questions.length > 0 ? (
              <>
                {questions.map((q) => {
                  const qId = q?._id ? String(q._id) : '';
                  const isBookmarked = mounted && qId && studySummary.bookmarkIds.includes(qId);
                  const attemptStatus = mounted && qId ? studySummary.attempts[qId]?.status : null;

                  return (
                    <div key={q?._id} className={styles.questionCard}>
                      <div className={styles.cardTopRow}>
                        <div className={styles.tags}>
                          {q?.exam && <span className={styles.tag}>{q.exam}</span>}
                          {q?.subject && <span className={styles.tag}>{q.subject}</span>}
                          {q?.year && <span className={styles.tag}>{q.year}</span>}
                          {attemptStatus === 'correct' && (
                            <span className={`${styles.statusPill} ${styles.statusCorrect}`}>✓ Solved</span>
                          )}
                          {attemptStatus === 'wrong' && (
                            <span className={`${styles.statusPill} ${styles.statusWrong}`}>✕ Mistake</span>
                          )}
                          {attemptStatus === 'revealed' && (
                            <span className={`${styles.statusPill} ${styles.statusRevealed}`}>Viewed</span>
                          )}
                        </div>
                        {mounted && qId && (
                          <button
                            type="button"
                            onClick={() => toggleQuestionBookmark(qId)}
                            aria-pressed={isBookmarked}
                            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark question'}
                            className={`${styles.cardBookmarkBtn} ${isBookmarked ? styles.cardBookmarkBtnActive : ''}`}
                            title={isBookmarked ? 'Remove bookmark' : 'Bookmark for revision'}
                          >
                            <Bookmark size={16} fill={isBookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <Link href={`/question/${q?._id}`} prefetch={false} className={styles.cardBodyLink}>
                        <div className={styles.questionText}>
                          <MathPreview latexString={q?.questionText || ''} />
                        </div>
                        <div className={styles.viewLink}>View Solution &rarr;</div>
                      </Link>
                    </div>
                  );
                })}

                {/* Pagination (advanced) */}
                {totalPages > 1 && (
                  <nav className={styles.paginationControls} aria-label="Pagination">
                    <button
                      onClick={prevPage}
                      disabled={currentPage === 1 || loading}
                      className={styles.paginationButton}
                      aria-label="Previous page"
                    >
                      <ChevronLeft size={20} /> Previous
                    </button>

                    <div className={styles.pageButtonsContainer} role="navigation" aria-label="Page numbers">
                      {renderPageButtons()}
                    </div>

                    <button
                      onClick={nextPage}
                      disabled={currentPage === totalPages || loading}
                      className={styles.paginationButton}
                      aria-label="Next page"
                    >
                      Next <ChevronRight size={20} />
                    </button>

                    {/* Go to Page Input */}
                    <div className={styles.goToContainer} aria-hidden={loading}>
                      <input
                        type="number"
                        min="1"
                        max={totalPages}
                        placeholder="Go to"
                        value={jumpPage}
                        onChange={(e) => setJumpPage(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const page = Number(jumpPage);
                            if (page >= 1 && page <= totalPages) goToPage(page);
                            else alert(`Please enter a number between 1 and ${totalPages}`);
                          }
                        }}
                        aria-label="Go to page number"
                        className={styles.goToInput}
                      />
                      <button
                        onClick={() => {
                          const page = Number(jumpPage);
                          if (page >= 1 && page <= totalPages) goToPage(page);
                          else alert(`Please enter a number between 1 and ${totalPages}`);
                        }}
                        className={styles.paginationButton}
                      >
                        Go
                      </button>
                    </div>
                  </nav>
                )}
              </>
            ) : (
              <div className={styles.noResults} role="status" aria-live="polite">
                <h3>
                  {studyView === 'bookmarked'
                    ? 'No Bookmarked Questions Yet'
                    : studyView === 'mistakes'
                      ? 'No Mistakes Recorded Yet'
                      : 'No Questions Found'}
                </h3>
                <p>
                  {studyView === 'bookmarked'
                    ? 'Click the bookmark icon on any question to save it for quick revision.'
                    : studyView === 'mistakes'
                      ? 'Questions you miss while practicing or taking mock tests will automatically appear here for revision.'
                      : 'Try clearing some filters or adjusting your search term.'}
                </p>
                {studyView !== 'all' ? (
                  <button onClick={() => setStudyView('all')} className={styles.clearAllFiltersButton}>
                    Browse All Questions
                  </button>
                ) : (
                  <button onClick={clearAllFilters} className={styles.clearAllFiltersButton}>
                    Clear All Filters
                  </button>
                )}
              </div>
            )}
          </div>

          {/* FAQ */}
          <section className={styles.faq}>
            <h2>FAQs</h2>
            <details>
              <summary>Are these questions updated for the latest NIMCET/CUET-PG pattern?</summary>
              <p>
                Yes. We continuously update question tags and solutions to reflect the latest pattern and syllabus.
              </p>
            </details>
            <details>
              <summary>Do all questions have solutions or videos?</summary>
              <p>
                All listed questions include detailed step-by-step solutions, and many also include short video explanations.
              </p>
            </details>
            <details>
              <summary>Can I filter by subject or specific topics?</summary>
              <p>
                Use the filters for exam and subject, and the search box for topics, keywords, or formula names.
              </p>
            </details>
            <details>
              <summary>Do I need to pay for the question bank?</summary>
              <p>
                No, Mathem Solvex Offers you everything for free, you do not need to pay anything for question bank You will get NIMCET and CUET PYQ and all the information for free.
              </p>
            </details>
          </section>
        </main>
      </div>
    </>
  );
};

export default QuestionLibraryPage;
