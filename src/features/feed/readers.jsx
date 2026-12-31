// Aba Seguindo: o que quem eu sigo está lendo e, para quem segue pouca gente, leitores para seguir.
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Avatar, Cover, useAsync, run } from '../../ui/index.jsx';
import { PERSON, forget, onlyPublic } from './data.js';

const PROFILE = `profile:profiles!user_books_user_id_fkey(${PERSON})`;
const followed = async () => (await q(sb.from('follows').select('following_id').eq('follower_id', me.id).limit(200))).map((f) => f.following_id);

export function ReadingNow() {
  const [rows] = useAsync(async () => {
    const ids = await followed();
    if (!ids.length) return [];
    return q(sb.from('user_books').select(`user_id,book_id,current_page,book:books(*),${PROFILE}`)
      .eq('status', 'reading').in('user_id', ids).order('updated_at', { ascending: false }).limit(20));
  }, []);
  if (!rows?.length) return null;
  return (
    <section class="fd-now">
      <h2>Lendo agora</h2>
      <div class="fd-now-row">
        {rows.filter((r) => r.book && r.profile).map((r) => (
          <button type="button" class="fd-now-item" key={r.user_id + ':' + r.book_id} onClick={() => go('/book/' + r.book_id)}>
            <span class="fd-now-cover"><Cover book={r.book} width={80} /><Avatar user={r.profile} size={30} /></span>
            <b>{r.profile.display_name}</b>
            <span class="muted">{r.book.title}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Primeiro quem tem livros em comum comigo; completa com quem publicou há pouco. */
async function suggest() {
  const ids = await followed();
  if (ids.length >= 3) return [];
  const skip = new Set([me.id, ...ids]);
  const found = new Map();
  const mine = (await q(sb.from('user_books').select('book_id').eq('user_id', me.id).order('updated_at', { ascending: false }).limit(50))).map((b) => b.book_id);
  if (mine.length) {
    const rows = await q(sb.from('user_books').select(`user_id,${PROFILE}`).in('book_id', mine).neq('user_id', me.id).order('updated_at', { ascending: false }).limit(200));
    for (const r of rows) {
      if (skip.has(r.user_id) || !r.profile) continue;
      const item = found.get(r.user_id) || { user: r.profile, common: 0 };
      item.common++;
      found.set(r.user_id, item);
    }
  }
  const list = [...found.values()].sort((a, b) => b.common - a.common);
  if (list.length < 3) {
    const posts = await q(onlyPublic(sb.from('posts').select(`user_id,author:profiles!posts_user_id_fkey(${PERSON})`).is('parent_post_id', null))
      .order('created_at', { ascending: false }).limit(50));
    for (const p of posts) {
      if (skip.has(p.user_id) || found.has(p.user_id) || !p.author) continue;
      found.set(p.user_id, {});
      list.push({ user: p.author, common: 0 });
    }
  }
  return list.slice(0, 3);
}

export function Suggestions() {
  const [list] = useAsync(suggest, []);
  const [done, setDone] = useState({});
  if (!list?.length) return null;
  const follow = (id) => run(async () => {
    setDone((d) => ({ ...d, [id]: true }));
    try { await q(sb.from('follows').insert({ following_id: id })); forget(); }
    catch (e) { setDone((d) => ({ ...d, [id]: false })); throw e; }
  });
  return (
    <section class="fd-people">
      <h2>Leitores para seguir</h2>
      {list.map(({ user, common }) => (
        <div class="fd-person" key={user.id}>
          <Avatar user={user} />
          <button type="button" class="fd-plain grow" onClick={() => go('/user/' + user.id)}>
            <b>{user.display_name}</b>
            <span class="muted">{common ? `${common} ${common === 1 ? 'livro' : 'livros'} em comum` : '@' + user.username}</span>
          </button>
          <button type="button" class={'btn small' + (done[user.id] ? ' ghost' : '')} disabled={done[user.id]} onClick={() => follow(user.id)}>{done[user.id] ? 'Seguindo' : 'Seguir'}</button>
        </div>
      ))}
    </section>
  );
}
