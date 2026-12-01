import type {
  AdminUserDTO,
  CalorieProfile,
  MealDTO,
  MealTemplateDTO,
  StatsRange,
  ProfilePeriod,
  StatsSummary,
  UserSettings,
  WeightDTO,
} from "./core/types";
import type { FoodLang, FoodProduct } from "./core/foods";
import { demoApi } from "./demo-api";
import { todayKey } from "./core/dates";
import { withProfileChange } from "./core/profile-history";
import { mealContent, type MealContentInput } from "./meal-payload";
import { isDemoMode } from "./demo-store";
import { clearCache, invalidate } from "./client-cache";
import { isServerErrorCode, type ServerErrorCode } from "./server-errors";
import { formatTemplate, t } from "@/i18n";

/**
 * The signed-in user. `profileHistory` is missing when it is unknown (an
 * older server, or the session could not be read).
 */
export interface SessionData {
  username: string;
  isAdmin: boolean;
  calorieProfile: CalorieProfile;
  profileHistory?: ProfilePeriod[];
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** The server's error code, when it sent one (`lib/server-errors.ts`). */
    public code?: ServerErrorCode,
  ) {
    super(message);
  }
}

/** The server's error in the app language: its code's text, else its own words, else the status. */
function errorMessage(status: number, body: unknown): { message: string; code?: ServerErrorCode } {
  const envelope = body && typeof body === "object" ? (body as { error?: unknown; code?: unknown }) : {};
  if (isServerErrorCode(envelope.code)) return { message: t.serverErrors[envelope.code], code: envelope.code };
  if (typeof envelope.error === "string") return { message: envelope.error };
  return { message: formatTemplate(t.serverErrors.http, { status }) };
}

/** Evento disparado cuando una respuesta 401 expira la sesión del cliente. */
export const AUTH_EXPIRED_EVENT = "app:unauthorized";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiError(0, t.serverErrors.network, "network");
  }

  if (response.status === 401 && !path.startsWith("/api/auth/login")) {
    const REDIRECT_KEY = "_authRedirect";
    const lastRedirect = Number(sessionStorage.getItem(REDIRECT_KEY) ?? 0);
    if (Date.now() - lastRedirect > 3000) {
      sessionStorage.setItem(REDIRECT_KEY, String(Date.now()));
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
    }
    throw new ApiError(401, t.serverErrors.unauthenticated, "unauthenticated");
  }

  const body = response.headers.get("content-type")?.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const { message, code } = errorMessage(response.status, body);
    throw new ApiError(response.status, message, code);
  }
  return body as T;
}

/** How long a «… deleted · Undo» toast stays (Android: `SnackbarDuration.Long`). */
export const UNDO_TOAST_MS = 10_000;

/** A caught error for a toast: the server's message (already in the app language) or the generic one. */
export function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : t.common.errorGeneric;
}

function jsonBody(payload: unknown): RequestInit {
  return { method: "POST", body: JSON.stringify(payload) };
}

/**
 * Runs a write — to the server, or to the tab's data in the demo — then drops the
 * cached reads it changes (`changed`: cache key prefixes), so the pages showing
 * them read again. One list for both: the demo once skipped it, and Progreso kept
 * its old chart and «Cambio» after a weigh-in.
 */
async function written<T>(write: () => Promise<T>, ...changed: string[]): Promise<T> {
  const result = await write();
  for (const prefix of changed) invalidate(prefix);
  return result;
}

export interface MealPayload extends MealContentInput {
  logDate: string;
}

export interface WeightPayload {
  measuredAt: string;
  weightKg: number;
  bodyFatPct?: number | null;
  note?: string | null;
  /** On waking, before eating or drinking (absent = yes). */
  fasted?: boolean;
  /** The device's time zone when the weigh-in was first saved. */
  timeZone?: string | null;
}

export interface TemplatePayload extends MealContentInput {
  name: string;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ ok: true }>("/api/auth/login", jsonBody({ username, password })),

  logout: () => {
    if (isDemoMode()) {
      // Demo sessions have no server session to destroy.
      return Promise.resolve({ ok: true as const });
    }
    return request<{ ok: true }>("/api/auth/logout", { method: "POST" }).then((result) => {
      clearCache();
      return result;
    });
  },

  session: () => {
    if (isDemoMode()) return demoApi.session();
    return request<SessionData>("/api/auth/session", {
      method: "GET",
    }).catch((): SessionData => ({
      username: "",
      isAdmin: false,
      calorieProfile: {
        gender: null,
        birthYear: null,
        heightCm: null,
        gymDaysPerWeek: null,
        gymSessionMinutes: null,
        walkingMinutesPerDay: null,
        calorieGoal: null,
      } as CalorieProfile,
    }));
  },

  listMeals: async (from: string, to: string) => {
    if (isDemoMode()) return demoApi.listMeals(from, to);
    const query = new URLSearchParams({ from, to });
    const data = await request<{ meals: MealDTO[] }>(`/api/meals?${query}`);
    return data.meals;
  },

  /** «Copiar de otro día» → search: meals of any day by a word of the title or an ingredient. */
  searchMeals: async (query: string) => {
    if (isDemoMode()) return demoApi.searchMeals(query);
    const data = await request<{ meals: MealDTO[] }>(`/api/meals/search?${new URLSearchParams({ q: query })}`);
    return data.meals;
  },

  createMeal: (payload: MealPayload) =>
    written(async () => {
      if (isDemoMode()) return demoApi.createMeal(payload);
      const data = await request<{ meal: MealDTO }>("/api/meals", jsonBody(payload));
      return data.meal;
    }, "meals:", "stats:"),

  updateMeal: (id: string, payload: MealPayload) =>
    written(async () => {
      if (isDemoMode()) return demoApi.updateMeal(id, payload);
      const data = await request<{ meal: MealDTO }>(`/api/meals/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      return data.meal;
    }, "meals:", "stats:"),

  deleteMeal: (id: string) =>
    written(
      () => (isDemoMode() ? demoApi.deleteMeal(id) : request<{ ok: true }>(`/api/meals/${id}`, { method: "DELETE" })),
      "meals:",
      "stats:",
    ),

  /**
   * Undo of [deleteMeal]: the same meal (same id) back, then the day's order
   * as it was. `orderedIds` is the day's list before the delete.
   */
  restoreMeal: (meal: MealDTO, orderedIds: string[]) =>
    written(async () => {
      if (isDemoMode()) return demoApi.restoreMeal(meal, orderedIds);
      await request<{ meal: MealDTO }>(`/api/meals/${meal.id}`, {
        method: "PUT",
        body: JSON.stringify({ logDate: meal.logDate, ...mealContent(meal) } satisfies MealPayload),
      });
      await request<{ ok: true }>("/api/meals/reorder", { method: "PATCH", body: JSON.stringify({ orderedIds }) });
    }, "meals:", "stats:"),

  reorderMeals: (orderedIds: string[]) => {
    if (isDemoMode()) return demoApi.reorderMeals(orderedIds);
    // No se invalida "meals:" aquí: la página ya escribió el orden optimista
    // en la caché y reordenar no cambia los datos, solo su orden. Invalidar
    // provocaría un parpadeo de carga tras cada arrastre.
    return request<{ ok: true }>("/api/meals/reorder", {
      method: "PATCH",
      body: JSON.stringify({ orderedIds }),
    });
  },

  listTemplates: async () => {
    if (isDemoMode()) return demoApi.listTemplates();
    const data = await request<{ templates: MealTemplateDTO[] }>("/api/templates");
    return data.templates;
  },

  createTemplate: (payload: TemplatePayload) =>
    written(async () => {
      if (isDemoMode()) return demoApi.createTemplate(payload);
      const data = await request<{ template: MealTemplateDTO }>("/api/templates", jsonBody(payload));
      return data.template;
    }, "templates"),

  updateTemplate: (id: string, payload: TemplatePayload) =>
    written(async () => {
      if (isDemoMode()) return demoApi.updateTemplate(id, payload);
      const data = await request<{ template: MealTemplateDTO }>(`/api/templates/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      return data.template;
    }, "templates"),

  /** Undo of [deleteTemplate]: the same template (same id) back. */
  restoreTemplate: (template: MealTemplateDTO) =>
    written(async () => {
      if (isDemoMode()) return demoApi.restoreTemplate(template);
      await request<{ template: MealTemplateDTO }>(`/api/templates/${template.id}`, {
        method: "PUT",
        body: JSON.stringify({ name: template.name, ...mealContent(template) } satisfies TemplatePayload),
      });
    }, "templates"),

  deleteTemplate: (id: string) =>
    written(
      () =>
        isDemoMode() ? demoApi.deleteTemplate(id) : request<{ ok: true }>(`/api/templates/${id}`, { method: "DELETE" }),
      "templates",
    ),

  listWeights: async () => {
    if (isDemoMode()) return demoApi.listWeights();
    const data = await request<{ weights: WeightDTO[] }>("/api/weights");
    return data.weights;
  },

  createWeight: (payload: WeightPayload) =>
    written(async () => {
      if (isDemoMode()) return demoApi.createWeight(payload);
      const data = await request<{ weight: WeightDTO }>("/api/weights", jsonBody(payload));
      return data.weight;
    }, "weights", "stats:"),

  updateWeight: (id: string, payload: WeightPayload) =>
    written(async () => {
      if (isDemoMode()) return demoApi.updateWeight(id, payload);
      const data = await request<{ weight: WeightDTO }>(`/api/weights/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      return data.weight;
    }, "weights", "stats:"),

  /**
   * Undo of [deleteWeight]: the same weigh-in (same id) back, every field. Without
   * `fasted` the server took it as fasted, and a weigh-in after eating came back
   * in the trend.
   */
  restoreWeight: (weight: WeightDTO) =>
    written(async () => {
      if (isDemoMode()) return demoApi.restoreWeight(weight);
      const payload: WeightPayload = {
        measuredAt: weight.measuredAt,
        weightKg: weight.weightKg,
        bodyFatPct: weight.bodyFatPct,
        note: weight.note,
        fasted: weight.fasted,
        timeZone: weight.timeZone,
      };
      await request<{ weight: WeightDTO }>(`/api/weights/${weight.id}`, { method: "PUT", body: JSON.stringify(payload) });
    }, "weights", "stats:"),

  deleteWeight: (id: string) =>
    written(
      () => (isDemoMode() ? demoApi.deleteWeight(id) : request<{ ok: true }>(`/api/weights/${id}`, { method: "DELETE" })),
      "weights",
      "stats:",
    ),

  /**
   * Open Food Facts text search through our pass-through route (the search
   * service does not allow browser requests). Not available in demo mode.
   */
  searchFoods: async (query: string, lang: FoodLang = "es"): Promise<FoodProduct[]> => {
    if (isDemoMode()) return [];
    const params = new URLSearchParams({ q: query, lang });
    const data = await request<{ products: FoodProduct[] }>(`/api/foods/search?${params}`);
    return data.products;
  },

  stats: async (range: StatsRange, today: string) => {
    if (isDemoMode()) return demoApi.stats(range, today);
    const query = new URLSearchParams({ range, today });
    return request<StatsSummary>(`/api/stats?${query}`);
  },

  /**
   * Saves the profile. With `saved` (the session it replaces), the change applies
   * from today on: the history keeps the old profile for the days up to yesterday.
   * Without a known history nothing is sent for it, and the server keeps its own.
   */
  updateSettings: (payload: CalorieProfile, saved?: SessionData) =>
    written(async () => {
      if (isDemoMode()) return demoApi.updateSettings(payload);
      const profileHistory = saved?.profileHistory
        ? withProfileChange(saved.calorieProfile, saved.profileHistory, payload, todayKey())
        : undefined;
      return request<UserSettings>("/api/settings", {
        method: "PUT",
        body: JSON.stringify({ ...payload, profileHistory }),
      });
    }, "session"),

  adminUsers: async () => {
    const data = await request<{ users: AdminUserDTO[] }>("/api/admin/users");
    return data.users;
  },

  adminCreateUser: async (payload: { username: string; password: string }) => {
    await request<{ ok: true }>("/api/admin/users", jsonBody(payload));
  },

  adminUpdateUser: async (
    id: string,
    payload: { username?: string; password?: string; isAdmin?: boolean },
  ) => {
    await request<{ user: AdminUserDTO }>(`/api/admin/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  adminDeleteUser: async (id: string) => {
    await request<{ ok: true }>(`/api/admin/users/${id}`, { method: "DELETE" });
  },
};
