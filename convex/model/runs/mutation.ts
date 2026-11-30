import { v } from "convex/values";
import { mutation } from "../../_generated/server";
import {
  exigirCalangoDoUsuario,
  exigirCorridaDoUsuario,
  exigirOrdemLivre,
  exigirUsuario,
  nullParaUndefined,
  validarCorrida,
} from "../validate";

export const createRun = mutation({
  args: {
    clientId: v.string(),
    observationClientId: v.string(),
    ordem: v.number(),
    temperatura: v.number(),
    desempenho: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const clientId = await exigirUsuario(ctx);
    await exigirCalangoDoUsuario(ctx, args.observationClientId, clientId);
    validarCorrida(args);
    await exigirOrdemLivre(ctx, args.observationClientId, args.ordem);
    return await ctx.db.insert("runs", {
      clientId,
      observationClientId: args.observationClientId,
      ordem: args.ordem,
      temperatura: args.temperatura,
      desempenho: args.desempenho,
    });
  },
});
export const updateRun = mutation({
  args: {
    id: v.id("runs"),
    observationClientId: v.string(),
    ordem: v.number(),
    temperatura: v.number(),
    desempenho: v.optional(v.union(v.number(), v.null())), // null = apagar
  },
  handler: async (ctx, args) => {
    const { id, ...dados } = args;

    const userId = await exigirUsuario(ctx);
    const atual = await exigirCorridaDoUsuario(ctx, id, userId);
    validarCorrida(dados);

    const mudouCalango =
      atual.observationClientId !== dados.observationClientId;
    if (mudouCalango) {
      await exigirCalangoDoUsuario(ctx, dados.observationClientId, userId);
    }
    if (mudouCalango || atual.ordem !== dados.ordem) {
      await exigirOrdemLivre(ctx, dados.observationClientId, dados.ordem);
    }

    await ctx.db.patch(id, nullParaUndefined(dados));

    return id;
  },
});

export const attachVideoToRun = mutation({
  args: {
    id: v.id("runs"),
    videoKey: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await exigirUsuario(ctx);
    await exigirCorridaDoUsuario(ctx, args.id, userId);
    const publicUrl = process.env.R2_PUBLIC_URL;
    if (!publicUrl) {
      throw new Error("R2_PUBLIC_URL não configurada no Convex");
    }
    await ctx.db.patch(args.id, {
      videoKey: args.videoKey,
      videoUrl: `${publicUrl}/${args.videoKey}`,
    });
    return args.id;
  },
});

export const deleteRun = mutation({
  args: { id: v.id("runs") },
  handler: async (ctx, args) => {
    const userId = await exigirUsuario(ctx);
    await exigirCorridaDoUsuario(ctx, args.id, userId);
    await ctx.db.delete(args.id);
  },
});
