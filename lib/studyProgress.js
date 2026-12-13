"use client";

const STORAGE_KEY = "maarula_study_progress_v1";
export const PROGRESS_EVENT = "maarula:study-progress-updated";

const EMPTY_STREAK = {
  count: 0,
  best: 0,
  lastSolvedDate: null,
};

const EMPTY_PROGRESS = {
  bookmarks: [],
  attempts: {},
  streak: { ...EMPTY_STREAK },
};

const getLocalDateKey = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const safeParse = (raw) => {
  if (!raw) {
    return { ...EMPTY_PROGRESS, bookmarks: [], attempts: {}, streak: { ...EMPTY_STREAK } };
  }
  try {
    const parsed = JSON.parse(raw);
    return {
      bookmarks: Array.isArray(parsed?.bookmarks) ? parsed.bookmarks.map(String) : [],
      attempts: parsed?.attempts && typeof parsed.attempts === "object" ? parsed.attempts : {},
      streak:
        parsed?.streak && typeof parsed.streak === "object"
          ? {
              count: Number(parsed.streak.count) || 0,
              best: Number(parsed.streak.best) || 0,
              lastSolvedDate: parsed.streak.lastSolvedDate || null,
            }
          : { ...EMPTY_STREAK },
    };
  } catch {
    return { ...EMPTY_PROGRESS, bookmarks: [], attempts: {}, streak: { ...EMPTY_STREAK } };
  }
};

function computeUpdatedStreak(prevStreak = EMPTY_STREAK) {
  const today = getLocalDateKey(0);
  const yesterday = getLocalDateKey(-1);

  if (prevStreak.lastSolvedDate === today) {
    return {
      ...prevStreak,
      count: Math.max(prevStreak.count || 1, 1),
      best: Math.max(prevStreak.best || 1, prevStreak.count || 1),
    };
  }

  const nextCount = prevStreak.lastSolvedDate === yesterday ? (prevStreak.count || 0) + 1 : 1;
  return {
    count: nextCount,
    best: Math.max(prevStreak.best || 0, nextCount),
    lastSolvedDate: today,
  };
}

export function getStudyProgress() {
  if (typeof window === "undefined") {
    return { ...EMPTY_PROGRESS, bookmarks: [], attempts: {}, streak: { ...EMPTY_STREAK } };
  }
  try {
    return safeParse(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return { ...EMPTY_PROGRESS, bookmarks: [], attempts: {}, streak: { ...EMPTY_STREAK } };
  }
}

function saveStudyProgress(next) {
  if (typeof window === "undefined") return next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: next }));
  } catch (err) {
    console.warn("Could not persist study progress:", err);
  }
  return next;
}

export function isQuestionBookmarked(questionId) {
  if (!questionId) return false;
  const id = String(questionId);
  return getStudyProgress().bookmarks.includes(id);
}

export function toggleQuestionBookmark(questionId) {
  if (!questionId) return { bookmarked: false, progress: getStudyProgress() };
  const id = String(questionId);
  const current = getStudyProgress();
  const exists = current.bookmarks.includes(id);
  const nextBookmarks = exists
    ? current.bookmarks.filter((item) => item !== id)
    : [id, ...current.bookmarks];

  const next = saveStudyProgress({
    ...current,
    bookmarks: nextBookmarks,
  });

  return { bookmarked: !exists, progress: next };
}

export function recordQuestionAttempt(questionId, status, selectedOption = null) {
  if (!questionId) return getStudyProgress();
  const id = String(questionId);
  const current = getStudyProgress();
  const prev = current.attempts[id];

  // Do not downgrade a previously attempted result to mere 'revealed'
  const effectiveStatus =
    status === "revealed" && (prev?.status === "correct" || prev?.status === "wrong")
      ? prev.status
      : status;

  const shouldCountStreak = status === "correct" || status === "wrong";
  const nextStreak = shouldCountStreak ? computeUpdatedStreak(current.streak) : current.streak;

  return saveStudyProgress({
    ...current,
    streak: nextStreak,
    attempts: {
      ...current.attempts,
      [id]: {
        status: effectiveStatus,
        selectedOption: selectedOption ?? prev?.selectedOption ?? null,
        updatedAt: Date.now(),
      },
    },
  });
}

export function recordBatchAttempts(entries = []) {
  if (!Array.isArray(entries) || entries.length === 0) return getStudyProgress();
  const current = getStudyProgress();
  const nextAttempts = { ...current.attempts };
  const now = Date.now();
  let hadSolved = false;

  for (const entry of entries) {
    if (!entry?.id || !entry?.status) continue;
    if (entry.status === "correct" || entry.status === "wrong") hadSolved = true;
    nextAttempts[String(entry.id)] = {
      status: entry.status,
      selectedOption: entry.selectedOption ?? null,
      updatedAt: now,
    };
  }

  return saveStudyProgress({
    ...current,
    streak: hadSolved ? computeUpdatedStreak(current.streak) : current.streak,
    attempts: nextAttempts,
  });
}

export function getStudySummary() {
  const progress = getStudyProgress();
  const mistakeIds = [];
  const solvedCorrectIds = [];

  for (const [id, info] of Object.entries(progress.attempts)) {
    if (info?.status === "wrong") mistakeIds.push(id);
    else if (info?.status === "correct") solvedCorrectIds.push(id);
  }

  const today = getLocalDateKey(0);
  const yesterday = getLocalDateKey(-1);
  const lastDate = progress.streak?.lastSolvedDate || null;
  const activeCount =
    lastDate === today || lastDate === yesterday ? progress.streak?.count || 0 : 0;

  return {
    bookmarkIds: progress.bookmarks,
    mistakeIds,
    solvedCorrectIds,
    attempts: progress.attempts,
    streakCount: activeCount,
    bestStreak: progress.streak?.best || 0,
    solvedToday: lastDate === today,
  };
}

export function subscribeStudyProgress(callback) {
  if (typeof window === "undefined") return () => {};
  const onLocalUpdate = () => callback(getStudySummary());
  const onStorage = (e) => {
    if (e.key === STORAGE_KEY) callback(getStudySummary());
  };
  window.addEventListener(PROGRESS_EVENT, onLocalUpdate);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PROGRESS_EVENT, onLocalUpdate);
    window.removeEventListener("storage", onStorage);
  };
}
