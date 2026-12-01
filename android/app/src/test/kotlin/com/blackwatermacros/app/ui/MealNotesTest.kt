package com.blackwatermacros.app.ui

import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.text.TextLayoutResult
import com.google.common.truth.Truth.assertThat
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** A meal's notes on its card: two lines, so a long list doesn't make the card huge (web the same). */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class MealNotesTest {

    @get:Rule
    val compose = createComposeRule()

    private val notes = listOf(
        "- 76 gramos de arroz blanco",
        "- 63 gramos de papa",
        "- 186 gramos de chuño con huevo y maní (todo ya preparado)",
        "- 193 gramos de pollo sin hueso, solo las partes comestibles.",
        "- tomate y cebolla (60 gramos)",
    ).joinToString("\n")

    private fun shownLines(): Int {
        val layouts = mutableListOf<TextLayoutResult>()
        compose.onNodeWithText(notes).fetchSemanticsNode().config[SemanticsActions.GetTextLayoutResult].action!!(layouts)
        return layouts.single().lineCount
    }

    @Test
    fun `long notes show two lines and a tap opens or closes them`() {
        compose.setContent { MealNotes(notes) }
        assertThat(shownLines()).isEqualTo(2)

        compose.onNodeWithText(notes).performClick()
        assertThat(shownLines()).isAtLeast(5)

        compose.onNodeWithText(notes).performClick()
        assertThat(shownLines()).isEqualTo(2)
    }
}
