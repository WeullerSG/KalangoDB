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

      const local = [obs.endereco, obs.cep, obs.lat, obs.lng]
        .filter((v) => v !== undefined && v !== null && v !== "")
        .join(" | ");

      rows.push({
        id: obs.nome,
        // timestamps: o app formata no fuso do aparelho (o servidor é UTC)
        data: obs.notedAt,
        dataSoltura: obs.dataSoltura,
        local,

        exposicaoAoSol: obs.exposicaoSol ?? "",
        microhabitat: obs.microhabitat ?? "",
        sexo: obs.sexo ?? "",
        tb: obs.tb ?? "",
        tSubstrato: obs.tSubstrato ?? "",
        tAr: obs.tAr ?? "",
        crc: obs.crc ?? "",

        larguraDoCorpo: obs.larguraCorpo ?? "",
        alturaDoCorpo: obs.alturaCorpo ?? "",
        comprimentoDaCauda: obs.comprimentoCauda ?? "",
        comprimentoDaCabeca: obs.comprimentoCabeca ?? "",
        alturaDaCabeca: obs.alturaCabeca ?? "",
        larguraDaCabeca: obs.larguraCabeca ?? "",

        pataDianteiraDireita: obs.pataDiantDir ?? "",
        pataDianteiraEsquerda: obs.pataDiantEsq ?? "",
        pataTraseiraDireita: obs.pataTrasDir ?? "",
        pataTraseiraEsquerda: obs.pataTrasEsq ?? "",

        tcmin: obs.ctMin ?? "",

        corridas,

        tcmax: obs.ctMax ?? "",
      });
    }

    return rows;
  },
});
