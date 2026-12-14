import { getAuthUserId } from "@convex-dev/auth/server";
import { query } from "../../_generated/server";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const registros = await ctx.db
      .query("observations")
      .withIndex("by_client_id", (q) => q.eq("clientId", userId))
      .collect();
    // captura mais recente primeiro; na mesma data, o cadastrado por último
    return registros.sort(
      (a, b) => b.notedAt - a.notedAt || b._creationTime - a._creationTime,
    );
  },
});
