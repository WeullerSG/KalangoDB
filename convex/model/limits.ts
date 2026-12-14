// Limites usados pelo formulário (src/) e pelo servidor (convex/).
export type Limite = { min: number; max: number };

const TEMPERATURA: Limite = { min: -20, max: 80 }; // °C
// mm; até 10 m cobre serpentes e jacarés grandes
const MEDIDA: Limite = { min: 0, max: 10000 };

export const LIMITES_CALANGO = {
  lat: { min: -90, max: 90 },
  lng: { min: -180, max: 180 },
  altitude: { min: -500, max: 9000 }, // m
  distanciaSolo: { min: 0, max: 10000 }, // cm

  tb: TEMPERATURA,
  tSubstrato: TEMPERATURA,
  tAr: TEMPERATURA,
  ctMin: TEMPERATURA,
  ctMax: TEMPERATURA,
  tPref: TEMPERATURA,

  crc: MEDIDA,
  larguraCorpo: MEDIDA,
  alturaCorpo: MEDIDA,
  comprimentoCauda: MEDIDA,
  comprimentoCabeca: MEDIDA,
  alturaCabeca: MEDIDA,
  larguraCabeca: MEDIDA,
  pataDiantDir: MEDIDA,
  pataDiantEsq: MEDIDA,
  pataTrasDir: MEDIDA,
  pataTrasEsq: MEDIDA,
  comprimentoTotal: MEDIDA,
  comprimentoTibia: MEDIDA,
  distanciaOlhos: MEDIDA,
  distanciaFocinhoOlho: MEDIDA,
  circunferenciaCauda: MEDIDA,
  larguraParietalPosterior: MEDIDA,
  larguraParietalMedia: MEDIDA,
  larguraBaseCauda: MEDIDA,
  larguraAbdominal: MEDIDA,
  peso: { min: 0, max: 2000 }, // kg

  // jacarés: medidas em cm (planilha 2026 RJ)
  caudaCm: { min: 0, max: 500 }, // cm
  hmwCm: { min: 0, max: 100 }, // cm
  hseCm: { min: 0, max: 100 }, // cm
  htlCm: { min: 0, max: 100 }, // cm
} satisfies Record<string, Limite>;

export const LIMITES_CORRIDA = {
  ordem: { min: 1, max: 99 },
  temperatura: TEMPERATURA,
  desempenho: { min: 0, max: 1_000_000 },
} satisfies Record<string, Limite>;

const DIA_MS = 24 * 60 * 60 * 1000;
const DATA_MIN = Date.UTC(1900, 0, 1);
const DATA_MAX = Date.UTC(2200, 0, 1);

// NaN e Infinity também reprovam
export function dentroDoLimite(n: number, { min, max }: Limite) {
  return Number.isFinite(n) && n >= min && n <= max;
}

// folga de 1 dia para relógio/fuso diferente entre aparelho e servidor
export function capturaValida(ts: number) {
  return ts >= DATA_MIN && ts <= Date.now() + DIA_MS;
}

// A soltura é salva ao meio-dia, então no mesmo dia ela pode ficar até 12h
// antes da hora da captura; mais que isso já é um dia anterior.
export function solturaValida(soltura: number, captura: number) {
  return soltura >= captura - DIA_MS / 2 && soltura <= DATA_MAX;
}
