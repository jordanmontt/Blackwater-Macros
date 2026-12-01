import { NextResponse } from "next/server";
import { searchPastMeals } from "@/server/services/meals-service";
import { repositories } from "@/server/composition";
import { jsonError, withUserId } from "@/server/route-utils";

/** «Copiar de otro día» → search: the user's meals of any day matching `q` (title or ingredient). */
export async function GET(request: Request) {
  return withUserId(request, async (userId) => {
    const query = (new URL(request.url).searchParams.get("q") ?? "").trim();
    if (query.length < 2 || query.length > 80) return jsonError("invalid_search", 400);
    const meals = await searchPastMeals(repositories.meals, userId, query);
    return NextResponse.json({ meals });
  });
}
