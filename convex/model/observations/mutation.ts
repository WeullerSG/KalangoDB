import { ConvexError, v } from "convex/values";
import { mutation } from "../../_generated/server";
import { camposPlanilha } from "./schema";
import {
  exigirCalangoDoUsuario,
  exigirUsuario,
  nullParaUndefined,
  validarCalango,
} from "../validate";

// null = apagar o campo
const textoOuNull = v.optional(v.union(v.string(), v.null()));
const numeroOuNull = v.optional(v.union(v.number(), v.null()));

// mesmos campos da planilha (schema.ts), aceitando null no update
const camposPlanilhaOuNull = {
  grupo: textoOuNull,
  especie: textoOuNull,
  estadio: textoOuNull,
  estadoGeral: textoOuNull,
  substrato: textoOuNull,
  atividade: textoOuNull,
  comportamento: textoOuNull,
  presencaLua: textoOuNull,
  clima: textoOuNull,
  metodoAmostragem: textoOuNull,
  canto: textoOuNull,
  observacoes: textoOuNull,

  altitude: numeroOuNull,
  distanciaSolo: numeroOuNull,
  comprimentoTotal: numeroOuNull,
  comprimentoTibia: numeroOuNull,
  distanciaOlhos: numeroOuNull,
  distanciaFocinhoOlho: numeroOuNull,
  circunferenciaCauda: numeroOuNull,

  numeroAntigo: textoOuNull,
  idEscama: textoOuNull,
  classeTamanho: textoOuNull,
  localCaptura: textoOuNull,
  localSoltura: textoOuNull,
  chip: textoOuNull,
  brinco: textoOuNull,
  tags: textoOuNull,
  peso: numeroOuNull,
  larguraParietalPosterior: numeroOuNull,
  larguraParietalMedia: numeroOuNull,
  larguraBaseCauda: numeroOuNull,
  larguraAbdominal: numeroOuNull,

  // jacarés: medidas adicionais em cm (planilha 2026 RJ)
  caudaCm: numeroOuNull,
  hmwCm: numeroOuNull,
  hseCm: numeroOuNull,
  htlCm: numeroOuNull,
  numeracaoNova: textoOuNull,
  recaptura: textoOuNull,
} satisfies Record<keyof typeof camposPlanilha, unknown>;

export const create = mutation({
  args: {
    clientId: v.string(), // UUID = idempotência
    ...camposPlanilha,
    nome: v.string(),
    notedAt: v.number(),
    dataSoltura: v.optional(v.number()),

    // localização
    endereco: v.optional(v.string()),
    cep: v.optional(v.string()),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),

    // condições
    exposicaoSol: v.optional(v.string()), // "sol" | "sombra"
    sexo: v.optional(v.string()), // "femea" | "macho"
    microhabitat: v.optional(v.string()), // onde foi pego

    // temperaturas do momento (°C)
    tb: v.optional(v.number()), // temperatura basal
    tSubstrato: v.optional(v.number()),
    tAr: v.optional(v.number()),

    // limites térmicos do indivíduo (°C)
    ctMin: v.optional(v.number()),
    ctMax: v.optional(v.number()),
    tPref: v.optional(v.number()), // temperatura preferencial

    // morfometria (mm)
    crc: v.optional(v.number()),
    larguraCorpo: v.optional(v.number()),
    alturaCorpo: v.optional(v.number()),
    comprimentoCauda: v.optional(v.number()),
    comprimentoCabeca: v.optional(v.number()),
    alturaCabeca: v.optional(v.number()),
    larguraCabeca: v.optional(v.number()),
    pataDiantDir: v.optional(v.number()),
    pataDiantEsq: v.optional(v.number()),
    pataTrasDir: v.optional(v.number()),
    pataTrasEsq: v.optional(v.number()),

    // jacarés: medidas adicionais em cm (planilha 2026 RJ)
    caudaCm: v.optional(v.number()), // cm
    hmwCm: v.optional(v.number()), // cm
    hseCm: v.optional(v.number()), // cm
    htlCm: v.optional(v.number()), // cm
    numeracaoNova: v.optional(v.string()),
    recaptura: v.optional(v.string()), // "Sim" | "Não"

    // mídia (como já montamos antes)
    mediaId: v.optional(v.id("_storage")),
    mediaType: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const clientId = await exigirUsuario(ctx);
    validarCalango(args);
    // clientId do args é só o UUID de idempotência; o dono é o usuário logado
    const { clientId: _uuid, ...dados } = args;
    return await ctx.db.insert("observations", { ...dados, clientId });
  },
});

export const update = mutation({
  args: {
    id: v.id("observations"),
    ...camposPlanilhaOuNull,

    nome: v.string(),
    notedAt: v.number(),
    dataSoltura: numeroOuNull,

    endereco: textoOuNull,
    cep: textoOuNull,
    lat: numeroOuNull,
    lng: numeroOuNull,

    exposicaoSol: textoOuNull,
    sexo: textoOuNull,
    microhabitat: textoOuNull,

    tb: numeroOuNull,
    tSubstrato: numeroOuNull,
    tAr: numeroOuNull,

    ctMin: numeroOuNull,
    ctMax: numeroOuNull,
    tPref: numeroOuNull,

    crc: numeroOuNull,
    larguraCorpo: numeroOuNull,
    alturaCorpo: numeroOuNull,
    comprimentoCauda: numeroOuNull,
    comprimentoCabeca: numeroOuNull,
    alturaCabeca: numeroOuNull,
    larguraCabeca: numeroOuNull,
    pataDiantDir: numeroOuNull,
    pataDiantEsq: numeroOuNull,
    pataTrasDir: numeroOuNull,
    pataTrasEsq: numeroOuNull,

    // jacarés: medidas adicionais em cm (planilha 2026 RJ)
    caudaCm: numeroOuNull,
    hmwCm: numeroOuNull,
    hseCm: numeroOuNull,
    htlCm: numeroOuNull,
    numeracaoNova: textoOuNull,
    recaptura: textoOuNull,
  },

  handler: async (ctx, args) => {
    const { id, ...dados } = args;

    const userId = await exigirUsuario(ctx);
    await exigirCalangoDoUsuario(ctx, id, userId);
    validarCalango(dados);

    await ctx.db.patch(id, nullParaUndefined(dados));

    return id;
  },
});

// guarda a foto principal ou o canto gravado depois do upload pro R2
export const attachMediaToObservation = mutation({
  args: {
    id: v.id("observations"),
    tipo: v.union(v.literal("foto"), v.literal("canto")),
    key: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await exigirUsuario(ctx);
    await exigirCalangoDoUsuario(ctx, args.id, userId);

    const pasta = args.tipo === "foto" ? "fotos/" : "cantos/";
    if (!args.key.startsWith(pasta)) throw new ConvexError("Arquivo inválido");

    const publicUrl = process.env.R2_PUBLIC_URL;
    if (!publicUrl) {
      throw new Error("R2_PUBLIC_URL não configurada no Convex");
    }
    const url = `${publicUrl}/${args.key}`;
    await ctx.db.patch(
      args.id,
      args.tipo === "foto"
        ? { fotoKey: args.key, fotoUrl: url }
        : { cantoKey: args.key, cantoUrl: url },
    );
    return args.id;
  },
});
