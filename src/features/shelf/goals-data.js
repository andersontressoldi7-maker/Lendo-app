// Metas e calendário de leitura.
import { sb, me, q } from '../../lib/sb.js';
import { day } from './data.js';

export const DEFAULTS = { daily_pages: 20, daily_minutes: 15, monthly_books: 1, yearly_books: 12 };

/** Metas do usuário; na primeira vez, grava as sugeridas para ele poder editar. */
export async function loadGoals(y) {
  const prefsOf = () => q(sb.from('reading_prefs').select('*').eq('user_id', me.id).maybeSingle());
  const yearOf = () => q(sb.from('reading_goals').select('*').eq('user_id', me.id).eq('year', y).maybeSingle());
  let [prefs, goal] = await Promise.all([prefsOf(), yearOf()]);
  if (!prefs) {
    await q(sb.from('reading_prefs').upsert({ user_id: me.id }, { onConflict: 'user_id', ignoreDuplicates: true }));
    prefs = await prefsOf();
  }
  if (!goal) {
    await q(sb.from('reading_goals').upsert({ user_id: me.id, year: y, target_books: DEFAULTS.yearly_books }, { onConflict: 'user_id,year', ignoreDuplicates: true }));
    goal = await yearOf();
  }
  return { ...DEFAULTS, ...prefs, yearly_books: goal?.target_books ?? DEFAULTS.yearly_books };
}

export async function saveGoals(y, { daily_pages, daily_minutes, monthly_books, yearly_books, reminder_hour }) {
  await q(sb.from('reading_prefs').upsert({ user_id: me.id, daily_pages, daily_minutes, monthly_books, reminder_hour }, { onConflict: 'user_id' }));
  await q(sb.from('reading_goals').upsert({ user_id: me.id, year: y, target_books: yearly_books }, { onConflict: 'user_id,year' }));
}

/** Marca (ou desmarca, com read=false) um dia de leitura. */
export async function setDay(date, { read, pages = 0, minutes = 0 }) {
  if (!read) return q(sb.from('reading_log').delete().eq('user_id', me.id).eq('day', date));
  return q(sb.from('reading_log').upsert({ user_id: me.id, day: date, pages, minutes }, { onConflict: 'user_id,day' }));
}

/** Marca hoje no calendário sem mexer nas páginas e minutos que já existirem. */
export async function markToday() {
  await q(sb.from('reading_log').upsert({ user_id: me.id, day: day(), pages: 0, minutes: 0 }, { onConflict: 'user_id,day', ignoreDuplicates: true }));
}

/** Soma o tempo lido no dia de hoje. */
export async function addMinutes(minutes) {
  const date = day();
  const log = await q(sb.from('reading_log').select('minutes').eq('user_id', me.id).eq('day', date).maybeSingle());
  await q(sb.from('reading_log').upsert({ user_id: me.id, day: date, minutes: Math.min(1440, (log?.minutes || 0) + minutes) }, { onConflict: 'user_id,day' }));
}

/** Sequência atual e recorde. Um dia sem ler não zera (no máximo uma folga a cada 7 dias). */
export function streaks(dates) {
  const n = (s) => Math.round(Date.parse(s + 'T12:00:00Z') / 86400000);
  const all = [...new Set(dates)].map(n).sort((a, b) => a - b);
  let best = 0, run = 0, rest = -Infinity;
  for (let i = 0; i < all.length; i++) {
    const gap = i ? all[i] - all[i - 1] : 0;
    if (gap === 1) run++;
    else if (gap === 2 && all[i] - 1 - rest >= 7) { run++; rest = all[i] - 1; }
    else { run = 1; rest = -Infinity; }
    best = Math.max(best, run);
  }
  const today = n(day()), idle = today - all[all.length - 1];
  return { best, current: idle <= 1 || (idle === 2 && today - 1 - rest >= 7) ? run : 0 };
}
