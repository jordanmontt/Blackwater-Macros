package com.blackwatermacros.app.ui

import androidx.compose.foundation.ScrollState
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
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * On a phone (`./gradlew :app:connectedDebugAndroidTest`): a meal form taller than the screen,
 * scrolled mid-way, scrolls under the finger in both directions while its sheet stays put —
 * the shake of Nov 2026 was a drag going partly to the form and partly to the sheet.
 * Robolectric can't check this (inside the sheet it gives the drag to the sheet).
 */
@RunWith(AndroidJUnit4::class)
class GuardedSheetScrollTest {

    @get:Rule
    val compose = createComposeRule()

    private var formScroll: ScrollState? = null
    private var dismissed = false

    private fun show(unsaved: Boolean) {
        compose.setContent {
            var open by remember { mutableStateOf(true) }
            if (open) {
                GuardedBottomSheet(
                    hasUnsavedInput = unsaved,
                    discardBody = "Se perderá lo escrito.",
                    onDismiss = { dismissed = true; open = false },
                ) {
                    val scroll = rememberScrollState()
                    formScroll = scroll
                    Column(Modifier.fillMaxWidth().verticalScroll(scroll)) {
                        Text("Título")
                        Text("Ingredientes", Modifier.height(3000.dp))
                        Text("Guardar")
                    }
                }
            }
        }
        compose.waitForIdle()
    }

    private fun handleTop(): Float {
        val description = InstrumentationRegistry.getInstrumentation().targetContext
            .getString(androidx.compose.material3.R.string.m3c_bottom_sheet_drag_handle_description)
        return compose.onNode(hasContentDescription(description)).fetchSemanticsNode().boundsInRoot.top
    }

    /** A slow drag by [dy] px in [steps] moves on the visible middle of the screen, then lifts. */
    private fun slowDrag(node: SemanticsNodeInteraction, dy: Float, steps: Int = 20): List<Float> {
        val tops = mutableListOf<Float>()
        val screenMiddle = InstrumentationRegistry.getInstrumentation().targetContext.resources.displayMetrics.heightPixels / 2f
        node.performTouchInput { down(Offset(centerX, screenMiddle - node.fetchSemanticsNode().boundsInRoot.top)) }
        repeat(steps) {
            node.performTouchInput { moveBy(Offset(0f, dy / steps), delayMillis = 16) }
            compose.waitForIdle()
            tops += handleTop()
        }
        node.performTouchInput { up() }
        compose.waitForIdle()
        return tops
    }

    private fun check(unsaved: Boolean) {
        show(unsaved)
        val start = handleTop()
        val form = compose.onNodeWithText("Ingredientes")

        // Up into the form: it scrolls, the sheet doesn't move.
        val up = slowDrag(form, -900f)
        val scrolled = formScroll!!.value
        assertTrue("the form scrolled up ($scrolled)", scrolled > 600)
        up.forEach { assertEquals("sheet still while scrolling up", start, it, 1f) }

        // Back down, still mid-way: the form scrolls back, the sheet doesn't move.
        val down = slowDrag(form, 500f)
        assertTrue("the form scrolled back (${formScroll!!.value} < $scrolled)", formScroll!!.value < scrolled - 300)
        assertTrue("still mid-way", formScroll!!.value > 0)
        down.forEach { assertEquals("sheet still while scrolling down", start, it, 1f) }
        assertFalse(dismissed)
    }

    @Test
    fun aTallFormScrolledMidWayScrollsBothWaysAndTheSheetStaysPut() = check(unsaved = false)

    @Test
    fun theSameWithUnsavedEdits() = check(unsaved = true)
}
