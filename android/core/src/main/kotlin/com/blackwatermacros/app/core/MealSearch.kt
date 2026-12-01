package com.blackwatermacros.app.core

/** What a past meal is found by: its day, its title and its ingredients' names. */
data class MealSearchKey(val logDate: String, val title: String, val ingredientNames: List<String>)

private val SEARCH_NON_WORD = Regex("[^a-z0-9]+")

/**
 * Mirrors `src/lib/core/meal-search.ts`: past meals matching what was typed («Copiar de otro
 * día» → search), newest day first and, within a day, in their order. Every typed word must
 * start a word of the title or of an ingredient's name, ignoring accents and capitals (as
 * [searchOwnProducts]).
 */
fun <T> searchMeals(meals: List<T>, query: String, limit: Int = 30, key: (T) -> MealSearchKey): List<T> {
    val words = normalizeText(query).split(SEARCH_NON_WORD).filter { it.isNotEmpty() }
    if (words.isEmpty()) return emptyList()
    return meals
        .filter { meal ->
            val searched = key(meal)
            val haystack = normalizeText((listOf(searched.title) + searched.ingredientNames).joinToString(" ")).split(SEARCH_NON_WORD)
            words.all { word -> haystack.any { it.startsWith(word) } }
        }
        // Stable sort: same-day meals keep the order they came in.
        .sortedByDescending { key(it).logDate }
        .take(limit)
}
