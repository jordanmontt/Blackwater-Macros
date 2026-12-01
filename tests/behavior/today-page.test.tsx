import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import HoyPage from "@/app/page";
import { addDaysToKey, todayKey } from "@/lib/core/dates";
import { formatDateKeyWeekdayShort, formatNumber } from "@/i18n/format";
import type { MealDTO, MealTemplateDTO } from "@/lib/core/types";

/**
 * Requisitos visibles en la pantalla "Hoy":
 *  - el usuario ve el total acumulado de calorías y proteína del día,
 *    calculado con todas las comidas registradas,
 *  - puede avanzar/retroceder de día para revisar comidas pasadas,
 *  - si no hay comidas, la pantalla lo deja claro e invita a añadir,
 *  - el botón + abre «Añadir comida»: escribir a mano, copiar de otro día o
 *    aplicar una plantilla (sin poder dispararla dos veces sin querer),
 *  - borrar una comida pregunta antes y luego ofrece «Deshacer», que la devuelve
 *    a su sitio,
 *  - una comida se guarda como plantilla con un toque, con «Deshacer»,
 *  - una plantilla de «Añadir comida» se edita o se borra manteniéndola pulsada
 *    (o con clic derecho), sin ir a Ajustes; borrarla pregunta y ofrece «Deshacer»,
 *  - el formulario se cierra al arrastrarlo/pulsar fuera, pero si hay cambios
 *    pregunta antes de descartarlos.
 */

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: toastMock }));

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  api: {
    listMeals: vi.fn(async () => [
      meal({ title: "Desayuno", kcal: 475, protein: 32.4 }),
      meal({ title: "Comida", kcal: 850, protein: 45 }),
    ]),
    listTemplates: vi.fn(async () => [] as MealTemplateDTO[]),
    createMeal: vi.fn(async () => meal({ title: "nueva", kcal: 0, protein: 0 })),
    reorderMeals: vi.fn(async () => ({ ok: true as const })),
    deleteMeal: vi.fn(async () => ({ ok: true as const })),
    restoreMeal: vi.fn(async () => undefined),
    createTemplate: vi.fn(async () => template({ name: "Desayuno" })),
    deleteTemplate: vi.fn(async () => ({ ok: true as const })),
    restoreTemplate: vi.fn(async () => undefined),
    listWeights: vi.fn(async () => []),
    searchMeals: vi.fn(async () => [] as MealDTO[]),
    session: vi.fn(async () => ({
      username: "demo",
      isAdmin: false,
      calorieProfile: {
        gender: null,
        birthYear: null,
        heightCm: null,
        gymDaysPerWeek: null,
        gymSessionMinutes: null,
        walkingMinutesPerDay: null,
        calorieGoal: null,
      },
    })),
  } satisfies Pick<
    typeof import("@/lib/api").api,
    "listMeals" | "listTemplates" | "createMeal" | "reorderMeals" | "deleteMeal" | "restoreMeal" | "createTemplate" | "deleteTemplate" | "restoreTemplate" | "listWeights" | "searchMeals" | "session"
  >,
  errorText: (error: unknown) => (error instanceof Error ? error.message : "error"),
  UNDO_TOAST_MS: 10_000,
}));

import { api } from "@/lib/api";
import { clearCache } from "@/lib/client-cache";
import { formatTemplate, t } from "@/i18n";

describe("pantalla Hoy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearCache();
    sessionStorage.clear();
    vi.mocked(api.listTemplates).mockResolvedValue([]);
    vi.mocked(api.listMeals).mockImplementation(async () => [
      meal({ title: "Desayuno", kcal: 475, protein: 32.4 }),
      meal({ title: "Comida", kcal: 850, protein: 45 }),
    ]);
  });

  it("muestra los totales diarios sumando todas las comidas del día", async () => {
    render(<HoyPage />);

    // 475 + 850 = 1325 kcal; 32.4 + 45 = 77.4 g
    expect(await screen.findByText(formatNumber(1325))).toBeInTheDocument();
    expect(screen.getByText(formatNumber(77.4, 1))).toBeInTheDocument();
    expect(screen.getByText("Desayuno")).toBeInTheDocument();
    expect(screen.getByText("Comida")).toBeInTheDocument();
  });

  it("para un lector de pantalla, los botones nombran su comida y mover comidas se explica en el idioma de la app", async () => {
    render(<HoyPage />);
    await screen.findByText("Desayuno");

    for (const title of ["Desayuno", "Comida"]) {
      expect(screen.getByRole("button", { name: formatTemplate(t.meal.editNamed, { title }) })).toHaveAttribute(
        "title",
        formatTemplate(t.meal.editNamed, { title }),
      );
      expect(screen.getByRole("button", { name: formatTemplate(t.meal.deleteNamed, { title }) })).toBeInTheDocument();
    }
    // dnd-kit's own instructions are English («To pick up a draggable item…»).
    expect(screen.getByText(t.hoy.dragInstructions)).toBeInTheDocument();
    expect(screen.queryByText(/To pick up a draggable item/)).toBeNull();
  });

  it("cada comida muestra sus propias calorías y proteína", async () => {
    render(<HoyPage />);

    // el valor aparece tanto en el resumen de ingredientes como en la insignia de la comida
    expect((await screen.findAllByText("475 kcal")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("850 kcal").length).toBeGreaterThan(0);
    // Label first, as on the day card; rounded.
    expect(screen.getByText(`${t.hoy.protein} 32 g`)).toBeInTheDocument();
  });

  it("cada ingrediente muestra su nombre, cantidad, kcal y proteína; hidratos y grasa van en los totales", async () => {
    vi.mocked(api.listMeals).mockResolvedValue([
      {
        ...meal({ title: "Cena", kcal: 600, protein: 40 }),
        ingredients: [
          { name: "Pechuga de pollo a la plancha", quantity: "150 g", calories: 250, protein: 35.2, carbs: 0, fat: 5 },
          { name: "Arroz integral", quantity: "1 taza", calories: 350, protein: 4.8, carbs: 72, fat: 3 },
        ],
        resolvedCarbs: 72,
        resolvedFat: 8,
      },
    ]);
    render(<HoyPage />);

    const name = await screen.findByText("Pechuga de pollo a la plancha");
    // The whole name, on up to two lines before «…» (one line left ~13 characters on a phone).
    expect(name).toHaveClass("line-clamp-2");
    const row = name.closest("li")!;
    expect(within(row).getByText("150 g")).toBeInTheDocument();
    expect(within(row).getByText("250 kcal")).toBeInTheDocument();
    expect(within(row).getByText(formatTemplate(t.hoy.proteinShort, { n: formatNumber(35.2, 1) }))).toBeInTheDocument();
    // Four labelled macros per row left no room for the name on a phone.
    expect(row).not.toHaveTextContent(t.hoy.carbs);
    expect(screen.getByText(`${t.hoy.carbs} 72 g`)).toBeInTheDocument();
  });

  it("las notas largas se cortan en dos líneas con «ver más»; abiertas terminan en «ver menos»", async () => {
    const notes = "- 76 gramos de arroz blanco\n- 63 gramos de papa\n- 186 gramos de chuño\n- 193 gramos de pollo";
    vi.mocked(api.listMeals).mockImplementation(async () => [
      { ...meal({ title: "Sajta de pollo", kcal: 900, protein: 60 }), notes },
      { ...meal({ title: "Ensalada", kcal: 200, protein: 5 }), notes: "Sin sal" },
    ]);
    const restoreLayout = fakeTextLayout();
    const user = userEvent.setup();
    try {
      render(<HoyPage />);

      const toggle = await screen.findByRole("button", { name: /76 gramos de arroz blanco/ });
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(within(toggle).getByText(t.meal.notesMore)).toBeInTheDocument();
      // Notas que caben en dos líneas no dicen «ver más» ni son un botón.
      expect(screen.getAllByText(t.meal.notesMore)).toHaveLength(1);
      expect(screen.queryByRole("button", { name: /Sin sal/ })).toBeNull();

      await user.click(toggle);
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      expect(within(toggle).queryByText(t.meal.notesMore)).toBeNull();
      expect(within(toggle).getByText(t.meal.notesLess)).toBeInTheDocument();

      await user.click(toggle);
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(within(toggle).getByText(t.meal.notesMore)).toBeInTheDocument();
    } finally {
      restoreLayout();
    }
  });

  it("al cambiar de día se cargan las comidas de ese otro día", async () => {
    const user = userEvent.setup();
    render(<HoyPage />);
    await screen.findByText("Desayuno");

    await user.click(screen.getByRole("button", { name: "Día siguiente" }));

    expect(api.listMeals).toHaveBeenLastCalledWith(expect.any(String), expect.any(String));
    expect(vi.mocked(api.listMeals).mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("en otro día, «Añadir comida» y «Nueva comida» dicen a qué día va la comida", async () => {
    const user = userEvent.setup();
    render(<HoyPage />);
    await screen.findByText("Desayuno");
    await user.click(screen.getByRole("button", { name: t.common.previousDay }));
    await screen.findByText("Desayuno");
    const day = formatDateKeyWeekdayShort(addDaysToKey(todayKey(), -1));

    await user.click(screen.getAllByRole("button", { name: t.hoy.addMeal })[0]);
    const sheet = await screen.findByRole("dialog", { name: `${t.addFood.title} · ${day}` });
    await user.click(within(sheet).getByRole("button", { name: new RegExp(`^${t.addFood.manual}`) }));
    expect(await screen.findByRole("dialog", { name: `${t.meal.newTitle} · ${day}` })).toBeInTheDocument();
  });

  async function openAddSheet(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByText("Desayuno");
    await user.click(screen.getAllByRole("button", { name: t.hoy.addMeal })[0]);
    return screen.findByRole("dialog", { name: t.addFood.title });
  }

  it("aplicar una plantilla desde «Añadir comida» añade la comida y bloquea el botón mientras tanto", async () => {
    const user = userEvent.setup();
    let resolveCreate!: (value: MealDTO) => void;
    vi.mocked(api.createMeal).mockImplementationOnce(
      () => new Promise<MealDTO>((resolve) => (resolveCreate = resolve)),
    );
    vi.mocked(api.listTemplates).mockResolvedValue([template({ name: "Desayuno salvaje" })]);
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    const chip = await within(sheet).findByRole("button", { name: "Desayuno salvaje" });
    await user.click(chip);

    expect(vi.mocked(api.createMeal)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.createMeal)).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Desayuno salvaje", entryMode: "per_ingredient", logDate: todayKey() }),
    );
    // Mientras la petición vuela no se puede re-disparar.
    expect(chip).toBeDisabled();

    resolveCreate(meal({ title: "Desayuno salvaje", kcal: 300, protein: 20 }));
    // Termina: el panel se cierra y la lista se refresca.
    await waitForDialogToClose(t.addFood.title);
    expect(vi.mocked(api.listMeals).mock.calls.length).toBeGreaterThan(1);
  });

  it("aplicar una plantilla 'solo total' crea la comida con sus macros totales", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listTemplates).mockResolvedValue([
      {
        id: "tpl-cena",
        name: "Cena ligera",
        title: "Cena ligera",
        notes: null,
        entryMode: "total_only",
        ingredients: [],
        totalCalories: 380,
        totalProtein: 30,
        totalCarbs: 30,
        totalFat: 15,
        resolvedCalories: 380,
        resolvedProtein: 30,
        resolvedCarbs: 30,
        resolvedFat: 15,
        updatedAt: "2026-08-23T08:00:00.000Z",
      } satisfies MealTemplateDTO,
    ]);
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    await user.click(await within(sheet).findByRole("button", { name: "Cena ligera" }));

    expect(vi.mocked(api.createMeal)).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Cena ligera",
        entryMode: "total_only",
        totalCalories: 380,
        totalProtein: 30,
        totalCarbs: 30,
        totalFat: 15,
      }),
    );
  });

  it("borra una comida tras confirmar y «Deshacer» la devuelve a su sitio", async () => {
    const user = userEvent.setup();
    render(<HoyPage />);
    await screen.findByText("Desayuno");

    await user.click(screen.getByRole("button", { name: formatTemplate(t.meal.deleteNamed, { title: "Desayuno" }) }));
    const confirm = await screen.findByRole("alertdialog");
    expect(vi.mocked(api.deleteMeal)).not.toHaveBeenCalled();
    await user.click(within(confirm).getByRole("button", { name: t.meal.delete }));
    expect(vi.mocked(api.deleteMeal)).toHaveBeenCalledWith("meal-Desayuno");

    await vi.waitFor(() => expect(toastMock.success).toHaveBeenCalled());
    const [message, options] = toastMock.success.mock.calls.at(-1)!;
    expect(message).toBe(t.meal.deleted);
    (options as { action: { onClick: () => void } }).action.onClick();
    await vi.waitFor(() =>
      expect(vi.mocked(api.restoreMeal)).toHaveBeenCalledWith(
        expect.objectContaining({ id: "meal-Desayuno" }),
        ["meal-Desayuno", "meal-Comida"],
      ),
    );
  });

  it("guarda una comida como plantilla con su título y su contenido; «Deshacer» la borra", async () => {
    const user = userEvent.setup();
    render(<HoyPage />);
    await screen.findByText("Desayuno");

    await user.click(screen.getByRole("button", { name: formatTemplate(t.meal.saveAsTemplateNamed, { title: "Desayuno" }) }));
    expect(vi.mocked(api.createTemplate)).toHaveBeenCalledWith({
      name: "Desayuno",
      title: "Desayuno",
      notes: null,
      entryMode: "per_ingredient",
      ingredients: [{ name: "ingrediente", calories: 475, protein: 32.4 }],
      totalCalories: null,
      totalProtein: null,
      totalCarbs: null,
      totalFat: null,
    });

    await vi.waitFor(() => expect(toastMock.success).toHaveBeenCalled());
    const [message, options] = toastMock.success.mock.calls.at(-1)!;
    expect(message).toBe(t.meal.savedAsTemplate);
    (options as { action: { onClick: () => void } }).action.onClick();
    await vi.waitFor(() => expect(vi.mocked(api.deleteTemplate)).toHaveBeenCalledWith("tpl-Desayuno"));
  });

  it("mantener pulsada una plantilla (o clic derecho) permite editarla sin ir a Ajustes", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listTemplates).mockResolvedValue([template({ name: "Desayuno salvaje" })]);
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    expect(within(sheet).getByText(t.addFood.templatesHint)).toBeInTheDocument();
    await user.pointer({ keys: "[MouseRight]", target: await within(sheet).findByRole("button", { name: "Desayuno salvaje" }) });
    await user.click(await screen.findByRole("menuitem", { name: t.meal.edit }));

    await waitForDialogToClose(t.addFood.title);
    const form = await screen.findByRole("dialog", { name: t.ajustes.editTemplate });
    expect(within(form).getByDisplayValue("Desayuno salvaje")).toBeInTheDocument();
    expect(vi.mocked(api.createMeal)).not.toHaveBeenCalled();
  });

  it("«Gestionar» muestra editar y borrar en cada plantilla, sin tener que mantenerla pulsada", async () => {
    vi.mocked(api.listTemplates).mockResolvedValue([template({ name: "Avena" })]);
    const user = userEvent.setup();
    render(<HoyPage />);
    await user.click((await screen.findAllByRole("button", { name: t.hoy.addMeal }))[0]);
    const sheet = await screen.findByRole("dialog", { name: t.addFood.title });

    await user.click(within(sheet).getByRole("button", { name: t.addFood.manageTemplates }));
    expect(within(sheet).getByRole("button", { name: formatTemplate(t.addFood.deleteTemplate, { name: "Avena" }) })).toBeInTheDocument();
    await user.click(within(sheet).getByRole("button", { name: formatTemplate(t.addFood.editTemplate, { name: "Avena" }) }));
    // Editing opens the template's form, and nothing was added as a meal.
    expect(await screen.findByRole("dialog", { name: t.ajustes.editTemplate })).toBeInTheDocument();
    expect(api.createMeal).not.toHaveBeenCalled();
  });

  it("borrar una plantilla desde «Añadir comida» pregunta antes y «Deshacer» la devuelve", async () => {
    const user = userEvent.setup();
    const held = template({ name: "Desayuno salvaje" });
    vi.mocked(api.listTemplates).mockResolvedValue([held]);
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    await user.pointer({ keys: "[MouseRight]", target: await within(sheet).findByRole("button", { name: "Desayuno salvaje" }) });
    await user.click(await screen.findByRole("menuitem", { name: t.meal.delete }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(t.ajustes.deleteTemplateTitle)).toBeInTheDocument();
    expect(vi.mocked(api.deleteTemplate)).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: t.meal.delete }));
    await vi.waitFor(() => expect(vi.mocked(api.deleteTemplate)).toHaveBeenCalledWith("tpl-Desayuno salvaje"));

    await vi.waitFor(() => expect(toastMock.success).toHaveBeenCalled());
    const [message, options] = toastMock.success.mock.calls.at(-1)!;
    expect(message).toBe(t.ajustes.templateDeleted);
    (options as { action: { onClick: () => void } }).action.onClick();
    await vi.waitFor(() => expect(vi.mocked(api.restoreTemplate)).toHaveBeenCalledWith(held));
    expect(vi.mocked(api.createMeal)).not.toHaveBeenCalled();
  });

  it("«Escribir a mano» abre el formulario vacío", async () => {
    const user = userEvent.setup();
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    await user.click(within(sheet).getByRole("button", { name: new RegExp(t.addFood.manual) }));

    const form = await screen.findByRole("dialog", { name: t.meal.newTitle });
    expect(within(form).getByLabelText(t.meal.titleLabel)).toHaveValue("");
  });

  it("guardar sin título lo explica en el propio campo y lo enfoca; escribir lo quita", async () => {
    const user = userEvent.setup();
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    await user.click(within(sheet).getByRole("button", { name: new RegExp(t.addFood.manual) }));
    const form = await screen.findByRole("dialog", { name: t.meal.newTitle });
    const title = within(form).getByLabelText(t.meal.titleLabel);
    // En el móvil el teclado empieza en mayúscula.
    expect(title).toHaveAttribute("autocapitalize", "sentences");

    await user.click(within(form).getByRole("button", { name: t.meal.save }));
    expect(within(form).getByRole("alert")).toHaveTextContent(t.meal.titleRequired);
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(title).toHaveFocus();
    expect(vi.mocked(api.createMeal)).not.toHaveBeenCalled();

    await user.type(title, "Merienda");
    expect(within(form).queryByRole("alert")).toBeNull();
    expect(title).not.toHaveAttribute("aria-invalid");
  });

  it("un número que no se entiende («300g») se marca en rojo con su mensaje, no un error genérico", async () => {
    const user = userEvent.setup();
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    await user.click(within(sheet).getByRole("button", { name: new RegExp(t.addFood.manual) }));
    const form = await screen.findByRole("dialog", { name: t.meal.newTitle });
    await user.type(within(form).getByLabelText(t.meal.titleLabel), "Desayuno");
    await user.type(within(form).getByLabelText(`${t.meal.ingredientsLabel} 1`), "4 huevos");
    const protein = within(form).getByLabelText(t.meal.proteinPlaceholder);
    const calories = within(form).getByLabelText(t.meal.caloriesPlaceholder);
    await user.type(calories, "353");
    await user.type(protein, "300g");

    await user.click(within(form).getByRole("button", { name: t.meal.save }));
    expect(within(form).getByRole("alert")).toHaveTextContent(t.meal.invalidNumber);
    expect(protein).toHaveAttribute("aria-invalid", "true");
    expect(calories).not.toHaveAttribute("aria-invalid");
    expect(vi.mocked(api.createMeal)).not.toHaveBeenCalled();

    // Corregirlo quita la marca y el mensaje.
    await user.clear(protein);
    await user.type(protein, "30");
    expect(protein).not.toHaveAttribute("aria-invalid");
    expect(within(form).queryByRole("alert")).toBeNull();
  });

  it("guardar sin ningún ingrediente con nombre lo dice con su propio mensaje", async () => {
    const user = userEvent.setup();
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    await user.click(within(sheet).getByRole("button", { name: new RegExp(t.addFood.manual) }));
    const form = await screen.findByRole("dialog", { name: t.meal.newTitle });
    await user.type(within(form).getByLabelText(t.meal.titleLabel), "Desayuno");

    await user.click(within(form).getByRole("button", { name: t.meal.save }));
    expect(within(form).getByRole("alert")).toHaveTextContent(t.meal.ingredientRequired);
    expect(vi.mocked(api.createMeal)).not.toHaveBeenCalled();
  });

  it("copia comidas elegidas de otro día al día que se está viendo", async () => {
    const user = userEvent.setup();
    const yesterday = addDaysToKey(todayKey(), -1);
    vi.mocked(api.listMeals).mockImplementation(async (from: string) =>
      from === yesterday
        ? [
            { ...meal({ title: "Tortilla de ayer", kcal: 400, protein: 25 }), id: "y-1", logDate: yesterday },
            { ...meal({ title: "Cena de ayer", kcal: 600, protein: 40 }), id: "y-2", logDate: yesterday },
          ]
        : [meal({ title: "Desayuno", kcal: 475, protein: 32.4 })],
    );
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    await user.click(within(sheet).getByRole("button", { name: new RegExp(t.addFood.copy) }));

    const copyButton = within(sheet).getByRole("button", { name: "Copiar (0)" });
    expect(copyButton).toBeDisabled();
    await user.click(await within(sheet).findByRole("checkbox", { name: /Tortilla de ayer/ }));
    await user.click(within(sheet).getByRole("button", { name: "Copiar (1)" }));

    expect(vi.mocked(api.createMeal)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.createMeal)).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Tortilla de ayer", logDate: todayKey() }),
    );
  });

  it("en «Copiar de otro día» se busca una comida por su nombre en todos los días y se copia", async () => {
    const user = userEvent.setup();
    const lastWeek = addDaysToKey(todayKey(), -8);
    vi.mocked(api.searchMeals).mockImplementation(async (query: string) =>
      query === "sajta"
        ? [{ ...meal({ title: "Sajta de pollo", kcal: 900, protein: 60 }), id: "old-1", logDate: lastWeek }]
        : [],
    );
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    await user.click(within(sheet).getByRole("button", { name: new RegExp(t.addFood.copy) }));
    await user.type(within(sheet).getByRole("searchbox", { name: t.addFood.copySearch }), "sajta");

    // El resultado dice de qué día es, porque es lo que no se recordaba.
    const found = await within(sheet).findByRole("checkbox", { name: /Sajta de pollo/ });
    expect(within(sheet).getByText(formatDateKeyWeekdayShort(lastWeek))).toBeInTheDocument();
    await user.click(found);
    await user.click(within(sheet).getByRole("button", { name: "Copiar (1)" }));

    expect(vi.mocked(api.createMeal)).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Sajta de pollo", logDate: todayKey() }),
    );
  });

  it("si la búsqueda no encuentra nada lo dice", async () => {
    const user = userEvent.setup();
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    await user.click(within(sheet).getByRole("button", { name: new RegExp(t.addFood.copy) }));
    await user.type(within(sheet).getByRole("searchbox", { name: t.addFood.copySearch }), "zzz");

    expect(await within(sheet).findByText(formatTemplate(t.addFood.copySearchEmpty, { query: "zzz" }))).toBeInTheDocument();
  });

  it("al cerrar el formulario con cambios pregunta antes de descartarlos", async () => {
    const user = userEvent.setup();
    render(<HoyPage />);

    const sheet = await openAddSheet(user);
    await user.click(within(sheet).getByRole("button", { name: new RegExp(t.addFood.manual) }));
    const form = await screen.findByRole("dialog", { name: t.meal.newTitle });
    await user.type(within(form).getByLabelText(t.meal.titleLabel), "Merienda");

    await user.click(within(form).getByRole("button", { name: t.meal.cancel }));
    const confirm = await screen.findByRole("alertdialog", { name: t.addFood.discardTitle });
    await user.click(within(confirm).getByRole("button", { name: t.addFood.keepEditing }));
    expect(within(screen.getByRole("dialog", { name: t.meal.newTitle })).getByLabelText(t.meal.titleLabel)).toHaveValue(
      "Merienda",
    );

    await user.keyboard("{Escape}");
    await user.click(
      within(await screen.findByRole("alertdialog", { name: t.addFood.discardTitle })).getByRole("button", {
        name: t.addFood.discard,
      }),
    );
    await waitForDialogToClose(t.meal.newTitle);
    expect(vi.mocked(api.createMeal)).not.toHaveBeenCalled();
  });
});

/**
 * happy-dom lays nothing out: here a text taller than two lines is one longer than 40
 * characters, and a ResizeObserver reports each element as soon as it is observed.
 */
function fakeTextLayout(): () => void {
  const scroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight");
  const client = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");
  Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
    configurable: true,
    get(this: HTMLElement) {
      return (this.textContent ?? "").length > 40 ? 96 : 32;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 32 });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  return () => {
    if (scroll) Object.defineProperty(HTMLElement.prototype, "scrollHeight", scroll);
    if (client) Object.defineProperty(HTMLElement.prototype, "clientHeight", client);
    vi.unstubAllGlobals();
  };
}

async function waitForDialogToClose(name: string) {
  const { waitFor } = await import("@testing-library/react");
  await waitFor(() => expect(screen.queryByRole("dialog", { name })).toBeNull());
}

function meal(partial: { title: string; kcal: number; protein: number }): MealDTO {
  return {
    id: `meal-${partial.title}`,
    logDate: "2026-08-23",
    title: partial.title,
    notes: null,
    entryMode: "per_ingredient",
    ingredients: [{ name: "ingrediente", calories: partial.kcal, protein: partial.protein }],
    totalCalories: null,
    totalProtein: null,
    totalCarbs: null,
    totalFat: null,
    resolvedCalories: partial.kcal,
    resolvedProtein: partial.protein,
    resolvedCarbs: 0,
    resolvedFat: 0,
    updatedAt: "2026-08-23T08:00:00.000Z",
  };
}

function template(partial: { name: string }): MealTemplateDTO {
  return {
    id: `tpl-${partial.name}`,
    name: partial.name,
    title: partial.name,
    notes: null,
    entryMode: "per_ingredient",
    ingredients: [{ name: "avena", calories: 150, protein: 5 }],
    totalCalories: null,
    totalProtein: null,
    totalCarbs: null,
    totalFat: null,
    resolvedCalories: 150,
    resolvedProtein: 5,
    resolvedCarbs: 0,
    resolvedFat: 0,
    updatedAt: "2026-08-23T08:00:00.000Z",
  };
}
