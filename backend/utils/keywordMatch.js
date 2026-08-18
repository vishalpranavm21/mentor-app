/**
 * Keyword extraction and mentor-matching utilities for intelligent suggestions.
 */

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been', 'be', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must',
  'can', 'need', 'dare', 'ought', 'used', 'i', 'me', 'my', 'we', 'our', 'you', 'your',
  'it', 'its', 'this', 'that', 'these', 'those', 'am', 'into', 'through', 'during'
]);

/**
 * Extract meaningful keywords from text (project idea, guidance needed, etc.)
 * @param {string} text - Raw text
 * @returns {string[]} - Normalized keywords (lowercase, no duplicates, no stop words)
 */
function extractKeywordsFromText(text) {
  if (!text || typeof text !== 'string') return [];
  const normalized = text.toLowerCase().replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ');
  const words = normalized.split(' ').filter(w => w.length > 1 && !STOP_WORDS.has(w));
  return [...new Set(words)];
}

/**
 * Combine and dedupe keywords from array and from text fields.
 * @param {string[]} keywordArray - e.g. project.keywords
 * @param {string} [idea] - Project idea text
 * @param {string} [guidanceNeeded] - Guidance needed text
 * @param {string} [title] - Project title
 * @returns {string[]}
 */
function gatherKeywords(keywordArray = [], idea = '', guidanceNeeded = '', title = '') {
  const set = new Set();
  keywordArray.forEach(k => {
    if (k && typeof k === 'string') set.add(k.toLowerCase().trim());
  });
  extractKeywordsFromText(idea).forEach(k => set.add(k));
  extractKeywordsFromText(guidanceNeeded).forEach(k => set.add(k));
  extractKeywordsFromText(title).forEach(k => set.add(k));
  return [...set];
}

/**
 * Normalize keyword string from request (e.g. "ML, Python, APIs" or "machine learning python")
 * @param {string[]|string} keywords - Array of keywords or comma/space-separated string
 * @returns {string[]}
 */
function normalizeKeywordInput(keywords) {
  if (Array.isArray(keywords)) {
    return keywords
      .filter(k => k != null && String(k).trim())
      .map(k => String(k).toLowerCase().trim());
  }
  if (typeof keywords === 'string') {
    return keywords.split(/[\s,;]+/).map(k => k.trim().toLowerCase()).filter(Boolean);
  }
  return [];
}

/**
 * Score a mentor against search keywords.
 * Weights: expertise exact match (3), expertise partial (2), summary/description/projectsDone (1).
 * @param {Object} mentor - Mentor document (with expertise, summary, shortDescription, projectsDone)
 * @param {string[]} searchKeywords
 * @returns {{ score: number, matchedKeywords: string[] }}
 */
function scoreMentor(mentor, searchKeywords) {
  let score = 0;
  const matchedKeywords = [];

  // Normalize mentor fields
  const expertiseKeys = (mentor.expertise || []).map(e => String(e).toLowerCase().trim());
  const domain = String(mentor.domain || '').toLowerCase().trim();
  const textFields = [
    String(mentor.jobDescription || ''),
    String(mentor.summary || ''),
    String(mentor.shortDescription || '')
  ].join(' ').toLowerCase();

  // Combine domain into expertise list for direct matching
  if (domain && !expertiseKeys.includes(domain)) {
    expertiseKeys.push(domain);
  }

  for (const kw of searchKeywords) {
    if (!kw) continue;
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wordRegex = new RegExp(`\\b${escaped}\\b`, 'i');

    // Exact or partial match in direct expertise/domain array
    const exactMatch = expertiseKeys.some(e => e === kw);
    const wordMatch = expertiseKeys.some(e => wordRegex.test(e));
    const partialMatch = kw.length > 2 && expertiseKeys.some(e => e.includes(kw) || kw.includes(e));

    if (exactMatch || wordMatch) {
      score += 10; // High score for direct domain/expertise match
      if (!matchedKeywords.includes(kw)) matchedKeywords.push(kw);
    } else if (partialMatch) {
      score += 5; // Good score for partial expertise/domain match
      if (!matchedKeywords.includes(kw)) matchedKeywords.push(kw);
    } else if (wordRegex.test(textFields)) {
      // Fallback: check job description / summary
      score += 2;
      if (!matchedKeywords.includes(kw)) matchedKeywords.push(kw);
    }
  }

  return { score, matchedKeywords };
}

module.exports = {
  extractKeywordsFromText,
  gatherKeywords,
  normalizeKeywordInput,
  scoreMentor
};
