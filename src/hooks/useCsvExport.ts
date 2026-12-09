// hooks/useCsvExport.ts
import { formatDataBR, formatDataHoraBR } from "@/lib/parse";
import { grupoDe, labelGrupo, labelSexo } from "../../convex/model/especies";
import Papa from "papaparse";

// Ordem da planilha de campo; depois, os campos que já existiam para os calangos.
// key = campo salvo no Convex (exports.ts devolve os campos crus).
const columns: {
  key: string;
  label: string;
  tipo?: "data" | "hora" | "sexo" | "grupo";
}[] = [
  { key: "grupo", label: "Grupo", tipo: "grupo" },
  { key: "nome", label: "Numero Registro_Coleta" },
  { key: "endereco", label: "Localidade" },
  { key: "cep", label: "CEP" },
  { key: "notedAt", label: "Data", tipo: "data" },
  { key: "notedAt", label: "Hora_Registro", tipo: "hora" },
  { key: "lat", label: "Latitude (Decimal)" },
  { key: "lng", label: "Longitude (Decimal)" },
  { key: "altitude", label: "Altitude (m)" },
  { key: "especie", label: "Especie" },
  { key: "estadio", label: "Estadio" },
  { key: "sexo", label: "Sexo", tipo: "sexo" },
  { key: "estadoGeral", label: "Estado_Geral" },
  { key: "comprimentoTotal", label: "Comprimento_Total (mm)" },
  { key: "comprimentoCauda", label: "Comprimento_Cauda (mm)" },
  { key: "comprimentoTibia", label: "Comprimento da tíbia (mm)" },
  { key: "substrato", label: "Substrato" },
  { key: "distanciaSolo", label: "Distancia_Solo (cm)" },
  { key: "tAr", label: "Temp_Ar_1m (°C)" },
  { key: "tSubstrato", label: "Temp_Substrato (°C)" },
  { key: "atividade", label: "Atividade" },
  { key: "comportamento", label: "Comportamento_Manipulacao" },
  { key: "presencaLua", label: "Presenca_Lua" },
  { key: "clima", label: "Clima_Condicao" },
  { key: "metodoAmostragem", label: "Metodo_Amostragem" },
  { key: "fotoUrl", label: "ID_Foto_Principal" },
  { key: "comprimentoCabeca", label: "Comprimento da cabeça (mm)" },
  { key: "larguraCabeca", label: "Largura da cabeça (mm)" },
  { key: "distanciaOlhos", label: "Distância entre olhos (mm)" },
  { key: "distanciaFocinhoOlho", label: "Distância focinho-olho (mm)" },
  { key: "circunferenciaCauda", label: "Circunferência da cauda (mm)" },
  { key: "canto", label: "Canto" },
  { key: "cantoUrl", label: "Canto gravado" },
  { key: "observacoes", label: "Observacoes" },

  // jacarés
  { key: "numeroAntigo", label: "Numeracao antiga" },
  { key: "idEscama", label: "ID_Escama" },
  { key: "classeTamanho", label: "Classe de tamanho" },
  { key: "localCaptura", label: "Local de captura (site)" },
  { key: "localSoltura", label: "Local de soltura" },
  { key: "chip", label: "Chip" },
  { key: "brinco", label: "Brinco" },
  { key: "tags", label: "Tags" },
  { key: "peso", label: "Peso (kg)" },
  {
    key: "larguraParietalPosterior",
    label: "Largura do parietal posterior - HPP (mm)",
  },
  {
    key: "larguraParietalMedia",
    label: "Largura media do parietal - HPM (mm)",
  },
  { key: "larguraBaseCauda", label: "Largura da base da cauda - CBC (mm)" },
  { key: "larguraAbdominal", label: "Largura abdominal - CAB (mm)" },

  // calangos (lagartos)
  { key: "dataSoltura", label: "Data de soltura", tipo: "data" },
  { key: "exposicaoSol", label: "Exposição ao sol" },
  { key: "microhabitat", label: "Microhabitat" },
  { key: "tb", label: "Tb" },
  { key: "crc", label: "CRC" },
  { key: "larguraCorpo", label: "Largura do corpo" },
  { key: "alturaCorpo", label: "Altura do corpo" },
  { key: "alturaCabeca", label: "Altura da cabeça" },
  { key: "pataDiantDir", label: "Pata dianteira direita" },
  { key: "pataDiantEsq", label: "Pata dianteira esquerda" },
  { key: "pataTrasDir", label: "Pata traseira direita" },
  { key: "pataTrasEsq", label: "Pata traseira esquerda" },
  { key: "tPref", label: "T pref" },
  { key: "ctMin", label: "Tcmin" },
];

function formatarColuna(
  row: Linha,
  { key, tipo }: (typeof columns)[number],
): string {
  const valor = row[key];
  switch (tipo) {
    case "data":
      return formatDataBR(valor);
    case "hora":
      return formatDataHoraBR(valor).slice(11);
    case "sexo":
      return labelSexo(valor);
    case "grupo":
      return labelGrupo(grupoDe({ grupo: valor }));
    default:
      return formatarCelula(valor);
  }
}

const CORRIDAS_MIN = 5; // colunas sempre presentes, mesmo vazias

type Corrida = { ordem: number; desempenho?: number };
type Linha = Record<string, any> & { corridas: Corrida[] };

// Padrão brasileiro, igual em qualquer navegador: decimal com vírgula.
// Texto que começa como fórmula ganha ' para o Excel não executar.
function formatarCelula(valor: unknown): string {
  if (valor === undefined || valor === null) return "";
  if (typeof valor === "number") {
    return Number.isFinite(valor) ? String(valor).replace(".", ",") : "";
  }
  const texto = String(valor);
  const soNumeros = /^[-\d.,| ]+$/.test(texto); // ex.: "-18.9 | -48.2"
  return !soNumeros && /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
}

// ordens repetidas (dados antigos) saem juntas em vez de sumir
function formatarCorrida(corridas: Corrida[], ordem: number): string {
  return corridas
    .filter((c) => c.ordem === ordem && c.desempenho !== undefined)
    .map((c) => formatarCelula(c.desempenho))
    .join(" | ");
}

// Formato: UTF-8 com BOM, separador ";", linhas CRLF, datas DD/MM/AAAA.
export function montarCsv(data: Linha[]): string {
  const totalCorridas = Math.max(
    CORRIDAS_MIN,
    ...data.flatMap((row) =>
      row.corridas.map((c) =>
        Number.isInteger(c.ordem) ? Math.min(c.ordem, 99) : 0,
      ),
    ),
  );
  const ordens = Array.from({ length: totalCorridas }, (_, i) => i + 1);

  const fields = [
    ...columns.map((c) => c.label),
    ...ordens.map((n) => `Corrida ${n}`),
    "Tcmax",
  ];
  const rows = data.map((row) => [
    ...columns.map((coluna) => formatarColuna(row, coluna)),
    ...ordens.map((n) => formatarCorrida(row.corridas, n)),
    formatarCelula(row.ctMax),
  ]);

  return (
    "\uFEFF" +
    Papa.unparse({ fields, data: rows }, { delimiter: ";", newline: "\r\n" })
  );
}

export async function exportToCsv(data: Linha[], filename: string) {
  if (data.length === 0) {
    throw new Error("Nenhum dado para exportar");
  }

  const file = new File([montarCsv(data)], `${filename}.csv`, {
    type: "text/csv;charset=utf-8",
  });

  // compartilhar só no celular; no computador sempre baixa o arquivo
  const ehCelular =
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    // iPad recente se identifica como Mac
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  if (ehCelular && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
    }
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // revogar na hora cancela o download em alguns navegadores (Safari)
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
