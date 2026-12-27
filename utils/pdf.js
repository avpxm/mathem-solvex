import pdfManifest from '@/data/pdfs.json';

/**
 * Generates a URL-friendly slug from a filename
 */
export function generateSlug(filename) {
  return String(filename || '')
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const ALL_PDFS = pdfManifest.map((entry) => ({
  name: entry.title,
  slug: entry.slug,
  fileName: entry.fileName,
  isLocal: entry.isLocal !== false,
  url: `/api/pdf/${entry.slug}`,
}));

const PDF_BY_SLUG = new Map(ALL_PDFS.map((pdf) => [pdf.slug, pdf]));
const PDF_BY_FILENAME = new Map(ALL_PDFS.map((pdf) => [pdf.fileName, pdf]));

const DYNAMIC_RESOURCES = (() => {
  const data = {};

  for (const entry of pdfManifest) {
    const category = entry.category || 'General Resources';
    if (!data[category]) {
      data[category] = { yearwise: [], topicwise: [] };
    }

    const item = {
      id: entry.slug,
      title: entry.title,
      year: entry.year,
      url: `/resources/viewer/${entry.slug}`,
      slug: entry.slug,
      isLocal: entry.isLocal !== false,
      isNew: Boolean(entry.isNew),
    };

    const targetList = entry.isTopicWise ? data[category].topicwise : data[category].yearwise;
    targetList.push(item);
  }

  for (const category of Object.keys(data)) {
    data[category].yearwise.sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
  }

  return data;
})();

/**
 * Returns categorized resource data built from the compile-time PDF manifest
 */
export async function getDynamicResources() {
  return DYNAMIC_RESOURCES;
}

/**
 * Returns all PDF files from the compile-time manifest
 */
export async function getAllPdfs() {
  return ALL_PDFS;
}

/**
 * O(1) lookup by slug (with legacy encoded filename fallback)
 */
export async function getPdfBySlug(slug) {
  const exact = PDF_BY_SLUG.get(slug);
  if (exact) return exact;

  try {
    const decoded = decodeURIComponent(slug);
    const normalizedSlug = generateSlug(decoded);
    return (
      PDF_BY_SLUG.get(normalizedSlug) ||
      PDF_BY_FILENAME.get(decoded) ||
      PDF_BY_FILENAME.get(slug)
    );
  } catch {
    return undefined;
  }
}

export function getPdfPath(fileName) {
  return `/pyqPdf/${fileName}`;
}
