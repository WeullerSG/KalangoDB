import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import { Id } from "../_generated/dataModel";
import { MutationCtx } from "../_generated/server";
import {
  capturaValida,
  dentroDoLimite,
  Limite,
  LIMITES_CALANGO,
  LIMITES_CORRIDA,
  solturaValida,
} from "./limits";
import { GRUPOS, OPCOES, SEXOS } from "./especies";

// ConvexError: a mensagem chega ao app também em produção
function falha(mensagem: string): never {
  throw new ConvexError(mensagem);
}

function checarLimites(
  dados: Record<string, unknown>,
  limites: Record<string, Limite>,
) {
  for (const [campo, limite] of Object.entries(limites)) {
    const valor = dados[campo];
    if (typeof valor === "number" && !dentroDoLimite(valor, limite)) {
      falha(`Valor inválido em ${campo} (de ${limite.min} a ${limite.max})`);
    }
  }
}

export function validarCalango(dados: {
  nome: string;
  notedAt: number;
  dataSoltura?: number | null;
  ctMin?: number | null;
  ctMax?: number | null;
  grupo?: string | null;
  sexo?: string | null;
} & { [K in keyof typeof OPCOES]?: string | null }) {
  if (!dados.nome.trim()) falha("Número de registro é obrigatório");
  if (!capturaValida(dados.notedAt)) falha("Data de captura inválida");
  if (
    dados.dataSoltura != null &&
    !solturaValida(dados.dataSoltura, dados.notedAt)
  ) {
    falha("Data de soltura inválida ou anterior à captura");
  }
  checarLimites(dados, LIMITES_CALANGO);

  if (dados.grupo != null && !GRUPOS.some((g) => g.value === dados.grupo)) {
    falha("Grupo inválido");
  }
  if (dados.sexo != null && !SEXOS.some((s) => s.value === dados.sexo)) {
    falha("Sexo inválido");
  }
  for (const campo of Object.keys(OPCOES) as (keyof typeof OPCOES)[]) {
    const valor = dados[campo];
    if (valor != null && !(OPCOES[campo] as readonly string[]).includes(valor)) {
      falha(`Opção inválida em ${campo}`);
    }
  }
  if (
    dados.ctMin != null &&
    dados.ctMax != null &&
    dados.ctMin > dados.ctMax
  ) {
    falha("Tc mín não pode ser maior que CTMax");
  }
}

export function validarCorrida(dados: {
  ordem: number;
  temperatura: number;
  desempenho?: number | null;
}) {
  if (!Number.isInteger(dados.ordem)) {
    falha("A ordem deve ser um número inteiro");
  }
  checarLimites(dados, LIMITES_CORRIDA);
}

// null = "apagar o campo" (undefined não chega do client); o patch remove undefined
export function nullParaUndefined<T extends Record<string, unknown>>(dados: T) {
  return Object.fromEntries(
    Object.entries(dados).map(([k, valor]) => [k, valor ?? undefined]),
  ) as { [K in keyof T]: Exclude<T[K], null> };
}

export async function exigirUsuario(ctx: MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("Não autenticado");
  return userId;
}

export async function exigirCalangoDoUsuario(
  ctx: MutationCtx,
  id: string,
  userId: Id<"users">,
) {
  const observationId = ctx.db.normalizeId("observations", id);
  const calango = observationId ? await ctx.db.get(observationId) : null;
  if (!calango || calango.clientId !== userId) {
    throw new ConvexError("Calango não encontrado");
  }
  return calango;
}

export async function exigirCorridaDoUsuario(
  ctx: MutationCtx,
  id: Id<"runs">,
  userId: Id<"users">,
) {
  const corrida = await ctx.db.get(id);
  if (!corrida || corrida.clientId !== userId) {
    throw new ConvexError("Corrida não encontrada");
  }
  return corrida;
}

export async function exigirOrdemLivre(
  ctx: MutationCtx,
  observationClientId: string,
  ordem: number,
) {
  const corridas = await ctx.db
    .query("runs")
    .withIndex("by_observation", (q) =>
      q.eq("observationClientId", observationClientId),
    )
    .collect();
  if (corridas.some((c) => c.ordem === ordem)) {
    throw new ConvexError(`Este calango já tem uma corrida de ordem ${ordem}`);
  }
}
