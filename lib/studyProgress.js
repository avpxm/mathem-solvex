"use client";

const STORAGE_KEY = "maarula_study_progress_v1";
export const PROGRESS_EVENT = "maarula:study-progress-updated";

const EMPTY_PROGRESS = {
  bookmarks: [],
  attempts: {},
};

const safeParse = (raw) => {
  if (!raw) return { ...EMPTY_PROGRESS, bookmarks: [], attempts: {} };
  try {
    const parsed = JSON.parse(raw);
    return {
      bookmarks: Array.isArray(parsed?.bookmarks) ? parsed.bookmarks.map(String) : [],
      attempts: parsed?.attempts && typeof parsed.attempts === "object" ? parsed.attempts : {},
    };
  } catch {
    return { ...EMPTY_PROGRESS, bookmarks: [], attempts: {} };
  }
};

export function getStudyProgress() {
  if (typeof window === "undefined") {
    return { ...EMPTY_PROGRESS, bookmarks: [], attempts: {} };
  }
  try {
    return safeParse(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return { ...EMPTY_PROGRESS, bookmarks: [], attempts: {} };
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

  return saveStudyProgress({
    ...current,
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

  for (const entry of entries) {
    if (!entry?.id || !entry?.status) continue;
    nextAttempts[String(entry.id)] = {
      status: entry.status,
      selectedOption: entry.selectedOption ?? null,
      updatedAt: now,
    };
  }

  return saveStudyProgress({
    ...current,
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

  return {
    bookmarkIds: progress.bookmarks,
    mistakeIds,
    solvedCorrectIds,
    attempts: progress.attempts,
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
