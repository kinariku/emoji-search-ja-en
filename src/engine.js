const VS = /[\uFE0E\uFE0F]/gu;
const PUNCT = /[^\p{L}\p{N}ー]+/gu;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
const kana = s => s.replace(/[ァ-ヶ]/gu, c => String.fromCharCode(c.charCodeAt(0) - 96));
const skeleton = s => s.replace(VS, '');
const normalize = s => kana(s.normalize('NFKC').toLowerCase()).replace(PUNCT, '');
const words = s => kana(s.normalize('NFKC').toLowerCase()).split(PUNCT).filter(Boolean);
const lex = (name, tags) => [...new Set([name, ...tags].flatMap(s => [normalize(s), ...words(s)]).filter(Boolean))];
// Records are [id, nameJa, nameEn, termsJa, termsEn]. IDs are stable strings.
export function createSearch(data, aliases = []) {
const indexOfExtra = new Map(aliases.map(row => [skeleton(row[0]), row]));
const index = data.map(([emoji, ja, en, jaTags, enTags], order) => {
  const extra = indexOfExtra.get(skeleton(emoji));
  return {
    emoji, key: skeleton(emoji), ja, en, order,
    lexical: [lex(ja, jaTags), lex(en, enTags)],
    extra: [extra?.[1].map(normalize) ?? [], extra?.[2].map(normalize) ?? []],
    difference: extra?.[3],
  };
});
const byGlyph = new Map(index.map(e => [e.key, e]));
const makeResult = (entry, score, language, matched) => ({
  id: entry.emoji, emoji: entry.emoji, label: language === 'ja' ? entry.ja || entry.en : entry.en,
  score, matched, difference: language === 'ja' ? entry.difference?.[0] : entry.difference?.[1]
});
const NEAR = 200;
function oneEdit(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) return oneEdit(b, a);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) : a.slice(i) === b.slice(i + 1);
}
function rankIn(tokens, q, base) {
  let best = 0;
  for (const token of tokens) {
    if (token === q) return base + 300;
    else if (token.startsWith(q)) best = Math.max(best, base + 150);
    else if (q.length > 1 && token.includes(q)) best = Math.max(best, base);
  }
  return best;
}
const typoWords = [...new Set(index.flatMap(e => [...e.extra[0], ...e.extra[1], ...e.lexical[0], ...e.lexical[1]]))]
  .filter(t => t.length >= 5 && /^[a-z]+$/u.test(t));

/**
 * Search entirely offline. language auto prefers Japanese when the query has Japanese characters;
 * romanized Japanese works in either language and can be explicitly preferred with language: 'ja'.
 */
function search(query, {language = 'auto', limit = 16, fuzzy = true} = {}) {
  if (typeof query !== 'string') throw new TypeError('query must be a string');
  if (!['ja', 'en', 'auto'].includes(language)) throw new RangeError('Unsupported language');
  limit = Number.isFinite(limit) ? Math.max(0, Math.trunc(limit)) : 0;
  const raw = query.trim();
  if (!raw || !limit || raw.length > 256) return [];
  const lang = language === 'auto' ? (KANA.test(raw) ? 'ja' : 'en') : language;
  const primary = lang === 'ja' ? 0 : 1;
  const alternate = 1 - primary;
  const glyph = byGlyph.get(skeleton(raw));
  if (glyph) return [makeResult(glyph, 2000, lang, 'glyph')];
  const q = normalize(raw);
  if (!q) return [];
  const ranked = [];
  const pieces = words(raw);
  const mixed = KANA.test(raw) && /[a-z]/iu.test(raw) && pieces.length > 1;
  for (const e of index) {
    const semantic = Math.max(rankIn(e.extra[primary], q, 690), rankIn(e.extra[alternate], q, 640));
    const lexical = Math.max(rankIn(e.lexical[primary], q, 500), rankIn(e.lexical[alternate], q, 430));
    const mixedScore = mixed && pieces.every(p => [0, 1].some(i =>
      e.extra[i].includes(p) || e.lexical[i].includes(p))) ? 620 : 0;
    const score = Math.max(semantic, lexical, mixedScore);
    if (score) ranked.push([e, score, semantic === score ? 'alias' : 'keyword']);
  }
  if (!ranked.length && fuzzy && /^[a-z]{5,32}$/u.test(q)) {
    const near = new Set(typoWords.filter(t => oneEdit(q, t)));
    if (near.size) for (const e of index) {
      const p = e.extra[primary].some(t => near.has(t));
      if (p || e.lexical[primary].some(t => near.has(t)) || e.extra[alternate].some(t => near.has(t)) || e.lexical[alternate].some(t => near.has(t))) {
        ranked.push([e, NEAR + (p ? 30 : 0), 'typo']);
      }
    }
  }
  return ranked.sort((a, b) => b[1] - a[1] || a[0].order - b[0].order)
    .slice(0, limit).map(([e, score, matched]) => makeResult(e, score, lang, matched));
}
return { search, size: index.length };
}
