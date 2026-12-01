package com.blackwatermacros.app.ui

import android.content.Context
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import com.blackwatermacros.app.R
import com.blackwatermacros.app.core.addDaysToKey
import com.blackwatermacros.app.core.todayKey
import com.blackwatermacros.app.data.MealDTO
import com.blackwatermacros.app.data.WireEntryMode
import com.google.common.truth.Truth.assertThat
import kotlinx.coroutines.flow.flowOf
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * «Copiar de otro día» (web `today-page.test.tsx`): a meal eaten on a day you don't
 * remember is found by its name across every day, shows its day, and is copied.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class CopyFromDayTest {

    @get:Rule
    val compose = createComposeRule()

    private val context = ApplicationProvider.getApplicationContext<Context>()
    private val lastWeek = addDaysToKey(todayKey(), -8)
    private val sajta = MealDTO(
        id = "old-1", logDate = lastWeek, title = "Sajta de pollo", notes = null,
        entryMode = WireEntryMode.TOTAL_ONLY, ingredients = emptyList(),
        totalCalories = 900.0, totalProtein = 60.0, totalCarbs = 77.0, totalFat = 39.0,
        resolvedCalories = 900.0, resolvedProtein = 60.0, resolvedCarbs = 77.0, resolvedFat = 39.0,
        updatedAt = "2026-11-22T20:00:00Z",
    )

    private fun show(onCopy: (List<MealDTO>) -> Unit = {}) {
        compose.setContent {
            var selected by remember { mutableStateOf(mapOf<String, MealDTO>()) }
            // The sheet lays it out in a column.
            Column {
                CopyFromDay(
                    targetDay = todayKey(),
                    mealsOn = { flowOf(emptyList()) },
                    searchMeals = { query -> flowOf(if (query == "sajta") listOf(sajta) else emptyList()) },
                    selected = selected,
                    onSelectedChange = { selected = it },
                    onCopy = onCopy,
                )
            }
        }
    }

    @Test
    fun `a meal is found by its name on any day, shows its day and is copied`() {
        var copied: List<MealDTO>? = null
        show { copied = it }

        compose.onNodeWithText(context.getString(R.string.add_food_copy_search_placeholder)).performTextInput("sajta")
        compose.waitUntil(timeoutMillis = 2_000) {
            compose.onAllNodesWithTextCount("Sajta de pollo") > 0
        }
        compose.onNodeWithText(formatDateWeekdayShort(lastWeek)).assertExists()
        compose.onNodeWithText("Sajta de pollo").performClick()
        compose.onNodeWithText(context.getString(R.string.add_food_copy_button, 1)).performClick()

        assertThat(copied).containsExactly(sajta)
    }

    @Test
    fun `a search that finds nothing says so`() {
        show()
        compose.onNodeWithText(context.getString(R.string.add_food_copy_search_placeholder)).performTextInput("zzz")
        compose.waitUntil(timeoutMillis = 2_000) {
            compose.onAllNodesWithTextCount(context.getString(R.string.add_food_copy_search_empty, "zzz")) > 0
        }
    }

    private fun androidx.compose.ui.test.junit4.ComposeContentTestRule.onAllNodesWithTextCount(text: String) =
        onAllNodes(androidx.compose.ui.test.hasText(text)).fetchSemanticsNodes().size
}
