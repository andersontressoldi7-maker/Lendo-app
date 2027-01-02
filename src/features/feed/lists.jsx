import { Loading, Empty } from '../../ui/index.jsx';
import { useCursor, fetchPosts, fetchSaved, refreshPosts, listOps } from './data.js';
import { PostCard } from './PostCard.jsx';

/** Rodapé comum: carregando, erro, vazio e "Carregar mais". */
export function More({ list, empty, hint }) {
  if (list.busy) return <Loading />;
  if (list.error) return <div class="center"><p class="muted">{list.error}</p><button class="btn ghost small" onClick={list.loadMore}>Tentar de novo</button></div>;
  if (!list.items.length && !list.more && empty) return <Empty title={empty}>{hint}</Empty>;
  return list.more ? <div class="center"><button class="btn ghost" onClick={list.loadMore}>Carregar mais</button></div> : null;
}

/** `insert` entra depois do terceiro post (ou no fim, se houver menos); `promo`, depois do oitavo. */
export function Posts({ filter, empty = 'Nenhuma publicação ainda', hint, insert, promo }) {
  const list = useCursor((c) => fetchPosts(filter, c), [filter.groupId, filter.userId, filter.bookId, filter.following, filter.top, filter.type], {
    keep: `posts:${filter.groupId || ''}:${filter.userId || ''}:${filter.bookId || ''}:${filter.following ? 1 : 0}:${filter.top ? 1 : 0}:${filter.type || ''}`,
    refresh: refreshPosts,
  });
  const ops = listOps(list.update);
  return (
    <div>
      {list.items.slice(0, 3).map((p) => <PostCard key={p.id} item={p} ops={ops} />)}
      {!list.busy && insert}
      {list.items.slice(3, 8).map((p) => <PostCard key={p.id} item={p} ops={ops} />)}
      {list.items.length > 8 && promo}
      {list.items.slice(8).map((p) => <PostCard key={p.id} item={p} ops={ops} />)}
      <More list={list} empty={empty} hint={hint} />
    </div>
  );
}

export function Saved() {
  const list = useCursor(fetchSaved, []);
  const ops = listOps(list.update);
  return (
    <>
      {list.items.map((p) => <PostCard key={p.id} item={p} ops={ops} />)}
      <More list={list} empty="Nada salvo ainda" hint="Toque no marcador de uma publicação para guardar aqui." />
    </>
  );
}
