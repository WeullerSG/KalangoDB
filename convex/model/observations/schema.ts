import { defineTable } from "convex/server";
import { v } from "convex/values";

// campos da planilha de campo (vários grupos)
export const camposPlanilha = {
  grupo: v.optional(v.string()), // "serpentes" | "lagartos" | "anfibios" | "jacares"; vazio = lagartos
  especie: v.optional(v.string()),
  estadio: v.optional(v.string()),
  estadoGeral: v.optional(v.string()),
  substrato: v.optional(v.string()),
  atividade: v.optional(v.string()),
  comportamento: v.optional(v.string()), // comportamento na manipulação
  presencaLua: v.optional(v.string()),
  clima: v.optional(v.string()),
  metodoAmostragem: v.optional(v.string()),
  canto: v.optional(v.string()), // anfíbios
  observacoes: v.optional(v.string()),

  altitude: v.optional(v.number()), // m
  distanciaSolo: v.optional(v.number()), // cm
  comprimentoTotal: v.optional(v.number()), // mm
  comprimentoTibia: v.optional(v.number()), // mm, anfíbios
  distanciaOlhos: v.optional(v.number()), // mm, jacarés
  distanciaFocinhoOlho: v.optional(v.number()), // mm, jacarés
  circunferenciaCauda: v.optional(v.number()), // mm, jacarés

  // jacarés: identificação e medidas da planilha do Instituto Jacaré
  numeroAntigo: v.optional(v.string()), // numeração anterior (CAPT…, IGUA…)
  idEscama: v.optional(v.string()), // marcação por escamas
  classeTamanho: v.optional(v.string()), // I a IV
  localCaptura: v.optional(v.string()), // site
  localSoltura: v.optional(v.string()),
  chip: v.optional(v.string()),
  brinco: v.optional(v.string()),
  tags: v.optional(v.string()),
  peso: v.optional(v.number()), // kg
  larguraParietalPosterior: v.optional(v.number()), // mm, HPP
  larguraParietalMedia: v.optional(v.number()), // mm, HPM
  larguraBaseCauda: v.optional(v.number()), // mm, CBC
  larguraAbdominal: v.optional(v.number()), // mm, CAB

  // jacarés: medidas adicionais em cm (planilha 2026 RJ)
  caudaCm: v.optional(v.number()), // cm - tamanho da cauda (comprimento)
  hmwCm: v.optional(v.number()), // cm - largura do crânio / largura máxima (HMW)
  hseCm: v.optional(v.number()), // cm - mandíbula até início dos olhos (HSE)
  htlCm: v.optional(v.number()), // cm - comprimento total do crânio (HTL)
  numeracaoNova: v.optional(v.string()), // nova numeração
  recaptura: v.optional(v.string()), // "Sim" | "Não"
};

export const ObservationsTable = defineTable({
  ...camposPlanilha,

  clientId: v.id("users"),
  nome: v.string(), // "Priscilla"
  notedAt: v.number(),
  dataSoltura: v.optional(v.number()), // timestamp do dia em que foi solto

  // localização
  endereco: v.optional(v.string()),
  cep: v.optional(v.string()),
  lat: v.optional(v.number()),
  lng: v.optional(v.number()),

  // condições
  exposicaoSol: v.optional(v.string()), // "sol" | "sombra"
  sexo: v.optional(v.string()), // "femea" | "macho"
  microhabitat: v.optional(v.string()), // onde foi pego: "chão", "parede", "árvore"...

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

  // mídia (como já montamos antes)
  mediaId: v.optional(v.id("_storage")),
  mediaType: v.optional(v.string()),

  // foto principal e canto gravado (R2)
  fotoKey: v.optional(v.string()),
  fotoUrl: v.optional(v.string()),
  cantoKey: v.optional(v.string()),
  cantoUrl: v.optional(v.string()),
}).index("by_client_id", ["clientId"]);
