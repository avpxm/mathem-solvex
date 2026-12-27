import fs from 'fs';
import path from 'path';

const PDF_DIRECTORY = path.join(process.cwd(), 'public', 'pyqPdf');

let cachedDynamicResources = null;
let cachedAllPdfs = null;
let cachedPdfBySlug = null;

/**
 * Generates a URL-friendly slug from a filename
 */
export function generateSlug(filename) {
  return filename
    .replace(/\.[^/.]+$/, "") // Remove extension
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // Replace non-alphanumeric with hyphens
    .replace(/^-+|-+$/g, ''); // Trim hyphens
}

function readPdfFiles() {
  if (!fs.existsSync(PDF_DIRECTORY)) return [];
  return fs.readdirSync(PDF_DIRECTORY).filter((f) => f.toLowerCase().endsWith('.pdf'));
}

/**
 * Categorizes and builds the resource data object entirely from local files (cached in memory)
 */
export async function getDynamicResources() {
  if (cachedDynamicResources) return cachedDynamicResources;

  const data = {};
  const seenSlugs = new Set();
  const files = readPdfFiles();

  files.forEach((file) => {
    const name = file.replace(/\.[^/.]+$/, "");
    const slug = generateSlug(file);
    const yearMatch = name.match(/\d{4}/);
    const year = yearMatch ? yearMatch[0] : null;
    const isTopicWise = name.toLowerCase().includes('topic wise') || name.toLowerCase().includes('topicwise');

    // Determine Category (Case-insensitive matching)
    const upperName = name.toUpperCase();
    let category = 'General Resources';

    if (upperName.includes('NIMCET')) category = 'NIMCET';
    else if (upperName.includes('CUET')) category = 'CUET PG';
    else if (upperName.includes('JAMIA')) category = 'JAMIA';
    else if (upperName.includes('MAH-CET') || upperName.includes('MAHCET')) category = 'MAH-CET';
    else if (upperName.includes('AMU')) category = 'AMU';
    else if (upperName.includes('WB-JECA') || upperName.includes('JECA')) category = 'WB-JECA';
    else if (upperName.includes('VITMEE')) category = 'VITMEE';
    else if (upperName.includes('IGDTUW')) category = 'IGDTUW';
    else if (upperName.includes('TU MCA') || upperName.includes('TU-MCA')) category = 'TU MCA';

    if (!data[category]) {
      data[category] = { yearwise: [], topicwise: [] };
    }

    const item = {
      id: slug,
      title: name,
      year,
      url: `/resources/viewer/${slug}`,
      slug,
      isLocal: true,
      isNew: year === '2025' || year === '2024',
    };

    const bucketKey = `${category}::${isTopicWise ? 'topic' : 'year'}::${slug}`;
    if (!seenSlugs.has(bucketKey)) {
      seenSlugs.add(bucketKey);
      const targetList = isTopicWise ? data[category].topicwise : data[category].yearwise;
      targetList.push(item);
    }
  });

  // Sort by year descending for yearwise
  Object.keys(data).forEach((cat) => {
    data[cat].yearwise.sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
  });

  cachedDynamicResources = data;
  return data;
}

/**
 * Gets all PDF files (flat list from local filesystem, cached in memory)
 */
export async function getAllPdfs() {
  if (cachedAllPdfs) return cachedAllPdfs;

  const files = readPdfFiles();
  const allResources = files.map((file) => {
    const name = file.replace(/\.[^/.]+$/, "");
    const slug = generateSlug(file);

    return {
      name,
      slug,
      fileName: file,
      isLocal: true,
      url: `/api/pdf/${slug}`,
    };
  });

  cachedAllPdfs = allResources;
  cachedPdfBySlug = new Map(allResources.map((pdf) => [pdf.slug, pdf]));
  return allResources;
}

export async function getPdfBySlug(slug) {
  if (!cachedPdfBySlug) {
    await getAllPdfs();
  }
  const exact = cachedPdfBySlug.get(slug);
  if (exact) return exact;

  // Fallback for legacy encoded filename slugs (e.g. from older localStorage entries)
  try {
    const decoded = decodeURIComponent(slug);
    const normalizedSlug = generateSlug(decoded);
    const normalizedMatch = cachedPdfBySlug.get(normalizedSlug);
    if (normalizedMatch) return normalizedMatch;
    return cachedAllPdfs.find((pdf) => pdf.fileName === decoded || pdf.fileName === slug);
  } catch {
    return undefined;
  }
}

export function getPdfPath(fileName) {
  return path.join(PDF_DIRECTORY, fileName);
}
