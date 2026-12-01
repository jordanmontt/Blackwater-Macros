package com.blackwatermacros.app.ui

import androidx.compose.ui.res.pluralStringResource
import com.blackwatermacros.app.R
import androidx.compose.ui.res.stringResource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BookmarkAdd
import androidx.compose.material.icons.filled.DragHandle
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.foundation.clickable
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.graphics.Brush
import androidx.compose.runtime.remember
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.background
import com.blackwatermacros.app.data.MealDTO
import com.blackwatermacros.app.data.WireEntryMode
import sh.calvin.reorderable.ReorderableCollectionItemScope

/**
 * Meal card mirroring the web `MealCard`: drag grip handle, title + summary,
 * edit/delete actions, per-ingredient nutrition, notes, and macro badges.
 */
@Composable
fun MealCard(
    meal: MealDTO,
    scope: ReorderableCollectionItemScope,
    onEdit: () -> Unit,
    onSaveAsTemplate: () -> Unit,
    onDelete: () -> Unit,
) {
    AppCard(
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(Modifier.padding(horizontal = 8.dp, vertical = 8.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                IconButton(
                    onClick = {},
                    modifier = with(scope) { Modifier.draggableHandle() },
                ) {
                    Icon(
                        Icons.Filled.DragHandle,
                        contentDescription = stringResource(R.string.meal_reorder),
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(20.dp),
                    )
                }
                Column(Modifier.weight(1f)) {
                    Text(
                        text = meal.title,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Spacer(Modifier.height(1.dp))
                    Text(
                        text = if (meal.entryMode == WireEntryMode.TOTAL_ONLY) {
                            stringResource(R.string.meal_manual_total)
                        } else {
                            pluralStringResource(R.plurals.ingredient_count, meal.ingredients.size, meal.ingredients.size)
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Row {
                    IconButton(onClick = onEdit) {
                        Icon(
                            Icons.Filled.Edit,
                            contentDescription = stringResource(R.string.action_edit),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                    IconButton(onClick = onSaveAsTemplate) {
                        Icon(
                            Icons.Filled.BookmarkAdd,
                            contentDescription = stringResource(R.string.meal_save_as_template),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                    IconButton(onClick = onDelete) {
                        Icon(
                            Icons.Filled.Delete,
                            contentDescription = stringResource(R.string.action_delete),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }
            }

            if (meal.entryMode == WireEntryMode.PER_INGREDIENT && meal.ingredients.isNotEmpty()) {
                Spacer(Modifier.height(6.dp))
                // With a single ingredient its numbers equal the meal totals shown below.
                val showIngredientNumbers = meal.ingredients.size > 1
                Column(Modifier.padding(start = 4.dp, top = 1.dp, bottom = 1.dp)) {
                    meal.ingredients.forEachIndexed { index, ingredient ->
                        if (index > 0) {
                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                        }
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .padding(vertical = 3.dp),
                            verticalAlignment = Alignment.Top,
                        ) {
                            // Two lines before «…»: on a phone the number columns leave the name ~13
                            // characters, and the name is what tells the rows apart (web the same).
                            Text(
                                text = ingredient.name,
                                modifier = Modifier.weight(1f),
                                style = MaterialTheme.typography.bodySmall,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                            // Fixed-width, end-aligned columns so every row lines up whatever the text.
                            IngredientCell(ingredient.quantity.orEmpty(), 52.dp)
                            if (showIngredientNumbers) {
                                IngredientCell(ingredient.calories?.let { "${formatNumber(it)} kcal" }.orEmpty(), 64.dp)
                                IngredientCell(
                                    ingredient.protein?.let { stringResource(R.string.ingredient_protein_short, formatNumber(it, 1)) }.orEmpty(),
                                    76.dp,
                                )
                            }
                        }
                    }
                }
            }

            if (!meal.notes.isNullOrBlank()) {
                Spacer(Modifier.height(6.dp))
                MealNotes(meal.notes)
            }

            Spacer(Modifier.height(8.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                MacroBadge(
                    text = "${formatNumber(meal.resolvedCalories)} kcal",
                    filled = true,
                    modifier = Modifier.weight(1f),
                )
                MacroBadge(
                    // Label first, as on the day card and in Progreso (web the same).
                    text = "${stringResource(R.string.macro_protein)} ${formatNumber(meal.resolvedProtein, 1)} g",
                    modifier = Modifier.weight(1f),
                )
            }
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                MacroBadge(
                    text = "${stringResource(R.string.macro_carbs)} ${formatNumber(meal.resolvedCarbs, 1)} g",
                    modifier = Modifier.weight(1f),
                )
                MacroBadge(
                    text = "${stringResource(R.string.macro_fat)} ${formatNumber(meal.resolvedFat, 1)} g",
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
private fun MacroBadge(text: String, modifier: Modifier = Modifier, filled: Boolean = false) {
    Surface(
        shape = RoundedCornerShape(50),
        color = if (filled) {
            MaterialTheme.colorScheme.secondaryContainer
        } else {
            MaterialTheme.colorScheme.surfaceVariant
        },
        contentColor = if (filled) {
            MaterialTheme.colorScheme.onSecondaryContainer
        } else {
            MaterialTheme.colorScheme.onSurfaceVariant
        },
        modifier = modifier,
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 3.dp),
        )
    }
}

@Composable
private fun IngredientCell(text: String, width: androidx.compose.ui.unit.Dp) {
    // Widths grow with the system font size so large-text phones don't truncate.
    val fontScale = androidx.compose.ui.platform.LocalDensity.current.fontScale
    Text(
        text = text,
        modifier = Modifier.width(width * fontScale).padding(start = 6.dp),
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        textAlign = TextAlign.End,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
    )
}

/**
 * A meal's notes, Instagram-style: two lines ending in «ver más» when they don't fit, so a
 * long list doesn't make the card huge; a tap opens them, ending in «ver menos», and another
 * folds them (web `MealNotes`). Notes that fit say nothing and don't react to taps.
 */
@Composable
internal fun MealNotes(notes: String) {
    var open by rememberSaveable { mutableStateOf(false) }
    // Whether two lines hide part of the notes, from the folded text's layout.
    var cut by remember(notes) { mutableStateOf(false) }
    val style = MaterialTheme.typography.bodySmall
    val muted = MaterialTheme.colorScheme.onSurfaceVariant
    val strong = SpanStyle(color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.Medium)
    val less = stringResource(R.string.meal_notes_less)
    val more = stringResource(R.string.meal_notes_more)
    Box(Modifier.fillMaxWidth().then(if (cut || open) Modifier.clickable { open = !open } else Modifier)) {
        Text(
            text = if (open) {
                buildAnnotatedString {
                    append(notes)
                    append(" ")
                    withStyle(strong) { append(less) }
                }
            } else {
                AnnotatedString(notes)
            },
            style = style,
            color = muted,
            maxLines = if (open) Int.MAX_VALUE else 2,
            overflow = TextOverflow.Ellipsis,
            onTextLayout = { if (!open) cut = it.hasVisualOverflow },
        )
        if (!open && cut) {
            // Over the end of the second line, fading the text under it into the card.
            val card = MaterialTheme.colorScheme.surfaceContainer
            // No «…» of its own: the text's ellipsis shows when its line ends early, and the
            // fade covers it when the line is full.
            Text(
                more,
                style = style.merge(strong),
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .background(Brush.horizontalGradient(0f to card.copy(alpha = 0f), 0.3f to card, 1f to card))
                    .padding(start = 24.dp),
            )
        }
    }
}
