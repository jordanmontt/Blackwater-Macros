package com.blackwatermacros.app.ui

import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.SheetValue
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.res.stringResource
import com.blackwatermacros.app.R
import kotlinx.coroutines.launch

/**
 * A bottom sheet that holds something the user typed (the meal form, «Añadir
 * comida»). It drags like any Material 3 sheet: by its handle, or by the content
 * when the content is at its top and is pulled further down; the sheet follows the
 * finger and slides closed (or back) when let go. Tap outside and Back close it too.
 *
 * While [hasUnsavedInput], closing asks «Discard changes?» first: a drag that would close
 * it slides it back and asks (`confirmValueChange`, consulted when the finger lifts, not
 * while it moves), and so do a tap outside, Back and the content's Cancel (`requestDismiss`).
 *
 * Until Nov 2026 the sheet's gestures were turned off with unsaved input or a form taller
 * than the screen (`sheetGesturesEnabled = false`): the handle then ignored the finger and
 * the sheet vanished at once on release, «like a button». `GuardedSheetTest` checks the
 * sheet never shakes: during a drag it only moves the way the finger does, a form scrolled
 * mid-way never moves it, and it doesn't spring back while the finger is still pulling.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GuardedBottomSheet(
    hasUnsavedInput: Boolean,
    /** What the dialog says will be lost. */
    discardBody: String,
    onDismiss: () -> Unit,
    content: @Composable ColumnScope.(requestDismiss: () -> Unit) -> Unit,
) {
    var confirmDiscard by remember { mutableStateOf(false) }
    val currentUnsaved by rememberUpdatedState(hasUnsavedInput)
    val sheetState = rememberModalBottomSheetState(
        skipPartiallyExpanded = true,
        // Reached by a drag on the handle, a tap outside and Back.
        confirmValueChange = { value ->
            if (value == SheetValue.Hidden && currentUnsaved) {
                confirmDiscard = true
                false
            } else {
                true
            }
        },
    )
    val scope = rememberCoroutineScope()
    // Slides down, then leaves: removing the sheet at once made it vanish in one frame.
    val close: () -> Unit = {
        scope.launch { sheetState.hide() }.invokeOnCompletion { onDismiss() }
    }
    val requestDismiss: () -> Unit = {
        if (currentUnsaved) confirmDiscard = true else close()
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        content(requestDismiss)
    }

    if (confirmDiscard) {
        ConfirmDialog(
            title = stringResource(R.string.discard_title),
            text = discardBody,
            confirmLabel = stringResource(R.string.discard),
            cancelLabel = stringResource(R.string.keep_editing),
            onConfirm = {
                confirmDiscard = false
                // The veto above is for the user's gesture; leaving now is what they chose.
                scope.launch { sheetState.hide() }.invokeOnCompletion { onDismiss() }
            },
            onCancel = { confirmDiscard = false },
        )
    }
}

