const fmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtShort = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

export const parseISO = (iso: string) => new Date(iso + "T00:00:00Z");
export const formatDate = (iso: string | null | undefined) => (iso ? fmt.format(parseISO(iso)) : "Date non confirmée");
export const formatDateShort = (iso: string | null | undefined) => (iso ? fmtShort.format(parseISO(iso)) : "Date non confirmée");
export const year = (iso: string | null | undefined) => (iso ? iso.slice(0, 4) : null);

export function daysFromToday(iso: string) {
  const today = new Date().toISOString().slice(0, 10);
  return Math.round((parseISO(iso).getTime() - parseISO(today).getTime()) / 864e5);
}

export function relativeDay(iso: string | null | undefined) {
  if (!iso) return "Date non confirmée";
  const d = daysFromToday(iso);
  if (d === 0) return "Aujourd'hui";
  if (d === 1) return "Demain";
  if (d === -1) return "Hier";
  if (d > 1 && d < 7) return `Dans ${d} jours`;
  if (d < -1 && d > -7) return `Il y a ${-d} jours`;
  return formatDateShort(iso);
}

export const rating = (v: number | null | undefined) => (v == null ? null : v.toFixed(1).replace(".", ","));
