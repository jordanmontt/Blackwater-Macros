package com.blackwatermacros.app.ui

import android.content.Context
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.text.TextLayoutResult
import androidx.test.core.app.ApplicationProvider
import com.blackwatermacros.app.R
import com.google.common.truth.Truth.assertThat
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * A meal's notes on its card: two lines ending in «ver más» when cut, so a long list doesn't
 * make the card huge; open, they end in «ver menos» (web the same).
 */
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

    private val context = ApplicationProvider.getApplicationContext<Context>()
    private val more get() = context.getString(R.string.meal_notes_more)
    private val less get() = context.getString(R.string.meal_notes_less)

    private fun shownLines(): Int {
        val layouts = mutableListOf<TextLayoutResult>()
        compose.onNodeWithText(notes, substring = true, useUnmergedTree = true)
            .fetchSemanticsNode().config[SemanticsActions.GetTextLayoutResult].action!!(layouts)
        return layouts.single().lineCount
    }

    @Test
    fun `long notes show two lines ending in see more, open ones end in see less`() {
        compose.setContent { MealNotes(notes) }
        assertThat(shownLines()).isEqualTo(2)
        compose.onNodeWithText(more, substring = true, useUnmergedTree = true).assertExists()

        compose.onNodeWithText(more, substring = true, useUnmergedTree = true).performClick()
        assertThat(shownLines()).isAtLeast(5)
        compose.onNodeWithText(more, substring = true, useUnmergedTree = true).assertDoesNotExist()
        compose.onNodeWithText(less, substring = true, useUnmergedTree = true).assertExists()

        compose.onNodeWithText(less, substring = true, useUnmergedTree = true).performClick()
        assertThat(shownLines()).isEqualTo(2)
        compose.onNodeWithText(more, substring = true, useUnmergedTree = true).assertExists()
    }

    @Test
    fun `notes that fit in two lines say nothing more`() {
        compose.setContent { MealNotes("Sin sal") }
        compose.onNodeWithText(more, substring = true, useUnmergedTree = true).assertDoesNotExist()
        compose.onNodeWithText(less, substring = true, useUnmergedTree = true).assertDoesNotExist()
    }
}
