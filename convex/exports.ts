// convex/exports.ts
import { getAuthUserId } from "@convex-dev/auth/server";
import { query } from "./_generated/server";

export const getUserDataForExport = query({
  args: {}, // não recebe mais nada do client
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      return []; // logout: não derruba a tela
    }

    const observations = await ctx.db
      .query("observations")
      .withIndex("by_client_id", (q) => q.eq("clientId", userId))
      .collect();

    const rows = [];

    for (const obs of observations) {
      const runs = await ctx.db
        .query("runs")
        .withIndex("by_observation", (q) =>
          q.eq("observationClientId", obs._id),
        )
        .collect();

      const corridas = runs
        .filter((r) => r.clientId === userId)
        .map((r) => ({ ordem: r.ordem, desempenho: r.desempenho }));

      const { clientId, mediaId, mediaType, fotoKey, cantoKey, ...dados } = obs;
      rows.push({ ...dados, corridas });
    }

    return rows;
  },
});
