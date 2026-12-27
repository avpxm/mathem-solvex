const fs = require('fs');
const path = require('path');

const PDF_DIRECTORY = path.join(process.cwd(), 'public', 'pyqPdf');
const OUTPUT_DIR = path.join(process.cwd(), 'data');
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'pdfs.json');

function generateSlug(filename) {
  return filename
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function detectCategory(upperName) {
  if (upperName.includes('NIMCET')) return 'NIMCET';
  if (upperName.includes('CUET')) return 'CUET PG';
  if (upperName.includes('JAMIA')) return 'JAMIA';
  if (upperName.includes('MAH-CET') || upperName.includes('MAHCET')) return 'MAH-CET';
  if (upperName.includes('AMU')) return 'AMU';
  if (upperName.includes('WB-JECA') || upperName.includes('JECA')) return 'WB-JECA';
  if (upperName.includes('VITMEE')) return 'VITMEE';
  if (upperName.includes('IGDTUW')) return 'IGDTUW';
  if (upperName.includes('TU MCA') || upperName.includes('TU-MCA')) return 'TU MCA';
  return 'General Resources';
}

function buildManifest() {
  if (!fs.existsSync(PDF_DIRECTORY)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    fs.writeFileSync(OUTPUT_FILE, JSON.stringify([], null, 2) + '\n', 'utf8');
    console.log('No public/pyqPdf directory found; wrote empty data/pdfs.json');
    return;
  }

  const files = fs
    .readdirSync(PDF_DIRECTORY)
    .filter((f) => f.toLowerCase().endsWith('.pdf'))
    .sort((a, b) => a.localeCompare(b));

  const seenKeys = new Set();
  const entries = [];

  for (const fileName of files) {
    const title = fileName.replace(/\.[^/.]+$/, '');
    const slug = generateSlug(fileName);
    const yearMatch = title.match(/\d{4}/);
    const year = yearMatch ? yearMatch[0] : null;
    const isTopicWise =
      title.toLowerCase().includes('topic wise') || title.toLowerCase().includes('topicwise');
    const category = detectCategory(title.toUpperCase());

    const uniqueKey = `${category}::${isTopicWise ? 'topic' : 'year'}::${slug}`;
    if (seenKeys.has(uniqueKey)) continue;
    seenKeys.add(uniqueKey);

    entries.push({
      slug,
      title,
      fileName,
      filePath: `/pyqPdf/${fileName}`,
      category,
      year,
      isTopicWise,
      isLocal: true,
      isNew: year === '2025' || year === '2024',
    });
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(entries, null, 2) + '\n', 'utf8');
  console.log(`Generated data/pdfs.json with ${entries.length} PDF entries.`);
}

buildManifest();
