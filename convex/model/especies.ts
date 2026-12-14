// Grupos, listas fechadas e campos de cada grupo (planilha de campo).
// Usado pelo formulário (src/) e pelo servidor (convex/).

export const GRUPOS = [
  { value: "serpentes", label: "Serpentes" },
  { value: "lagartos", label: "Lagartos" },
  { value: "anfibios", label: "Anfíbios" },
  { value: "jacares", label: "Jacarés" },
] as const;

export type Grupo = (typeof GRUPOS)[number]["value"];

// registros de antes da planilha eram todos de calangos (Tropidurus)
export const GRUPO_PADRAO: Grupo = "lagartos";

export function grupoDe(obs: { grupo?: string }): Grupo {
  return GRUPOS.some((g) => g.value === obs.grupo)
    ? (obs.grupo as Grupo)
    : GRUPO_PADRAO;
}

export function labelGrupo(grupo?: string) {
  return GRUPOS.find((g) => g.value === grupo)?.label ?? "";
}

// Listas fechadas da aba "opções fechadas". O texto salvo é o próprio rótulo,
// que já vai assim para o CSV.
export const OPCOES = {
  estadio: ["Neonato", "Juvenil", "Subadulto", "Adulto", "Indeterminado"],
  estadoGeral: [
    "Viva / Ativa",
    "Em ecdise (muda)",
    "Ferida / Debilitada",
    "Atropelada",
    "Morta (outra causa)",
    "Recaptura",
  ],
  atividade: [
    "Deslocamento",
    "Forrageamento",
    "Repouso / Termorregulação",
    "Corte / Cópula",
    "Defesa",
    "Alimentação",
    "Indeterminada",
  ],
  comportamento: [
    "Tranquila",
    "Agressiva / Bote",
    "Tanatose",
    "Eversão / Eclusão cloacal",
    "Achata corpo / Cabeça",
    "Fuga rápida",
    "Enrolar-se / Esconder cabeça",
    "Vibrar cauda",
    "Não manipulada",
  ],
  presencaLua: [
    "Sim (Visível)",
    "Não (Lua nova / Ausente)",
    "Encoberta por nuvens",
    "Não se aplica (Diurno)",
  ],
  clima: [
    "Limpo / Céu aberto",
    "Nublado",
    "Chuva",
    "Vento",
    "Chuva e Vento",
    "Neblina / Garoa",
  ],
  metodoAmostragem: [
    "Busca Ativa (VES)",
    "Armadilha de Queda (Pitfall)",
    "Encontro Ocasional",
    "Transecto Auditivo/Visual",
    "Atropelamento (Monitoramento)",
  ],
} as const;

export type CampoComOpcoes = keyof typeof OPCOES;

// Substrato aceita "Outro" com texto livre, então não entra na checagem acima
export const SUBSTRATOS = [
  "Folhiço",
  "Solo nu",
  "Ramo / Galho",
  "Tronco caído",
  "Água / Riacho",
  "Margem de corpo d'água",
  "Rocha / Pedra",
  "Vegetação herbácea",
  "Toca / Abrigo",
  "Estrada / Trilha",
] as const;

// sexo já era salvo como código antes da planilha
export const SEXOS = [
  { value: "macho", label: "Macho" },
  { value: "femea", label: "Fêmea" },
  { value: "indeterminado", label: "Indeterminado" },
] as const;

export function labelSexo(sexo?: string) {
  return SEXOS.find((s) => s.value === sexo)?.label ?? "";
}

const CAMPOS_DE_LAGARTO = [
  "dataSoltura",
  "exposicaoSol",
  "microhabitat",
  "tb",
  "ctMin",
  "ctMax",
  "tPref",
  "larguraCorpo",
  "alturaCorpo",
  "alturaCabeca",
  "pataDiantDir",
  "pataDiantEsq",
  "pataTrasDir",
  "pataTrasEsq",
] as const;

// planilha do Instituto Jacaré
const CAMPOS_DE_JACARE = [
  "numeroAntigo",
  "idEscama",
  "classeTamanho",
  "localCaptura",
  "localSoltura",
  "chip",
  "brinco",
  "tags",
  "peso",
  "larguraParietalPosterior",
  "larguraParietalMedia",
  "larguraBaseCauda",
  "larguraAbdominal",
  // medidas adicionais em cm (planilha 2026 RJ)
  "caudaCm",
  "hmwCm",
  "hseCm",
  "htlCm",
  "numeracaoNova",
  "recaptura",
] as const;

// Campos que só valem para alguns grupos; o resto vale para todos.
const SO_PARA: Record<string, readonly Grupo[]> = {
  ...Object.fromEntries(CAMPOS_DE_LAGARTO.map((c) => [c, ["lagartos"]])),
  crc: ["lagartos", "jacares"],
  comprimentoCauda: ["serpentes", "lagartos", "jacares"],
  comprimentoTibia: ["anfibios"],
  larguraCabeca: ["lagartos", "jacares"],
  distanciaOlhos: ["jacares"],
  distanciaFocinhoOlho: ["jacares"],
  circunferenciaCauda: ["jacares"],
  ...Object.fromEntries(CAMPOS_DE_JACARE.map((c) => [c, ["jacares"]])),
  // medidas adicionais em cm (planilha 2026 RJ) - só jacarés
  caudaCm: ["jacares"],
  hmwCm: ["jacares"],
  hseCm: ["jacares"],
  htlCm: ["jacares"],
  numeracaoNova: ["jacares"],
  recaptura: ["jacares"],
  canto: ["anfibios"],
  cantoGravado: ["anfibios"],
  corridas: ["lagartos"],
};

export function campoVisivel(campo: string, grupo?: string) {
  const grupos = SO_PARA[campo];
  if (!grupos) return true;
  // sem grupo escolhido ainda: mostra só os campos comuns
  return !!grupo && grupos.includes(grupo as Grupo);
}
