import { describe, expect, it } from "vitest";
import { searchMeals } from "@/lib/core/meal-search";

/**
 * «Copiar de otro día» → search: finds a meal eaten on a day you don't remember, by a word of
 * its title or of one of its ingredients. Mirrored in MealSearchTest.kt.
 */
const meals = [
  { id: "a", logDate: "2026-11-20", title: "Sajta de pollo", ingredients: [] },
  { id: "b", logDate: "2026-11-29", title: "Postre", ingredients: [{ name: "Alfajor" }, { name: "Chocomilk leche con chocolate" }] },
  { id: "c", logDate: "2026-11-29", title: "Cena", ingredients: [{ name: "Queso criollo" }, { name: "Palta" }] },
  { id: "d", logDate: "2026-11-25", title: "Desayuno", ingredients: [{ name: "4 huevos" }, { name: "Queso criollo" }] },
  { id: "e", logDate: "2026-11-27", title: "Ají de pollo", ingredients: [] },
];
const ids = (found: { id: string }[]) => found.map((meal) => meal.id);

describe("searchMeals", () => {
  it("finds a meal by a word of its title, without accents or capitals", () => {
    expect(ids(searchMeals(meals, "SAJTA"))).toEqual(["a"]);
    expect(ids(searchMeals(meals, "aji"))).toEqual(["e"]);
  });

  it("finds a meal by one of its ingredients", () => {
    expect(ids(searchMeals(meals, "chocomilk"))).toEqual(["b"]);
  });

  it("newest day first; meals of the same day keep their order", () => {
    expect(ids(searchMeals(meals, "queso"))).toEqual(["c", "d"]);
    expect(ids(searchMeals(meals, "pollo"))).toEqual(["e", "a"]);
  });

  it("every word must start a word of the meal (as typed, a word at a time)", () => {
    expect(ids(searchMeals(meals, "queso cri"))).toEqual(["c", "d"]);
    expect(ids(searchMeals(meals, "queso palta"))).toEqual(["c"]);
    expect(ids(searchMeals(meals, "ollo"))).toEqual([]);
  });

  it("nothing typed finds nothing, and the list stops at the limit", () => {
    expect(searchMeals(meals, "  ")).toEqual([]);
    expect(ids(searchMeals(meals, "pollo", 1))).toEqual(["e"]);
  });
});
