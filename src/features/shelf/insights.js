// Contas sobre a leitura: ritmo, previsão e retrospectiva. Sem consultas, só cálculo.
import { day } from './data.js';
import { streaks } from './goals-data.js';

export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const comma = (n) => String(n).replace('.', ',');

/** Páginas por hora, só com os dias que têm página e tempo anotados. null se houver pouco dado. */
export function pace(rows) {
  const both = rows.filter((r) => r.pages > 0 && r.minutes > 0);
  const pages = both.reduce((s, r) => s + r.pages, 0), minutes = both.reduce((s, r) => s + r.minutes, 0);
  if (pages < 10 || minutes < 30) return null;
  const perHour = Math.round((pages * 60) / minutes);
  return perHour >= 5 && perHour <= 200 ? perHour : null;
}

export function duration(minutes) {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), rest = Math.round((m % 60) / 5) * 5;
  if (rest === 60) return `${h + 1} h`;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** Previsão para terminar. `log` é um Map dia -> linha de reading_log. */
export function forecast(ub, log) {
  const total = ub.book.total_pages;
  if (!total) return null;
  const left = total - ub.current_page;
  if (left <= 0) return 'Falta só marcar como lido.';
  let sum = 0;
  const d = new Date(); d.setHours(12, 0, 0, 0);
  for (let i = 0; i < 14; i++) { sum += log.get(day(d))?.pages || 0; d.setDate(d.getDate() - 1); }
  const days = sum ? Math.ceil(left / (sum / 14)) : 0;
  const speed = pace([...log.values()]);
  return [
    `Faltam ${left} páginas.`,
    days && `No seu ritmo, termina em ${days} ${days === 1 ? 'dia' : 'dias'}.`,
    speed && `São cerca de ${duration((left * 60) / speed)} de leitura (${speed} pág. por hora).`,
  ].filter(Boolean).join(' ');
}

/** Resumo de um período: livros terminados + dias de leitura. `month` de 1 a 12, ou 0 para o ano todo. */
export function summarize(allBooks, allLog, month) {
  const inMonth = (date) => !month || Number(date.slice(5, 7)) === month;
  const books = allBooks.filter((ub) => inMonth(ub.finished_at));
  const log = allLog.filter((r) => inMonth(r.day));
  const sum = (list, f) => list.reduce((s, x) => s + (f(x) || 0), 0);
  const sized = books.filter((ub) => ub.book.total_pages).sort((a, b) => a.book.total_pages - b.book.total_pages);
  const rated = books.filter((ub) => Number(ub.rating) > 0);
  // Melhores primeiro (nota, depois o mais recente): é a ordem das capas na imagem.
  const best = [...books].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || b.finished_at.localeCompare(a.finished_at));
  const authors = new Map();
  for (const ub of books) if (ub.book.author) authors.set(ub.book.author, (authors.get(ub.book.author) || 0) + 1);
  const author = [...authors].sort((a, b) => b[1] - a[1])[0];
  const moods = new Map();
  for (const ub of books) for (const t of ub.mood_tags || []) moods.set(t, (moods.get(t) || 0) + 1);
  const months = MONTHS.map((name, i) => ({
    name,
    books: books.filter((ub) => Number(ub.finished_at.slice(5, 7)) === i + 1).length,
    pages: sum(log.filter((r) => Number(r.day.slice(5, 7)) === i + 1), (r) => r.pages),
  }));
  const top = [...months].sort((a, b) => b.pages - a.pages || b.books - a.books)[0];
  return {
    books: best,
    pages: sum(log, (r) => r.pages),
    minutes: sum(log, (r) => r.minutes),
    days: log.length,
    streak: streaks(log.map((r) => r.day)).best,
    average: rated.length ? Math.round((sum(rated, (ub) => Number(ub.rating)) / rated.length) * 10) / 10 : null,
    favorite: rated.length ? best[0] : null,
    longest: sized.length > 1 ? sized[sized.length - 1] : null,
    shortest: sized.length > 1 ? sized[0] : null,
    author: author && author[1] > 1 ? { name: author[0], count: author[1] } : null,
    moods: [...moods].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t),
    months,
    topMonth: !month && (top.pages || top.books) ? top : null,
  };
}
