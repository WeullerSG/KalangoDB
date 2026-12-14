const plural = (n: number, um: string, varios: string) =>
  `${n} ${n === 1 ? um : varios}`;

const DIA_MS = 24 * 60 * 60 * 1000;

// data + n meses; dia 31 vira o último dia do mês quando ele não existe
function somarMeses(data: Date, meses: number) {
  const alvo = new Date(data.getFullYear(), data.getMonth() + meses, 1);
  const ultimoDia = new Date(
    alvo.getFullYear(),
    alvo.getMonth() + 1,
    0,
  ).getDate();
  alvo.setDate(Math.min(data.getDate(), ultimoDia));
  return alvo;
}

// Tempo desde a captura em anos, meses e dias de calendário:
// "há 20 anos, 7 meses e 3 dias", "há 1 mês", "hoje".
export function tempoDesde(timestamp: number, agora = Date.now()): string {
  const d = new Date(timestamp);
  const a = new Date(agora);
  if (Number.isNaN(d.getTime())) return "data inválida";
  // só a data conta, não a hora
  const inicio = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const fim = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  if (inicio > fim) return "data futura";

  let totalMeses =
    (fim.getFullYear() - inicio.getFullYear()) * 12 +
    (fim.getMonth() - inicio.getMonth());
  if (somarMeses(inicio, totalMeses) > fim) totalMeses--;
  // Math.round: horário de verão pode deixar o dia com 23 ou 25 horas
  const dias = Math.round(
    (fim.getTime() - somarMeses(inicio, totalMeses).getTime()) / DIA_MS,
  );
  const anos = Math.floor(totalMeses / 12);
  const meses = totalMeses % 12;

  const partes = [
    anos ? plural(anos, "ano", "anos") : "",
    meses ? plural(meses, "mês", "meses") : "",
    dias ? plural(dias, "dia", "dias") : "",
  ].filter(Boolean);

  if (partes.length === 0) return "hoje";
  const texto =
    partes.length === 1
      ? partes[0]
      : `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}`;
  return `há ${texto}`;
}
