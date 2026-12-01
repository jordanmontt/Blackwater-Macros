package com.blackwatermacros.app.core

import com.google.common.truth.Truth.assertThat
import org.junit.Test

/** Mirrors `tests/unit/meal-search.test.ts`. */
class MealSearchTest {

    private data class Meal(val id: String, val logDate: String, val title: String, val ingredients: List<String> = emptyList())

    private val meals = listOf(
        Meal("a", "2026-11-20", "Sajta de pollo"),
        Meal("b", "2026-11-29", "Postre", listOf("Alfajor", "Chocomilk leche con chocolate")),
        Meal("c", "2026-11-29", "Cena", listOf("Queso criollo", "Palta")),
        Meal("d", "2026-11-25", "Desayuno", listOf("4 huevos", "Queso criollo")),
        Meal("e", "2026-11-27", "Ají de pollo"),
    )

    private fun ids(query: String, limit: Int = 30) =
        searchMeals(meals, query, limit) { MealSearchKey(it.logDate, it.title, it.ingredients) }.map { it.id }

    @Test
    fun `finds a meal by a word of its title, without accents or capitals`() {
        assertThat(ids("SAJTA")).containsExactly("a")
        assertThat(ids("aji")).containsExactly("e")
    }

    @Test
    fun `finds a meal by one of its ingredients`() {
        assertThat(ids("chocomilk")).containsExactly("b")
    }

    @Test
    fun `newest day first, meals of the same day keep their order`() {
        assertThat(ids("queso")).containsExactly("c", "d").inOrder()
        assertThat(ids("pollo")).containsExactly("e", "a").inOrder()
    }

    @Test
    fun `every word must start a word of the meal`() {
        assertThat(ids("queso cri")).containsExactly("c", "d").inOrder()
        assertThat(ids("queso palta")).containsExactly("c")
        assertThat(ids("ollo")).isEmpty()
    }

    @Test
    fun `nothing typed finds nothing, and the list stops at the limit`() {
        assertThat(ids("  ")).isEmpty()
        assertThat(ids("pollo", limit = 1)).containsExactly("e")
    }
}
