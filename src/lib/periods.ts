export const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const TERMS_PER_YEAR = 24;

export function termLabel(term: number): string {
  const monthIndex = Math.min(11, Math.floor((term - 1) / 2));
  const half = term % 2 === 1 ? "1ª" : "2ª";
  return `${half} quincena de ${MONTHS[monthIndex]}`;
}

function lastDayOfMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function termRange(
  term: number,
  year: number,
): { start: string; end: string } {
  const monthIndex = Math.min(11, Math.floor((term - 1) / 2));
  const first = term % 2 === 1;
  const start = first
    ? `${year}-${String(monthIndex + 1).padStart(2, "0")}-01`
    : `${year}-${String(monthIndex + 1).padStart(2, "0")}-16`;
  const endDay = first ? 15 : lastDayOfMonth(year, monthIndex);
  const end = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;
  return { start, end };
}

export function currentTerm(date = new Date()): { year: number; term: number } {
  const year = date.getFullYear();
  const monthIndex = date.getMonth();
  const day = date.getDate();
  const term = monthIndex * 2 + (day <= 15 ? 1 : 2);
  return { year, term };
}

export function termShortLabel(term: number, year: number): string {
  const monthIndex = Math.min(11, Math.floor((term - 1) / 2));
  const half = term % 2 === 1 ? "Q1" : "Q2";
  return `${half} ${MONTHS[monthIndex].slice(0, 3)} ${String(year).slice(2)}`;
}
