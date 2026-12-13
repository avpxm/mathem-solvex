const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

export function toTopicSlug(value = "") {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function fromSlugFallback(slug = "") {
  return decodeURIComponent(String(slug))
    .replace(/-/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export const CURATED_TOPICS = [
  { subject: "Mathematics", topic: "Calculus", weightage: "High Weightage (8–12 Qs in NIMCET)", tip: "Focus on standard limits, L'Hopital shortcuts, definite integral properties (King's & Queen's rule), and maxima-minima." },
  { subject: "Mathematics", topic: "Matrices", weightage: "Core Algebra (3–5 Qs)", tip: "Master Cayley-Hamilton theorem, inverse/adjoint shortcuts, rank, and system of linear equations consistency." },
  { subject: "Mathematics", topic: "Determinants", weightage: "Core Algebra (2–4 Qs)", tip: "Use row/column operations or put simple boundary values for variables when checking identity options." },
  { subject: "Mathematics", topic: "Probability", weightage: "High Weightage (4–6 Qs)", tip: "Practice Bayes' theorem, conditional probability, binomial variance, and complement counting (1 - P(none))." },
  { subject: "Mathematics", topic: "Vectors", weightage: "High Scoring (4–5 Qs)", tip: "Memorize scalar/vector triple product properties and projection/perpendicularity dot-product identities." },
  { subject: "Mathematics", topic: "Coordinate Geometry", weightage: "High Weightage (5–7 Qs)", tip: "Revise chord of contact (T = 0), eccentricity of conics, and family of lines/circles." },
  { subject: "Mathematics", topic: "Differential Equations", weightage: "3–4 Qs", tip: "Practice order/degree edge cases, variable separable, homogeneous, and integrating factor forms." },
  { subject: "Mathematics", topic: "Trigonometry", weightage: "3–4 Qs", tip: "Master inverse trig domain/range checks and angle-substitution tricks on MCQ options." },
  { subject: "Mathematics", topic: "Set Theory", weightage: "2–3 Qs", tip: "Use Venn diagrams and symmetric difference / cardinality identities to solve fast." },
  { subject: "Mathematics", topic: "Sequences & Series", weightage: "2–4 Qs", tip: "Keep AP/GP/HP sum formulas, AM-GM inequality, and telescoping series ready." },
  { subject: "Mathematics", topic: "Permutation & Combination", weightage: "3–4 Qs", tip: "Drill circular permutations, identical objects distribution (stars & bars), and derangements." },
  { subject: "Computer", topic: "Data Structures", weightage: "CUET PG & NIMCET Key", tip: "Focus on AVL rotations, BST traversals, heap time complexities, and infix/postfix stack traces." },
  { subject: "Computer", topic: "Operating Systems", weightage: "Core CS", tip: "Master CPU scheduling turnaround/waiting math, Banker's deadlock algorithm, and page replacement faults." },
  { subject: "Computer", topic: "Digital Logic", weightage: "NIMCET High Frequency", tip: "Drill 2's complement overflow, K-map simplification, SOP/POS canonical forms, and IEEE-754 conversions." },
  { subject: "Computer", topic: "DBMS", weightage: "Core CS", tip: "Practice normal forms (1NF–BCNF), candidate key closure sets, and SQL JOIN/GROUP BY queries." },
  { subject: "Computer", topic: "C Programming", weightage: "CUET PG & NIMCET", tip: "Watch pointer arithmetic, operator precedence, recursion stack frames, and static variable persistence." },
  { subject: "Reasoning", topic: "Logical Reasoning", weightage: "40 Qs in NIMCET", tip: "Build speed on syllogisms, blood relations, seating arrangements, and coding-decoding patterns." },
  { subject: "English", topic: "Reading Comprehension", weightage: "10 Qs in NIMCET", tip: "Read questions before the passage to locate key facts, tone, and synonyms faster." },
];

export async function fetchTopicHubCatalog() {
  let liveRows = [];
  try {
    const res = await fetch(`${API_BASE}/api/questions/topics`, {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.topics)) liveRows = data.topics;
    }
  } catch {
    // Fallback to curated catalog when API is offline during static build
  }

  const map = new Map();

  const filteredRows = liveRows
    .filter((row) => (row?.count || 0) >= 3 && String(row?.topic || "").trim().length >= 2)
    .slice(0, 120);

  for (const row of filteredRows) {
    const sSlug = toTopicSlug(row.subject);
    const tSlug = toTopicSlug(row.topic);
    if (!sSlug || !tSlug) continue;
    const key = `${sSlug}::${tSlug}`;
    const curatedMatch = CURATED_TOPICS.find(
      (c) => toTopicSlug(c.subject) === sSlug && toTopicSlug(c.topic) === tSlug
    );
    map.set(key, {
      subject: row.subject,
      topic: row.topic,
      subjectSlug: sSlug,
      topicSlug: tSlug,
      count: row.count || 0,
      exams: Array.isArray(row.exams) ? row.exams : [],
      latestYear: row.latestYear || null,
      weightage: curatedMatch?.weightage || null,
      tip: curatedMatch?.tip || null,
    });
  }

  for (const c of CURATED_TOPICS) {
    const sSlug = toTopicSlug(c.subject);
    const tSlug = toTopicSlug(c.topic);
    const key = `${sSlug}::${tSlug}`;
    if (!map.has(key)) {
      map.set(key, {
        subject: c.subject,
        topic: c.topic,
        subjectSlug: sSlug,
        topicSlug: tSlug,
        count: 0,
        exams: ["NIMCET", "CUET PG"],
        latestYear: null,
        weightage: c.weightage,
        tip: c.tip,
      });
    }
  }

  return Array.from(map.values());
}
