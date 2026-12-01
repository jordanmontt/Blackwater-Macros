"use client";

import { useEffect, useRef, useState } from "react";
import { PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { EntryMode, IngredientInput, MealContent } from "@/lib/core/types";
import { normalizeDecimal, toDecimalInput } from "@/lib/utils";
import { t } from "@/i18n";

export interface IngredientDraft {
  name: string;
  quantity: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
}

export const emptyIngredient: IngredientDraft = {
  name: "",
  quantity: "",
  calories: "",
  protein: "",
  carbs: "",
  fat: "",
};

export interface NutritionDraft {
  title: string;
  notes: string;
  entryMode: EntryMode;
  ingredients: IngredientDraft[];
  totalCalories: string;
  totalProtein: string;
  totalCarbs: string;
  totalFat: string;
}

/** What the form submits: the content of the meal or template. */
export type NutritionPayload = MealContent;

export function rawNutritionDraft(): NutritionDraft {
  return {
    title: "",
    notes: "",
    entryMode: "per_ingredient",
    ingredients: [{ ...emptyIngredient }],
    totalCalories: "",
    totalProtein: "",
    totalCarbs: "",
    totalFat: "",
  };
}

export function resultToNutritionDraft(nutrition: {
  title: string;
  notes: string | null;
  entryMode: EntryMode;
  ingredients: IngredientInput[];
  totalCalories: number | null;
  totalProtein: number | null;
  totalCarbs: number | null;
  totalFat: number | null;
}): NutritionDraft {
  const ingredients = nutrition.ingredients.map((ingredient) => ({
    name: ingredient.name,
    quantity: ingredient.quantity ?? "",
    calories: ingredient.calories !== undefined ? toDecimalInput(ingredient.calories) : "",
    protein: ingredient.protein !== undefined ? toDecimalInput(ingredient.protein) : "",
    carbs: ingredient.carbs !== undefined ? toDecimalInput(ingredient.carbs) : "",
    fat: ingredient.fat !== undefined ? toDecimalInput(ingredient.fat) : "",
  }));
  const isTotalOnly = nutrition.entryMode === "total_only";
  return {
    title: nutrition.title,
    notes: nutrition.notes ?? "",
    entryMode: nutrition.entryMode,
    ingredients: ingredients.length > 0 ? ingredients : [{ ...emptyIngredient }],
    totalCalories:
      isTotalOnly && nutrition.totalCalories !== null ? toDecimalInput(nutrition.totalCalories) : "",
    totalProtein:
      isTotalOnly && nutrition.totalProtein !== null ? toDecimalInput(nutrition.totalProtein) : "",
    totalCarbs:
      isTotalOnly && nutrition.totalCarbs !== null ? toDecimalInput(nutrition.totalCarbs) : "",
    totalFat: isTotalOnly && nutrition.totalFat !== null ? toDecimalInput(nutrition.totalFat) : "",
  };
}

/** An ingredient row as the form edits it (numbers as text). */
export function ingredientToDraft(ingredient: IngredientInput): IngredientDraft {
  return resultToNutritionDraft({
    title: "",
    notes: null,
    entryMode: "per_ingredient",
    ingredients: [ingredient],
    totalCalories: null,
    totalProtein: null,
    totalCarbs: null,
    totalFat: null,
  }).ingredients[0];
}

/** A new per-ingredient meal pre-filled from search, a barcode or the AI. */
export function draftWithIngredients(title: string, ingredients: IngredientInput[]): NutritionDraft {
  return resultToNutritionDraft({
    title,
    notes: null,
    entryMode: "per_ingredient",
    ingredients,
    totalCalories: null,
    totalProtein: null,
    totalCarbs: null,
    totalFat: null,
  });
}

function isBlankIngredient(item: IngredientDraft): boolean {
  return Object.values(item).every((value) => value.trim() === "");
}

function parseNumber(value: string): number | undefined {
  const trimmed = value.trim().replace(",", ".");
  if (trimmed === "") return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : NaN;
}

/** A typed number the form can't read («300g», «-5»); blank is fine (not entered). */
function isInvalidNumber(value: string): boolean {
  return Number.isNaN(parseNumber(value));
}

interface NutritionEntryFieldsProps {
  /** Initial values; the parent should key the component so state re-initializes. */
  draft: NutritionDraft;
  pending?: boolean;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (payload: NutritionPayload) => Promise<void>;
  /** Told whenever the fields start or stop differing from `draft` (to confirm before discarding). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Shows «Buscar alimento» next to «Añadir ingrediente» (search / barcode). */
  onSearchFood?: () => void;
  /** Ingredients picked while the form was open; appended once per `id`. */
  appendRequest?: { id: number; ingredients: IngredientDraft[] } | null;
}

/**
 * Shared meal-nutrition entry form used by both MealForm and TemplateForm:
 * title, entry mode («Por ingrediente» / «Solo total»), ingredient editor or
 * manual totals, and notes. Owns all its state and reports the parsed payload
 * through onSubmit.
 */
export function NutritionEntryFields({
  draft,
  pending = false,
  submitLabel,
  onCancel,
  onSubmit,
  onDirtyChange,
  onSearchFood,
  appendRequest = null,
}: NutritionEntryFieldsProps) {
  const [title, setTitle] = useState(draft.title);
  const [notes, setNotes] = useState(draft.notes);
  const [entryMode, setEntryMode] = useState<EntryMode>(draft.entryMode);
  const [ingredients, setIngredients] = useState<IngredientDraft[]>(draft.ingredients);
  const [totalCalories, setTotalCalories] = useState(draft.totalCalories);
  const [totalProtein, setTotalProtein] = useState(draft.totalProtein);
  const [totalCarbs, setTotalCarbs] = useState(draft.totalCarbs);
  const [totalFat, setTotalFat] = useState(draft.totalFat);
  const [error, setError] = useState<string | null>(null);
  /** Set by a save refused for numbers: the unreadable fields turn red until corrected. */
  const [numbersChecked, setNumbersChecked] = useState(false);
  /** Shown on the title field itself (red border, message under it), not next to Guardar. */
  const [titleMissing, setTitleMissing] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const [appliedAppend, setAppliedAppend] = useState<number | null>(null);

  // A food picked from search/barcode while the form is open joins the list
  // (replacing the empty starter row) — adjusting state during render, once per id.
  if (appendRequest && appendRequest.id !== appliedAppend) {
    setAppliedAppend(appendRequest.id);
    setEntryMode("per_ingredient");
    setIngredients((current) =>
      current.length === 1 && isBlankIngredient(current[0])
        ? appendRequest.ingredients
        : [...current, ...appendRequest.ingredients],
    );
    if (title.trim() === "" && appendRequest.ingredients.length > 0) setTitle(appendRequest.ingredients[0].name);
  }

  const dirty =
    title !== draft.title ||
    notes !== draft.notes ||
    entryMode !== draft.entryMode ||
    JSON.stringify(ingredients) !== JSON.stringify(draft.ingredients) ||
    totalCalories !== draft.totalCalories ||
    totalProtein !== draft.totalProtein ||
    totalCarbs !== draft.totalCarbs ||
    totalFat !== draft.totalFat;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // Only named rows are saved, so only their numbers can stop the save (Android the same).
  const numbersToCheck =
    entryMode === "per_ingredient"
      ? ingredients
          .filter((item) => item.name.trim() !== "")
          .flatMap((item) => [item.calories, item.protein, item.carbs, item.fat])
      : [totalCalories, totalProtein, totalCarbs, totalFat];
  const hasInvalidNumber = numbersToCheck.some(isInvalidNumber);
  const markInvalid = (value: string, named = true) => numbersChecked && named && isInvalidNumber(value);
  const shownError = numbersChecked && hasInvalidNumber ? t.meal.invalidNumber : error;

  function updateIngredient(index: number, patch: Partial<IngredientDraft>) {
    setIngredients((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (title.trim() === "") {
      setTitleMissing(true);
      // Focusing scrolls the title back into view and opens the keyboard.
      titleRef.current?.focus();
      return;
    }

    const payload: NutritionPayload = {
      title: title.trim(),
      notes: notes.trim() || null,
      entryMode,
      ingredients: [],
      totalCalories: null,
      totalProtein: null,
      totalCarbs: null,
      totalFat: null,
    };

    if (hasInvalidNumber) {
      setNumbersChecked(true);
      return;
    }

    if (entryMode === "per_ingredient") {
      const parsed: IngredientInput[] = [];
      for (const item of ingredients) {
        const name = item.name.trim();
        if (name === "") continue;
        const calories = parseNumber(item.calories);
        const protein = parseNumber(item.protein);
        const carbs = parseNumber(item.carbs);
        const fat = parseNumber(item.fat);
        parsed.push({
          name,
          quantity: item.quantity.trim() || undefined,
          ...(calories !== undefined ? { calories } : {}),
          ...(protein !== undefined ? { protein } : {}),
          ...(carbs !== undefined ? { carbs } : {}),
          ...(fat !== undefined ? { fat } : {}),
        });
      }
      if (parsed.length === 0) {
        setError(t.meal.ingredientRequired);
        return;
      }
      payload.ingredients = parsed;
    } else {
      const kcal = parseNumber(totalCalories) ?? 0;
      const prot = parseNumber(totalProtein) ?? 0;
      const carb = parseNumber(totalCarbs) ?? 0;
      const fatVal = parseNumber(totalFat) ?? 0;
      payload.totalCalories = kcal;
      payload.totalProtein = prot;
      payload.totalCarbs = carb;
      payload.totalFat = fatVal;
    }

    await onSubmit(payload);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="nutrition-title">{t.meal.titleLabel}</Label>
        <Input
          ref={titleRef}
          id="nutrition-title"
          placeholder={t.meal.titlePlaceholder}
          autoCapitalize="sentences"
          aria-invalid={titleMissing || undefined}
          aria-describedby={titleMissing ? "nutrition-title-error" : undefined}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            if (event.target.value.trim() !== "") setTitleMissing(false);
          }}
        />
        {titleMissing ? (
          <p id="nutrition-title-error" role="alert" className="text-sm text-destructive">
            {t.meal.titleRequired}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label>{t.meal.modeLabel}</Label>
        <NativeSelect
          aria-label={t.meal.modeLabel}
          value={entryMode}
          onChange={(event) => setEntryMode(event.target.value as EntryMode)}
        >
          <option value="per_ingredient">{t.meal.modePerIngredient}</option>
          <option value="total_only">{t.meal.modeTotalOnly}</option>
        </NativeSelect>
        <p className="text-xs text-muted-foreground">
          {entryMode === "per_ingredient"
            ? t.meal.modePerIngredientHint
            : t.meal.modeTotalOnlyHint}
        </p>
      </div>

      {entryMode === "per_ingredient" ? (
        <div className="space-y-2">
          <Label>{t.meal.ingredientsLabel}</Label>
          <div className="space-y-3">
            {ingredients.map((item, index) => (
              <div key={index} className="rounded-lg border p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 gap-2">
                    <Input
                      placeholder={t.meal.ingredientNamePlaceholder}
                      autoCapitalize="sentences"
                      aria-label={`${t.meal.ingredientsLabel} ${index + 1}`}
                      className="min-w-0 flex-1"
                      value={item.name}
                      onChange={(event) => updateIngredient(index, { name: event.target.value })}
                    />
                    <Input
                      placeholder={t.meal.quantityPlaceholder}
                      aria-label={t.meal.quantityLabel}
                      className="w-24 shrink-0"
                      value={item.quantity}
                      onChange={(event) =>
                        updateIngredient(index, { quantity: event.target.value })
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0"
                    aria-label={t.meal.delete}
                    disabled={ingredients.length === 1}
                    onClick={() =>
                      setIngredients((current) => current.filter((_, i) => i !== index))
                    }
                  >
                    <Trash2Icon className="size-4 text-muted-foreground" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <UnitField
                    unit={t.meal.caloriesPlaceholder}
                    value={item.calories}
                    invalid={markInvalid(item.calories, item.name.trim() !== "")}
                    onChange={(calories) => updateIngredient(index, { calories })}
                  />
                  <UnitField
                    unit={t.meal.proteinPlaceholder}
                    value={item.protein}
                    invalid={markInvalid(item.protein, item.name.trim() !== "")}
                    onChange={(protein) => updateIngredient(index, { protein })}
                  />
                  <UnitField
                    unit={t.meal.carbsPlaceholder}
                    value={item.carbs}
                    invalid={markInvalid(item.carbs, item.name.trim() !== "")}
                    onChange={(carbs) => updateIngredient(index, { carbs })}
                  />
                  <UnitField
                    unit={t.meal.fatPlaceholder}
                    value={item.fat}
                    invalid={markInvalid(item.fat, item.name.trim() !== "")}
                    onChange={(fat) => updateIngredient(index, { fat })}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIngredients((current) => [...current, { ...emptyIngredient }])}
            >
              <PlusIcon /> {t.meal.addIngredient}
            </Button>
            {onSearchFood ? (
              <Button type="button" variant="outline" size="sm" onClick={onSearchFood}>
                <SearchIcon /> {t.addFood.searchFood}
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-2">
            <Label htmlFor="nutrition-total-kcal">{t.hoy.calories}</Label>
            <Input
              id="nutrition-total-kcal"
              inputMode="decimal"
              placeholder="0"
              value={totalCalories}
              aria-invalid={markInvalid(totalCalories) || undefined}
              onChange={(event) => setTotalCalories(normalizeDecimal(event.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nutrition-total-protein">{t.hoy.protein} (g)</Label>
            <Input
              id="nutrition-total-protein"
              inputMode="decimal"
              placeholder="0"
              value={totalProtein}
              aria-invalid={markInvalid(totalProtein) || undefined}
              onChange={(event) => setTotalProtein(normalizeDecimal(event.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nutrition-total-carbs">{t.hoy.carbs} (g)</Label>
            <Input
              id="nutrition-total-carbs"
              inputMode="decimal"
              placeholder="0"
              value={totalCarbs}
              aria-invalid={markInvalid(totalCarbs) || undefined}
              onChange={(event) => setTotalCarbs(normalizeDecimal(event.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nutrition-total-fat">{t.hoy.fat} (g)</Label>
            <Input
              id="nutrition-total-fat"
              inputMode="decimal"
              placeholder="0"
              value={totalFat}
              aria-invalid={markInvalid(totalFat) || undefined}
              onChange={(event) => setTotalFat(normalizeDecimal(event.target.value))}
            />
          </div>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="nutrition-notes">{t.meal.notesLabel}</Label>
        <Textarea
          id="nutrition-notes"
          autoCapitalize="sentences"
          rows={2}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>

      {shownError ? (
        <p role="alert" className="text-sm text-destructive">
          {shownError}
        </p>
      ) : null}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t.meal.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? t.common.loading : submitLabel}
        </Button>
      </div>
    </form>
  );
}

/**
 * A number field with its unit inside, at the end («145 kcal», «15 g proteína»):
 * once a food fills the row, the values still say what they are. The unit is
 * also the field's name for screen readers.
 */
function UnitField({
  unit,
  value,
  invalid,
  onChange,
}: {
  unit: string;
  value: string;
  /** Red border: a save was refused because this number can't be read. */
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex h-8 min-w-0 cursor-text items-center rounded-lg border border-input transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring has-aria-invalid:border-destructive has-aria-invalid:ring-destructive/20 dark:bg-input/30">
      <Input
        inputMode="decimal"
        placeholder="0"
        aria-label={unit}
        aria-invalid={invalid || undefined}
        className="h-full min-w-0 flex-1 border-0 bg-transparent pr-1 focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent dark:aria-invalid:ring-0"
        value={value}
        onChange={(event) => onChange(normalizeDecimal(event.target.value))}
      />
      <span aria-hidden="true" className="shrink-0 whitespace-nowrap pr-2.5 text-xs text-muted-foreground">
        {unit}
      </span>
    </label>
  );
}
