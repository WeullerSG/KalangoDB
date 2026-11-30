import { ConvexError } from "convex/values";
import * as z from "zod";
import { dentroDoLimite, type Limite } from "../../convex/model/limits";

// dígitos com no máximo um separador decimal (vírgula ou ponto)
const DECIMAL = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/;

// "28,5" -> 28.5 (teclado BR usa vírgula); texto inválido -> undefined
export function toNumber(v?: string): number | undefined {
  // alguns teclados usam o sinal de menos Unicode
  const texto = v?.trim().replace("−", "-");
  if (!texto || !DECIMAL.test(texto)) return undefined;
  return Number(texto.replace(",", "."));
}

// number -> string com vírgula pra exibir no input
export function toDisplay(v?: number): string {
  if (v === undefined || v === null) return "";
  const texto = String(v);
  // números minúsculos viram "1e-7": escreve por extenso
  return (texto.includes("e-") ? v.toFixed(12) : texto).replace(".", ",");
}

export const decimalString = ({ min, max }: Limite) =>
  z
    .string()
    .optional()
    .superRefine((v, ctx) => {
      if (!v?.trim()) return;
      const n = toNumber(v);
      if (n === undefined) {
        ctx.addIssue({
          code: "custom",
          message: "Número inválido. Exemplo: 28,5",
        });
      } else if (!dentroDoLimite(n, { min, max })) {
        ctx.addIssue({
          code: "custom",
          message: `Use um valor de ${min} a ${max}`,
        });
      }
    });

const pad = (n: number) => String(n).padStart(2, "0");

// rejeita o que o Date "corrige" sozinho (31/02 -> 03/03)
function montarData(
  dia: number,
  mes: number,
  ano: number,
  hora: number,
  min: number,
): number | undefined {
  const d = new Date(ano, mes - 1, dia, hora, min);
  const valida =
    d.getFullYear() === ano &&
    d.getMonth() === mes - 1 &&
    d.getDate() === dia &&
    hora <= 23 &&
    min <= 59;
  return valida ? d.getTime() : undefined;
}

// "26/10/2026" -> timestamp (meio-dia, evita trocar de dia por fuso)
export function parseDataBR(v?: string): number | undefined {
  const m = v?.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return undefined;
  return montarData(Number(m[1]), Number(m[2]), Number(m[3]), 12, 0);
}

// "26/10/2026 14:30" -> timestamp
export function parseDataHoraBR(v?: string): number | undefined {
  const m = v
    ?.trim()
    .match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})$/);
  if (!m) return undefined;
  return montarData(
    Number(m[1]),
    Number(m[2]),
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
  );
}

// timestamp -> "26/10/2026" (igual em todos os navegadores)
export function formatDataBR(ts?: number): string {
  if (ts === undefined) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// timestamp -> "26/10/2026 14:30"
export function formatDataHoraBR(ts?: number): string {
  const data = formatDataBR(ts);
  if (!data) return "";
  const d = new Date(ts!);
  return `${data} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// põe "/", espaço e ":" enquanto digita (o teclado numérico do iPhone não tem)
export function mascaraDataHora(texto: string): string {
  return texto
    .replace(/^(\d{2})(\d)/, "$1/$2")
    .replace(/^(\d{2}\/\d{2})(\d)/, "$1/$2")
    .replace(/^(\d{2}\/\d{2}\/\d{4})(\d)/, "$1 $2")
    .replace(/^(\d{2}\/\d{2}\/\d{4} \d{2})(\d)/, "$1:$2");
}

// undefined é descartado no envio ao Convex; null chega e apaga o campo
export function undefinedParaNull<T extends object>(dados: T) {
  return Object.fromEntries(
    Object.entries(dados).map(([k, valor]) => [k, valor ?? null]),
  ) as {
    [K in keyof T]: undefined extends T[K]
      ? Exclude<T[K], undefined> | null
      : T[K];
  };
}

export function mensagemDeErro(err: unknown): string {
  if (err instanceof ConvexError) return String(err.data);
  return err instanceof Error ? err.message : "Ocorreu um erro";
}
