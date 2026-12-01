"use client";

import { useEffect, useState } from "react";
import { formatDateKeyShort, formatDateKeyWeekdayShort, formatNumber } from "@/i18n/format";
import { ContextMenu } from "@base-ui/react/context-menu";
import { ArrowLeftIcon, CameraIcon, CopyIcon, PencilIcon, PencilLineIcon, ScanBarcodeIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { DayNavigator } from "@/components/meals/day-navigator";
import { BarcodeScanner } from "@/components/foods/barcode-scanner";
import { FoodSearch } from "@/components/foods/food-search";
import { PhotoEstimate } from "@/components/foods/photo-estimate";
import { PortionPicker } from "@/components/foods/portion-picker";
import { NewProductForm, type SavedLabelPhoto } from "@/components/foods/new-product-form";
import { fetchCorrection, fetchLabelImage, rememberFood, type FoodChoice } from "@/lib/foods/foods-client";
import { ownChoice, ownProduct, saveOwnProduct } from "@/lib/foods/own-products";
import { foodToIngredient } from "@/lib/core/foods";
import type { NewProduct, OffCorrection, OffKnown } from "@/lib/core/new-product";
import type { MealEstimate } from "@/lib/core/ai-schema";
import { api } from "@/lib/api";
import { useCachedResource } from "@/lib/use-cached-resource";
import { addDaysToKey, todayKey } from "@/lib/core/dates";
import { copyMealPayload } from "@/lib/meal-payload";
import type { IngredientInput, MealDTO, MealTemplateDTO } from "@/lib/core/types";
import { currentLanguage, formatTemplate, t } from "@/i18n";

type View = "menu" | "copy" | "search" | "barcode" | "portion" | "photo" | "newProduct";

/** «Añadir este producto» (from a barcode miss), «Editar» or «Corregir valores» (from the portion screen). */
interface ProductDraft {
  code: string;
  existing: boolean;
  known: OffKnown;
  /** The package's language when it is known (Open Food Facts' or the one saved before). */
  lang: string | null;
  initial: NewProduct | null;
  correction: OffCorrection | null;
  /** The label photo already there, shown in the form (loaded after it opens when it comes from Open Food Facts). */
  photo: SavedLabelPhoto | null;
}

/**
 * «Añadir comida»: every way to add food to `day`. Buscar and Código de barras
 * pick a food and its portion, then hand it over (`onFoodPicked`) for the
 * review form; Escribir a mano opens that form empty; Copiar de otro día and
 * the templates add meals directly (with Undo); holding a template (or a right
 * click) offers to edit or delete it, after the sheet closes. A barcode Open Food Facts
 * doesn't have can be added from its label («Nuevo producto»), which then goes on to
 * the portion like a found product. `pickOnly`: opened from the
 * review form to add one more food, so only Buscar and Código are offered.
 */
const templateMenuItem =
  "flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 outline-none select-none data-highlighted:bg-accent [&_svg]:size-4 [&_svg]:text-muted-foreground";

export function AddFoodSheet({
  open,
  onOpenChange,
  day,
  templates,
  onManual,
  onAdded,
  onFoodPicked,
  onEstimate,
  onEditTemplate,
  onDeleteTemplate,
  pickOnly = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  day: string;
  templates: MealTemplateDTO[];
  onManual: () => void;
  /** Meals were created on `day` (copies or a template). */
  onAdded: () => void | Promise<unknown>;
  /** A food and portion picked from search or a barcode. */
  onFoodPicked: (ingredient: IngredientInput) => void;
  /** The AI estimated a meal from photos or a description. */
  onEstimate: (estimate: MealEstimate) => void;
  onEditTemplate?: (template: MealTemplateDTO) => void;
  onDeleteTemplate?: (template: MealTemplateDTO) => void;
  pickOnly?: boolean;
}) {
  const [view, setView] = useState<View>("menu");
  // «Gestionar»: the templates show their edit and delete buttons instead of adding a meal.
  const [managing, setManaging] = useState(false);
  const [choice, setChoice] = useState<FoodChoice | null>(null);
  const [back, setBack] = useState<View>("menu");
  /** Set when the photo view was opened by «Estimar “…” con IA» from search. */
  const [estimateQuery, setEstimateQuery] = useState<string | null>(null);

  const [draft, setDraft] = useState<ProductDraft | null>(null);
  const [draftBack, setDraftBack] = useState<View>("barcode");

  function pick(next: FoodChoice, from: View) {
    // A product the user added (maybe edited since it went into the recents): its current values.
    const own = ownProduct(next.code);
    setChoice(own ? ownChoice(own) : next);
    setBack(from);
    setView("portion");
  }

  function openDraft(next: ProductDraft, from: View) {
    setDraft(next);
    setDraftBack(from);
    setView("newProduct");
  }
  const [busy, setBusy] = useState(false);

  function changeOpen(next: boolean) {
    if (!next) {
      setView("menu");
      setChoice(null);
      setDraft(null);
      setEstimateQuery(null);
      setManaging(false);
    }
    onOpenChange(next);
  }

  const titles: Record<View, string> = {
    // Another day is named: after browsing old days, today's lunch could land on one of them.
    menu: day === todayKey() ? t.addFood.title : `${t.addFood.title} · ${formatDateKeyWeekdayShort(day)}`,
    copy: t.addFood.copy,
    search: t.addFood.search,
    barcode: t.addFood.barcode,
    portion: t.addFood.portionTitle,
    photo: t.photo.title,
    newProduct: draft?.initial
      ? t.newProduct.editTitle
      : draft?.correction
        ? t.newProduct.correctTitle
        : t.newProduct.title,
  };

  /** Creates the meals, closes the sheet and offers Undo. */
  async function addMeals(sources: Parameters<typeof copyMealPayload>[0][], message: string) {
    setBusy(true);
    try {
      const created: MealDTO[] = [];
      for (const source of sources) created.push(await api.createMeal(copyMealPayload(source, day)));
      changeOpen(false);
      await onAdded();
      toast.success(message, {
        action: {
          label: t.addFood.undo,
          onClick: () => {
            void Promise.all(created.map((meal) => api.deleteMeal(meal.id))).then(() => onAdded());
          },
        },
      });
    } catch {
      toast.error(t.common.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={changeOpen}
      title={titles[view]}
      headerAction={
        view !== "menu" ? (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t.addFood.back}
            onClick={() => {
              setView(
                view === "portion"
                  ? back
                  : view === "newProduct"
                    ? draftBack
                    : view === "photo" && estimateQuery !== null
                      ? "search"
                      : "menu",
              );
              setEstimateQuery(null);
            }}
          >
            <ArrowLeftIcon />
          </Button>
        ) : undefined
      }
    >
      {view === "menu" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <BigSourceButton
              icon={<CameraIcon />}
              label={t.photo.title}
              hint={t.photo.hint}
              onClick={() => setView("photo")}
            />
            <BigSourceButton
              icon={<SearchIcon />}
              label={t.addFood.search}
              hint={t.addFood.searchHint}
              onClick={() => setView("search")}
            />
            <BigSourceButton
              icon={<ScanBarcodeIcon />}
              label={t.addFood.barcode}
              hint={t.addFood.barcodeHint}
              onClick={() => setView("barcode")}
            />
          </div>
          {/* Right under the three sources: repeating a meal is the fastest way to log. */}
          {!pickOnly && templates.length > 0 ? (
            <section aria-label={t.addFood.templates}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-medium text-muted-foreground">{t.addFood.templates}</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  className="-my-1 -mr-2 text-primary"
                  aria-pressed={managing}
                  onClick={() => setManaging((current) => !current)}
                >
                  {managing ? t.addFood.doneManaging : t.addFood.manageTemplates}
                </Button>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{t.addFood.templatesHint}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {templates.map((template) =>
                  managing ? (
                    // Managing: edit and delete in plain sight (holding a template stays a shortcut).
                    <span key={template.id} className="inline-flex items-center rounded-full border">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="rounded-l-full rounded-r-none"
                        aria-label={formatTemplate(t.addFood.editTemplate, { name: template.name })}
                        onClick={() => {
                          changeOpen(false);
                          onEditTemplate?.(template);
                        }}
                      >
                        <PencilIcon /> {template.name}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="rounded-l-none rounded-r-full text-muted-foreground"
                        aria-label={formatTemplate(t.addFood.deleteTemplate, { name: template.name })}
                        onClick={() => {
                          changeOpen(false);
                          onDeleteTemplate?.(template);
                        }}
                      >
                        <Trash2Icon />
                      </Button>
                    </span>
                  ) : (
                      <ContextMenu.Root key={template.id}>
                        <ContextMenu.Trigger
                          render={
                            <Button
                              variant="outline"
                              size="sm"
                              className="rounded-full select-none"
                              disabled={busy}
                              onClick={() =>
                                void addMeals([template], formatTemplate(t.hoy.templateApplied, { name: template.name }))
                              }
                            />
                          }
                        >
                          {template.name}
                        </ContextMenu.Trigger>
                        <ContextMenu.Portal>
                          <ContextMenu.Positioner className="z-50 outline-none">
                            <ContextMenu.Popup
                              aria-label={t.addFood.templateOptions}
                              className="min-w-36 rounded-lg bg-popover p-1 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none"
                            >
                              <ContextMenu.Item
                                className={templateMenuItem}
                                onClick={() => {
                                  changeOpen(false);
                                  onEditTemplate?.(template);
                                }}
                              >
                                <PencilIcon /> {t.meal.edit}
                              </ContextMenu.Item>
                              <ContextMenu.Item
                                className={templateMenuItem}
                                onClick={() => {
                                  changeOpen(false);
                                  onDeleteTemplate?.(template);
                                }}
                              >
                                <Trash2Icon /> {t.meal.delete}
                              </ContextMenu.Item>
                            </ContextMenu.Popup>
                          </ContextMenu.Positioner>
                        </ContextMenu.Portal>
                      </ContextMenu.Root>
                  ),
                )}
              </div>
            </section>
          ) : null}
          {pickOnly ? null : (
          <div className="grid gap-2">
            <SourceButton
              icon={<PencilLineIcon />}
              label={t.addFood.manual}
              hint={t.addFood.manualHint}
              onClick={() => {
                changeOpen(false);
                onManual();
              }}
            />
            <SourceButton
              icon={<CopyIcon />}
              label={t.addFood.copy}
              hint={t.addFood.copyHint}
              onClick={() => setView("copy")}
            />
          </div>
          )}
        </div>
      ) : view === "search" ? (
        <FoodSearch
          onPick={(next) => pick(next, "search")}
          onEstimateQuery={(query) => {
            setEstimateQuery(query);
            setView("photo");
          }}
        />
      ) : view === "photo" ? (
        <PhotoEstimate
          key={estimateQuery ?? ""}
          autoDescription={estimateQuery}
          onEstimate={(estimate) => {
            changeOpen(false);
            onEstimate(estimate);
          }}
          onManual={
            pickOnly
              ? undefined
              : () => {
                  changeOpen(false);
                  onManual();
                }
          }
        />
      ) : view === "barcode" ? (
        <BarcodeScanner
          onFound={(found) => pick(found, "barcode")}
          onAddProduct={(code, existing, known) =>
            openDraft({ code, existing, known, lang: known.lang, initial: null, correction: null, photo: null }, "barcode")
          }
          onSearchByName={() => setView("search")}
          onPhoto={() => {
            setEstimateQuery(null);
            setView("photo");
          }}
        />
      ) : view === "newProduct" && draft ? (
        <NewProductForm
          key={draft.code}
          code={draft.code}
          initial={draft.initial}
          known={draft.known}
          lang={draft.lang}
          existing={draft.existing}
          correction={draft.correction}
          savedPhoto={draft.photo}
          editing={draft.initial !== null}
          onSave={(product, photo, lang) => {
            const saved = saveOwnProduct({
              product,
              lang,
              existing: draft.existing,
              correction: draft.correction,
              photo,
            });
            setChoice(ownChoice(saved));
            // After saving, Back from the portion goes where the form came from, not to the form.
            setBack(draftBack === "portion" ? back : draftBack);
            setDraft(null);
            setView("portion");
          }}
        />
      ) : view === "portion" && choice ? (
        <PortionPicker
          key={choice.key + JSON.stringify(choice.per100g)}
          choice={choice}
          onEdit={(own) => {
            const code = own.product.code;
            const waiting = own.photo ? { src: `data:image/jpeg;base64,${own.photo}`, from: "device" as const } : null;
            openDraft(
              {
                code,
                existing: own.existing,
                known: { name: null, brand: null, lang: null },
                lang: own.lang,
                initial: own.product,
                correction: own.correction ?? null,
                photo: waiting,
              },
              "portion",
            );
            // Sent already: show the photo Open Food Facts has, when it arrives.
            if (!waiting) {
              void fetchLabelImage(code, currentLanguage()).then((src) => {
                if (src) setDraft((current) => (current?.code === code ? { ...current, photo: { src, from: "off" } } : current));
              });
            }
          }}
          onCorrect={async () => {
            const code = choice.code;
            if (!code) return false;
            try {
              const found = await fetchCorrection(code, currentLanguage());
              if (!found) return false;
              openDraft(
                {
                  code,
                  existing: true,
                  known: { name: null, brand: null, lang: null },
                  lang: found.correction.lang,
                  initial: null,
                  correction: found.correction,
                  photo: found.labelImage ? { src: found.labelImage, from: "off" } : null,
                },
                "portion",
              );
              return true;
            } catch {
              return false;
            }
          }}
          onAdd={(grams) => {
            rememberFood(choice);
            const ingredient = foodToIngredient(choice.name, choice.per100g, grams);
            changeOpen(false);
            onFoodPicked(ingredient);
          }}
        />
      ) : (
        <CopyFromDay
          targetDay={day}
          busy={busy}
          onCopy={(meals) =>
            void addMeals(
              meals,
              formatTemplate(t.addFood.copied, { n: meals.length, day: formatDateKeyShort(day) }),
            )
          }
        />
      )}
    </Sheet>
  );
}

interface SourceButtonProps {
  icon: React.ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
}

function BigSourceButton({ icon, label, hint, onClick }: SourceButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1 rounded-xl border bg-primary/5 px-2 py-4 text-center transition-colors hover:bg-accent [&_svg]:size-6 [&_svg]:text-primary"
    >
      {icon}
      <span className="text-sm font-medium">{label}</span>
      <span className="text-[11px] leading-tight text-muted-foreground">{hint}</span>
    </button>
  );
}

function SourceButton({ icon, label, hint, onClick }: SourceButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors hover:bg-accent [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
    >
      {icon}
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}

/** Waiting after the last key before searching every day, so typing doesn't send a request per letter. */
const COPY_SEARCH_DEBOUNCE_MS = 300;
const COPY_SEARCH_MIN_CHARS = 2;

function CopyFromDay({
  targetDay,
  busy,
  onCopy,
}: {
  targetDay: string;
  busy: boolean;
  onCopy: (meals: MealDTO[]) => void;
}) {
  const [sourceDay, setSourceDay] = useState(() => addDaysToKey(targetDay, -1));
  // Kept by id with the meal itself: a meal ticked in the search results is no longer in the
  // list once the search is cleared, but it is still copied (Android the same).
  const [selected, setSelected] = useState<Map<string, MealDTO>>(new Map());
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState("");
  const trimmed = query.trim();
  useEffect(() => {
    const timer = setTimeout(() => setSearched(trimmed), COPY_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [trimmed]);
  const searching = trimmed.length >= COPY_SEARCH_MIN_CHARS;

  function toggle(meal: MealDTO) {
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(meal.id)) next.delete(meal.id);
      else next.set(meal.id, meal);
      return next;
    });
  }

  const chosen = [...selected.values()];

  return (
    <div className="space-y-3">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label={t.addFood.copySearch}
          placeholder={t.addFood.copySearchPlaceholder}
          className="pl-9"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {searching ? null : (
        <div className="flex justify-center">
          <DayNavigator
            value={sourceDay}
            onChange={(next) => {
              setSourceDay(next);
              setSelected(new Map());
            }}
          />
        </div>
      )}
      {/* One height whatever the day holds (it scrolls when the day has more meals), so the
          sheet doesn't resize and the arrows above stay under the thumb going back days. */}
      <div className="h-[40dvh] overflow-y-auto overscroll-contain rounded-xl border">
        {searching ? (
          searched === trimmed ? (
            <MealSearchResults query={searched} selected={selected} onToggle={toggle} />
          ) : (
            <CopyListMessage text={t.common.loading} />
          )
        ) : (
          <DayMeals day={sourceDay} selected={selected} onToggle={toggle} />
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {formatTemplate(t.addFood.copyTarget, { day: formatDateKeyShort(targetDay) })}
      </p>
      <Button className="w-full" disabled={chosen.length === 0 || busy} onClick={() => onCopy(chosen)}>
        {formatTemplate(t.addFood.copyButton, { n: chosen.length })}
      </Button>
    </div>
  );
}

function DayMeals({
  day,
  selected,
  onToggle,
}: {
  day: string;
  selected: Map<string, MealDTO>;
  onToggle: (meal: MealDTO) => void;
}) {
  const mealsRes = useCachedResource<MealDTO[]>(`meals:${day}:${day}`, () => api.listMeals(day, day));
  const meals = mealsRes.data ?? null;
  if (meals === null) return <CopyListMessage text={t.common.loading} />;
  if (meals.length === 0) return <CopyListMessage text={t.addFood.copyEmpty} />;
  return <CopyList meals={meals} selected={selected} onToggle={onToggle} />;
}

function MealSearchResults({
  query,
  selected,
  onToggle,
}: {
  query: string;
  selected: Map<string, MealDTO>;
  onToggle: (meal: MealDTO) => void;
}) {
  const mealsRes = useCachedResource<MealDTO[]>(`meals:search:${query.toLowerCase()}`, () => api.searchMeals(query));
  const meals = mealsRes.data ?? null;
  if (meals === null) return <CopyListMessage text={t.common.loading} />;
  if (meals.length === 0) return <CopyListMessage text={formatTemplate(t.addFood.copySearchEmpty, { query })} />;
  // Each result says its day: it is what the user didn't remember.
  return <CopyList meals={meals} selected={selected} onToggle={onToggle} showDay />;
}

function CopyListMessage({ text }: { text: string }) {
  return <p className="flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground">{text}</p>;
}

function CopyList({
  meals,
  selected,
  onToggle,
  showDay = false,
}: {
  meals: MealDTO[];
  selected: Map<string, MealDTO>;
  onToggle: (meal: MealDTO) => void;
  showDay?: boolean;
}) {
  return (
    <ul className="divide-y border-b">
      {meals.map((meal) => (
        <li key={meal.id}>
          <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
            <input
              type="checkbox"
              className="size-4 accent-[var(--primary)]"
              checked={selected.has(meal.id)}
              onChange={() => onToggle(meal)}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{meal.title}</span>
              {showDay ? (
                <span className="block text-xs text-muted-foreground">{formatDateKeyWeekdayShort(meal.logDate)}</span>
              ) : null}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {formatNumber(meal.resolvedCalories)} kcal · {formatNumber(meal.resolvedProtein, 1)} g
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
