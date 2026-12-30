import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q, friendly } from '../../lib/sb.js';

export const STATUS = [['reading', 'Lendo', 'Lendo'], ['want_to_read', 'Quero Ler', 'Quero Ler'], ['read', 'Lido', 'Lidos'], ['dnf', 'Abandonado', 'Abandonados']];
export const SHELF_IDEAS = ['Livros que me destruíram', 'Comprei pela capa e não li', 'Ressaca literária', 'Favoritos da vida'];

const pad = (n) => String(n).padStart(2, '0');
/** Data local do aparelho, AAAA-MM-DD. */
export const day = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const year = () => new Date().getFullYear();
export const percent = (ub) => (ub.book?.total_pages ? Math.min(100, Math.round((ub.current_page * 100) / ub.book.total_pages)) : null);

export const myBook = (bookId) => q(sb.from('user_books').select('*, book:books(*)').eq('user_id', me.id).eq('book_id', bookId).maybeSingle());

/** Grava (cria ou altera) o livro na minha estante. */
export const saveMyBook = (bookId, fields) =>
  q(sb.from('user_books').upsert({ user_id: me.id, book_id: bookId, updated_at: new Date().toISOString(), ...fields }, { onConflict: 'user_id,book_id' }));

/** Campos que mudam quando o status muda. `ub` é a linha atual (pode ser null). */
export function statusFields(status, ub, book, reason) {
  const f = { status, dnf_reason: status === 'dnf' ? reason || null : null };
  if (status === 'reading') {
    const again = ub?.status === 'read';
    f.started_at = again ? day() : ub?.started_at || day();
    f.finished_at = null;
    if (again) f.current_page = 0;
  }
  if (status === 'read') {
    f.finished_at = (ub?.status === 'read' && ub.finished_at) || day();
    if (book?.total_pages) f.current_page = book.total_pages;
  }
  if (status === 'want_to_read' || status === 'dnf') f.finished_at = null;
  return f;
}

/** Soma (ou corrige) páginas no registro de leitura de hoje. */
async function logPages(delta) {
  const today = day();
  const log = await q(sb.from('reading_log').select('pages,minutes').eq('user_id', me.id).eq('day', today).maybeSingle());
  // Correção que zera o dia (sem tempo de leitura) desmarca o dia no calendário.
  if (log && delta < 0 && log.pages + delta <= 0 && !log.minutes) {
    await q(sb.from('reading_log').delete().eq('user_id', me.id).eq('day', today));
  } else if (log || delta > 0) {
    await q(sb.from('reading_log').upsert({ user_id: me.id, day: today, pages: Math.max(0, (log?.pages || 0) + delta) }, { onConflict: 'user_id,day' }));
  }
}

/** Atualiza a página atual e soma a diferença no registro de leitura do dia. */
export async function updatePage(ub, page) {
  const delta = page - ub.current_page;
  if (!delta) return;
  await saveMyBook(ub.book_id, { status: ub.status, current_page: page });
  await logPages(delta);
}

/** Muda o status. Quem estava lendo e marca "Lido" soma no dia as páginas que faltavam. */
export async function changeStatus(status, ub, book, { reason, ...extra } = {}) {
  await saveMyBook(book.id, { ...statusFields(status, ub, book, reason), ...extra });
  const rest = status === 'read' && ub?.status === 'reading' ? (book.total_pages || 0) - ub.current_page : 0;
  if (rest > 0) await logPages(rest);
}

/** Usado pelo Feed no check-in: só avança a página de um livro que estou lendo. */
export async function syncPage(bookId, page) {
  const n = Number(page);
  if (!bookId || !Number.isInteger(n) || n <= 0) return;
  const ub = await myBook(bookId);
  if (ub?.status !== 'reading') return;
  const target = Math.min(n, ub.book?.total_pages || 20000);
  if (target > ub.current_page) await updatePage(ub, target);
}

/** Dias seguidos com registro, contando até hoje (ou até ontem, se hoje ainda não houve leitura). */
export async function streak() {
  const rows = await q(sb.from('reading_log').select('day').eq('user_id', me.id).lte('day', day()).order('day', { ascending: false }).limit(1000));
  const days = new Set(rows.map((r) => r.day));
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  if (!days.has(day(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(day(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** Quantidade de livros concluídos no ano. */
export async function readInYear(y) {
  const { count, error } = await sb.from('user_books').select('book_id', { count: 'exact', head: true })
    .eq('user_id', me.id).eq('status', 'read').gte('finished_at', `${y}-01-01`).lte('finished_at', `${y}-12-31`);
  if (error) throw new Error(friendly(error.message));
  return count || 0;
}

/** Lista paginada por cursor. `fetchPage(último)` devolve até SIZE itens depois do último. */
export const SIZE = 20;
export function usePages(fetchPage, deps) {
  const [state, set] = useState({ items: null, more: false, error: null, busy: false });
  const gen = useRef(0);
  const load = async (prev) => {
    const g = prev ? gen.current : ++gen.current;
    set((s) => ({ ...s, busy: true, error: null }));
    try {
      const rows = await fetchPage(prev?.[prev.length - 1]);
      if (g === gen.current) set({ items: [...(prev || []), ...rows], more: rows.length === SIZE, error: null, busy: false });
    } catch (e) {
      if (g === gen.current) set((s) => ({ ...s, error: e.message, busy: false }));
    }
  };
  useEffect(() => { load(); }, deps);
  return { ...state, next: () => !state.busy && load(state.items), reload: () => load() };
}
