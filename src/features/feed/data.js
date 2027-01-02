// Consultas do feed: paginação por cursor (created_at, id) e dados que cada card precisa.
import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, q, me } from '../../lib/sb.js';

export const SIZE = 20;
export const PERSON = 'id,username,display_name,avatar_url';
const POST = `*, grp:groups!posts_group_id_fkey(is_closed,allow_cross_post), author:profiles!posts_user_id_fkey(${PERSON}), book:books!posts_book_id_fkey(*),
  options:poll_options!poll_options_post_id_fkey(id,label,book_id,book:books!poll_options_book_id_fkey(id,title,cover_url))`;

/** Filtra o que vem depois do cursor e ordena. `key` desempata linhas com o mesmo created_at. */
export function page(query, cursor, { key = 'id', asc = false, size = SIZE } = {}) {
  if (cursor) {
    const op = asc ? 'gt' : 'lt';
    const at = `"${cursor.created_at}"`;
    query = query.or(`created_at.${op}.${at},and(created_at.eq.${at},${key}.${op}.${cursor[key]})`);
  }
  return query.order('created_at', { ascending: asc }).order(key, { ascending: asc }).limit(size);
}

// Listas guardadas por entrada do histórico: ao voltar, a tela reaparece como estava.
const kept = new Map();
export const forget = () => kept.clear();
function entryKey(name) {
  let id = history.state?.fdk;
  if (!id) {
    id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    history.replaceState({ ...history.state, fdk: id }, '');
  }
  return `${me.id}:${id}:${name}`;
}

/** Como useState, mas o valor volta junto quando se retorna à tela. */
export function useKept(name, initial) {
  const [key] = useState(() => entryKey(name));
  const [value, set] = useState(() => kept.get(key) ?? initial);
  return [value, (v) => { kept.set(key, v); set(v); }];
}

/**
 * Lista paginada. `fetchPage(cursor)` devolve as linhas; o cursor é a última linha recebida.
 * `keep` (nome) guarda a lista e a rolagem; `refresh(items)` atualiza o que foi restaurado.
 */
export function useCursor(fetchPage, deps, { keep, refresh } = {}) {
  const [state, set] = useState({ items: [], busy: true, more: false });
  const run = useRef(0);
  const cursor = useRef(null);
  const key = useRef(null);
  const y = useRef(0);
  async function load(reset) {
    if (reset) { run.current++; cursor.current = null; }
    const mine = run.current;
    set((s) => ({ ...s, items: reset ? [] : s.items, key: key.current, busy: true, error: null }));
    try {
      const rows = await fetchPage(cursor.current);
      if (mine !== run.current) return;
      if (rows.length) cursor.current = rows[rows.length - 1];
      set((s) => ({ ...s, items: [...s.items, ...rows], busy: false, more: rows.length === SIZE }));
    } catch (e) {
      if (mine === run.current) set((s) => ({ ...s, busy: false, error: e.message }));
    }
  }
  useEffect(() => {
    key.current = keep ? entryKey(keep) : null;
    const saved = key.current && kept.get(key.current);
    y.current = saved?.y || 0;
    if (saved) {
      const mine = ++run.current;
      cursor.current = saved.cursor;
      set({ key: key.current, items: saved.items, more: saved.more, busy: false });
      requestAnimationFrame(() => requestAnimationFrame(() => mine === run.current && scrollTo(0, saved.y)));
      // Curtidas, respostas e exclusões feitas em outra tela.
      const old = new Set(saved.items.map((x) => x.id));
      refresh?.(saved.items).then((fresh) => {
        if (mine !== run.current) return;
        const byId = new Map(fresh.map((x) => [x.id, x]));
        set((s) => ({ ...s, items: s.items.flatMap((x) => (!old.has(x.id) ? [x] : byId.has(x.id) ? [byId.get(x.id)] : [])) }));
      }, () => { /* sem internet: fica o que já estava na tela */ });
    } else load(true);
    const hash = location.hash;
    const onScroll = () => {
      if (location.hash !== hash) return;
      y.current = scrollY;
      const entry = kept.get(key.current);
      if (entry) entry.y = scrollY;
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => { run.current++; removeEventListener('scroll', onScroll); };
  }, deps);
  useEffect(() => {
    if (state.key && !state.busy && !state.error) kept.set(state.key, { items: state.items, more: state.more, cursor: cursor.current, y: y.current });
  }, [state]);
  return { ...state, loadMore: () => load(false), update: (fn) => set((s) => ({ ...s, items: fn(s.items) })) };
}

const count = async (query) => {
  const { count: n, error } = await query;
  if (error) throw new Error(error.message);
  return n || 0;
};

/** Acrescenta a cada post: original (repost), curtida, repost, minha estante, nota média e votos. */
export async function hydrate(rows) {
  if (!rows.length) return rows;
  const wanted = rows.map((p) => p.repost_of).filter(Boolean);
  const originals = wanted.length ? await q(sb.from('posts').select(POST).in('id', wanted)) : [];
  const all = [...rows, ...originals];
  const ids = all.map((p) => p.id);
  const bookIds = [...new Set(all.map((p) => p.book_id).filter(Boolean))];
  const polls = all.filter((p) => p.type === 'poll');
  const [likes, reposts, shelf, ratings, myVotes, tallies, saves] = await Promise.all([
    q(sb.from('post_likes').select('post_id').eq('user_id', me.id).in('post_id', ids)),
    q(sb.from('posts').select('repost_of').eq('user_id', me.id).in('repost_of', ids)),
    bookIds.length ? q(sb.from('user_books').select('book_id,status,current_page').eq('user_id', me.id).in('book_id', bookIds)) : [],
    bookIds.length ? q(sb.from('user_books').select('book_id,rating').in('book_id', bookIds).not('rating', 'is', null)) : [],
    polls.length ? q(sb.from('poll_votes').select('post_id,option_id').eq('user_id', me.id).in('post_id', polls.map((p) => p.id))) : [],
    Promise.all(polls.flatMap((p) => p.options.map(async (o) => [o.id, await count(sb.from('poll_votes').select('*', { count: 'exact', head: true }).eq('option_id', o.id))]))),
    q(sb.from('post_saves').select('post_id').in('post_id', ids)),
  ]);
  const votes = Object.fromEntries(tallies);
  const avg = (id) => {
    const r = ratings.filter((x) => x.book_id === id);
    return r.length ? r.reduce((s, x) => s + Number(x.rating), 0) / r.length : null;
  };
  const enrich = (p) => ({
    ...p,
    liked: likes.some((l) => l.post_id === p.id),
    saved: saves.some((x) => x.post_id === p.id),
    reposted: reposts.some((r) => r.repost_of === p.id),
    ub: shelf.find((u) => u.book_id === p.book_id) || null,
    rating: avg(p.book_id),
    myVote: myVotes.find((v) => v.post_id === p.id)?.option_id || null,
    options: (p.options || []).slice().sort((a, b) => a.id - b.id).map((o) => ({ ...o, votes: votes[o.id] || 0 })),
  });
  const done = originals.map(enrich);
  return rows.map((p) => ({ ...enrich(p), original: p.repost_of ? done.find((o) => o.id === p.repost_of) || null : null }));
}

/** Recarrega os posts que já estavam na tela. */
export async function refreshPosts(items) {
  const rows = [];
  for (let i = 0; i < items.length; i += 100) rows.push(...await q(sb.from('posts').select(POST).in('id', items.slice(i, i + 100).map((p) => p.id))));
  return hydrate(rows);
}

export const onlyPublic = (query) => query.or('group_id.is.null,share_globally.eq.true');

/** Uma página de posts (sem respostas) para o filtro pedido. */
export async function fetchPosts({ groupId, userId, bookId, following, top, type, official }, cursor) {
  // "Seguindo": junta autor -> follows no próprio banco, sem mandar a lista de seguidos na URL.
  const select = following
    ? POST.replace(`author:profiles!posts_user_id_fkey(${PERSON})`, `author:profiles!posts_user_id_fkey!inner(${PERSON}, f:follows!follows_following_id_fkey!inner(follower_id))`)
    : POST;
  let query = sb.from('posts').select(select).is('parent_post_id', null);
  if (following) query = query.eq('author.f.follower_id', me.id);
  if (groupId) query = query.eq('group_id', groupId);
  if (userId) query = query.eq('user_id', userId);
  if (bookId) query = query.eq('book_id', bookId);
  if (type) query = query.eq('type', type);
  if (official) query = query.eq('official', true);
  if (!groupId && !userId) query = onlyPublic(query);
  if (!following) return hydrate(await q(top ? byHot(query, cursor) : page(query, cursor)));
  // Os posts oficiais entram no "Seguindo" de todos, na ordem da data. Bloqueios: o banco já filtra.
  let extra = sb.from('posts').select(POST).eq('official', true).is('parent_post_id', null);
  if (type) extra = extra.eq('type', type);
  const [mine, app] = await Promise.all([q(page(query, cursor)), q(page(extra, cursor))]);
  const rows = [...new Map([...mine, ...app].map((p) => [p.id, p])).values()]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id);
  return hydrate(rows.slice(0, SIZE));
}

// Explorar: relevância (coluna `hot` do banco), que soma novidade e engajamento.
function byHot(query, cursor) {
  if (cursor) query = query.or(`hot.lt.${cursor.hot},and(hot.eq.${cursor.hot},id.lt.${cursor.id})`);
  return query.order('hot', { ascending: false }).order('id', { ascending: false }).limit(SIZE);
}

export const fetchReplies = async (postId, cursor) =>
  hydrate(await q(page(sb.from('posts').select(POST).eq('parent_post_id', postId), cursor, { asc: true })));

export const fetchPost = async (id) => {
  const row = await q(sb.from('posts').select(POST).eq('id', id).maybeSingle());
  return row ? (await hydrate([row]))[0] : null;
};

/** Operações sobre uma lista de posts já carregada. */
export const listOps = (update) => ({
  patch: (id, changes) => update((items) => items.map((p) =>
    p.id === id ? { ...p, ...changes(p) } : p.original?.id === id ? { ...p, original: { ...p.original, ...changes(p.original) } } : p)),
  patchBook: (bookId, ub) => update((items) => items.map((p) => ({
    ...p,
    ...(p.book_id === bookId && { ub }),
    ...(p.original?.book_id === bookId && { original: { ...p.original, ub } }),
  }))),
  remove: (test) => update((items) => items.filter((p) => !test(p))),
});

/** Apaga o arquivo do bucket `media` a partir da URL pública (só funciona para os meus). */
export async function removeMedia(url) {
  const path = url?.split('/object/public/media/')[1];
  if (path?.startsWith(me.id + '/')) await sb.storage.from('media').remove([path]);
}

export const friendly = (m) => /row-level security/i.test(m) ? 'Você não tem permissão para publicar aqui.' : m;

/** Publicações favoritadas por mim, da mais recente para a mais antiga. */
export async function fetchSaved(cursor) {
  const marks = await q(page(sb.from('post_saves').select('created_at,post_id'), cursor && { created_at: cursor.saved_at, post_id: cursor.id }, { key: 'post_id' }));
  if (!marks.length) return [];
  const rows = await hydrate(await q(sb.from('posts').select(POST).in('id', marks.map((m) => m.post_id))));
  return marks.flatMap((m) => rows.filter((p) => p.id === m.post_id).map((p) => ({ ...p, saved_at: m.created_at })));
}
