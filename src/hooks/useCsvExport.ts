// hooks/useCsvExport.ts
import { formatDataBR } from "@/lib/parse";
import Papa from "papaparse";

const columns = [
  { key: "id", label: "ID" },
  { key: "data", label: "Data" },
  { key: "dataSoltura", label: "Data de soltura" },
  { key: "local", label: "Local" },
  { key: "exposicaoAoSol", label: "Exposição ao sol" },
  { key: "microhabitat", label: "Microhabitat" },
  { key: "sexo", label: "Sexo" },
  { key: "tb", label: "Tb" },
  { key: "tSubstrato", label: "Tsubstrato" },
  { key: "tAr", label: "T ar" },
  { key: "crc", label: "CRC" },
  { key: "larguraDoCorpo", label: "Largura do corpo" },
  { key: "alturaDoCorpo", label: "Altura do corpo" },
  { key: "comprimentoDaCauda", label: "Comprimento da cauda" },
  { key: "comprimentoDaCabeca", label: "Comprimento da cabeça" },
  { key: "alturaDaCabeca", label: "Altura da cabeça" },
  { key: "larguraDaCabeca", label: "Largura da cabeça" },
  { key: "pataDianteiraDireita", label: "Pata dianteira direita" },
  { key: "pataDianteiraEsquerda", label: "Pata dianteira esquerda" },
  { key: "pataTraseiraDireita", label: "Pata traseira direita" },
  { key: "pataTraseiraEsquerda", label: "Pata traseira esquerda" },
  { key: "tcmin", label: "Tcmin" },
];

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
    ...columns.map(({ key }) =>
      key === "data" || key === "dataSoltura"
        ? formatDataBR(row[key])
        : formatarCelula(row[key]),
    ),
    ...ordens.map((n) => formatarCorrida(row.corridas, n)),
    formatarCelula(row.tcmax),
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
