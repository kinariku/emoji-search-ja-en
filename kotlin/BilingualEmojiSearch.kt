/*
 * Emoji Search JA/EN (MIT); dataset is separately licensed under Unicode-3.0.
 * Copyright (c) 2026 Mawaru Works
 */
package works.mawaru.kimoji

import java.io.Reader
import java.text.Normalizer
import java.util.Locale

class BilingualEmojiSearch private constructor(private val index: List<Entry>) {
    private data class Entry(
        val id: String, val key: String, val terms: List<List<String>>, val aliases: List<List<String>>,
    )

    data class Result(val id: String, val score: Int, val matched: String)

    private val byGlyph = index.associateBy { it.key }
    private val typoWords by lazy {
        index.asSequence().flatMap { (it.terms + it.aliases).asSequence().flatten() }
            .filter { it.length >= 5 && latin.matches(it) }.toSet()
    }

    fun search(query: String, limit: Int = 16, language: String = "auto", fuzzy: Boolean = true): List<Result> {
        require(language in setOf("auto", "ja", "en"))
        val raw = query.trim()
        if (raw.isEmpty() || limit <= 0 || raw.length > 256) return emptyList()
        val primary = if (language == "ja" || (language == "auto" && japanese.containsMatchIn(raw))) 0 else 1
        val secondary = 1 - primary
        byGlyph[bare(raw)]?.let { return listOf(Result(it.id, 2000, "glyph")) }
        val q = normalize(raw)
        if (q.isEmpty()) return emptyList()
        val pieces = words(raw)
        val mixed = japanese.containsMatchIn(raw) && latinPart.containsMatchIn(raw) && pieces.size > 1
        val found = ArrayList<Result>()
        for (e in index) {
            val semantic = maxOf(rank(e.aliases[primary], q, 690), rank(e.aliases[secondary], q, 640))
            val lexical = maxOf(rank(e.terms[primary], q, 500), rank(e.terms[secondary], q, 430))
            val mixedScore = if (mixed && pieces.all { word ->
                (0..1).any { word in e.aliases[it] || word in e.terms[it] }
            }) 620 else 0
            val score = maxOf(semantic, lexical, mixedScore)
            if (score > 0) found += Result(e.id, score, if (semantic == score) "alias" else "keyword")
        }
        if (found.isEmpty() && fuzzy && q.length in 5..32 && latin.matches(q)) {
            val near = typoWords.filterTo(HashSet()) { oneEdit(q, it) }
            if (near.isNotEmpty()) for (e in index) {
                val preferred = e.aliases[primary].any { it in near }
                if (preferred || e.terms[primary].any { it in near } ||
                    e.aliases[secondary].any { it in near } || e.terms[secondary].any { it in near }
                ) found += Result(e.id, if (preferred) 230 else 200, "typo")
            }
        }
        return found.sortedByDescending { it.score }.take(limit)
    }

    companion object {
        private val punctuation = Regex("[^\\p{L}\\p{N}ー]+")
        private val japanese = Regex("[ぁ-ゟァ-ヿ㐀-鿿]")
        private val latin = Regex("[a-z]+")
        private val latinPart = Regex("[a-z]", RegexOption.IGNORE_CASE)
        private val variation = Regex("[\\uFE0E\\uFE0F]")
        private fun bare(s: String) = variation.replace(s, "")
        private fun fold(s: String): String {
            val folded = Normalizer.normalize(s, Normalizer.Form.NFKC).lowercase(Locale.ROOT)
            return buildString(folded.length) {
                for (c in folded) append(if (c in 'ァ'..'ヶ') c - 96 else c)
            }
        }
        private fun normalize(s: String) = punctuation.replace(fold(s), "")
        private fun words(s: String) = fold(s).split(punctuation).filter(String::isNotEmpty)

        fun fromTsv(reader: Reader): BilingualEmojiSearch = BilingualEmojiSearch(reader.buffered().useLines { lines ->
            lines.filter(String::isNotBlank).map { row ->
                val f = row.split('\t')
                require(f.size == 7)
                fun lexical(name: String, tags: String) =
                    (listOf(name) + tags.split('\u001f')).flatMap { listOf(normalize(it)) + words(it) }
                        .filter(String::isNotEmpty).distinct()
                fun aliases(values: String) = values.split('\u001f').map(::normalize).filter(String::isNotEmpty)
                Entry(f[0], bare(f[0]), listOf(lexical(f[1], f[3]), lexical(f[2], f[4])),
                    listOf(aliases(f[5]), aliases(f[6])))
            }.toList()
        })

        private fun rank(tokens: List<String>, q: String, base: Int): Int {
            var best = 0
            for (token in tokens) when {
                token == q -> return base + 300
                token.startsWith(q) -> best = maxOf(best, base + 150)
                q.length > 1 && token.contains(q) -> best = maxOf(best, base)
            }
            return best
        }

        private fun oneEdit(a: String, b: String): Boolean {
            if (kotlin.math.abs(a.length - b.length) > 1) return false
            if (a.length > b.length) return oneEdit(b, a)
            var i = 0
            while (i < a.length && a[i] == b[i]) i++
            return if (i == a.length) true else if (a.length == b.length)
                a.substring(i + 1) == b.substring(i + 1) else a.substring(i) == b.substring(i + 1)
        }
    }
}
