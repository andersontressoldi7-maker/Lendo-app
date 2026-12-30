const sameDay = (a, b) => a.toDateString() === b.toDateString();
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d; };

export const hour = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function dayLabel(iso) {
  const d = new Date(iso), now = new Date();
  if (sameDay(d, now)) return 'Hoje';
  if (sameDay(d, yesterday())) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
}

/** Na lista de conversas: hora se for de hoje, "Ontem" ou a data curta. */
export function shortWhen(iso) {
  const d = new Date(iso);
  if (sameDay(d, new Date())) return hour(iso);
  if (sameDay(d, yesterday())) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}
