package com.blackwatermacros.app.ui

import android.content.Context
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import androidx.test.core.app.ApplicationProvider
import com.blackwatermacros.app.R
import com.google.common.truth.Truth.assertThat
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * The meal form's sheet (Nov 2026, asked four times): it drags like any Material 3 sheet and
 * never shakes. During a drag the sheet only moves the way the finger moves (never back while
 * the finger keeps going), and with unsaved edits it waits for the finger to lift before
 * going back and asking. A form scrolled mid-way is checked on a phone
 * (`androidTest/…/GuardedSheetScrollTest.kt`): inside the sheet, Robolectric gives a drag on
 * the form to the sheet, which a phone doesn't.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class, qualifiers = "w411dp-h891dp")
class GuardedSheetTest {

    @get:Rule
    val compose = createComposeRule()

    private val context = ApplicationProvider.getApplicationContext<Context>()
    private var dismissed = false

    /** A form with a title, a tall middle (two or more foods: taller than the screen) and an end. */
    private fun show(unsaved: Boolean, tall: Boolean) {
        compose.setContent {
            var open by remember { mutableStateOf(true) }
            if (open) {
                GuardedBottomSheet(
                    hasUnsavedInput = unsaved,
                    discardBody = "Se perderá lo escrito.",
                    onDismiss = { dismissed = true; open = false },
                ) {
                    Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState())) {
                        Text("Título")
                        Text("Ingredientes", Modifier.height(if (tall) 2000.dp else 300.dp))
                        Text("Guardar")
                    }
                }
            }
        }
        compose.waitForIdle()
    }

    private fun handle(): SemanticsNodeInteraction =
        compose.onNode(hasContentDescription(context.getString(androidx.compose.material3.R.string.m3c_bottom_sheet_drag_handle_description)))

    private fun handleTop(): Float = handle().fetchSemanticsNode().boundsInRoot.top

    /**
     * Moves a finger pressed on [node] ([at] px from its top, on screen) by [step] px [steps]
     * times without lifting it, and answers where the sheet's top was after each move.
     */
    private fun drag(node: SemanticsNodeInteraction, step: Float, steps: Int = 12, at: Float? = null): List<Float> {
        node.performTouchInput { down(if (at == null) center else Offset(centerX, at)) }
        return (1..steps).map {
            node.performTouchInput { moveBy(Offset(0f, step)) }
            compose.waitForIdle()
            handleTop()
        }
    }

    private fun lift(node: SemanticsNodeInteraction) {
        node.performTouchInput { up() }
        compose.waitForIdle()
    }

    /** Never moves against the finger: each position is at or past the one before. */
    private fun assertFollowsDown(tops: List<Float>) {
        tops.zipWithNext().forEach { (before, after) -> assertThat(after).isAtLeast(before) }
    }

    @Test
    fun `the handle of a tall form drags the sheet with the finger, then it slides closed`() {
        show(unsaved = false, tall = true)
        val start = handleTop()

        val tops = drag(handle(), 40f)
        assertFollowsDown(tops)
        // The finger went 480 px; the test clock shows the sheet a move late.
        assertThat(tops.last() - start).isAtLeast(240f)

        lift(handle())
        compose.waitUntil(timeoutMillis = 3_000) { dismissed }
    }

    @Test
    fun `pulling a form down at its top drags the sheet, without going back and forth`() {
        show(unsaved = false, tall = true)
        val start = handleTop()

        val tops = drag(compose.onNodeWithText("Título"), 40f)
        assertFollowsDown(tops)
        assertThat(tops.last()).isGreaterThan(start)
    }

    @Test
    fun `with unsaved edits the sheet follows the finger and only goes back and asks once it lifts`() {
        show(unsaved = true, tall = true)
        val start = handleTop()

        // The handle and a pull on the form at its top both move it; the veto waits for the lift.
        for (node in listOf(handle(), compose.onNodeWithText("Título"))) {
            val tops = drag(node, 50f)
            assertFollowsDown(tops)
            assertThat(tops.last() - start).isAtLeast(300f)

            lift(node)
            compose.onNodeWithText(context.getString(R.string.discard_title)).assertExists()
            assertThat(dismissed).isFalse()
            assertThat(handleTop()).isWithin(2f).of(start)
            compose.onNodeWithText(context.getString(R.string.keep_editing)).performTouchInput { down(center); up() }
            compose.waitForIdle()
        }
    }
}
