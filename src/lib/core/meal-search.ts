import { normalizeText } from "./foods";

/** What a past meal is found by: its day, its title and its ingredients' names. */
export interface SearchableMeal {
  logDate: string;
  title: string;
  ingredients: { name: string }[];
}

/**
 * Past meals matching what was typed («Copiar de otro día» → search), newest day first and,
 * within a day, in their order. Every typed word must start a word of the title or of an
 * ingredient's name, ignoring accents and capitals (as `searchOwnProducts`).
 */
export function searchMeals<T extends SearchableMeal>(meals: T[], query: string, limit = 30): T[] {
  const words = normalizeText(query).split(/[^a-z0-9]+/).filter(Boolean);
  if (words.length === 0) return [];
  return meals
    .filter((meal) => {
      const text = [meal.title, ...meal.ingredients.map((ingredient) => ingredient.name)].join(" ");
      const haystack = normalizeText(text).split(/[^a-z0-9]+/);
      return words.every((word) => haystack.some((part) => part.startsWith(word)));
    })
    // Stable sort: same-day meals keep the order they came in.
    .sort((a, b) => (a.logDate < b.logDate ? 1 : a.logDate > b.logDate ? -1 : 0))
    .slice(0, limit);
}
