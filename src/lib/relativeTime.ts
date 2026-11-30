export function relativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (Number.isNaN(diffDays)) return "data inválida";
  if (diffDays < 0) return "data futura";
  if (diffDays === 0) return "hoje";
  if (diffDays === 1) return "ontem";
  return `há ${diffDays} dias`;
}
