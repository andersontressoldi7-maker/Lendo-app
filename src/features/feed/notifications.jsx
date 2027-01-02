import { useEffect } from 'preact/hooks';
import { sb, q, me } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Avatar, run } from '../../ui/index.jsx';
import { useCursor, page, PERSON } from './data.js';
import { ago } from './PostCard.jsx';
import { More } from './lists.jsx';

const TEXT = { follow: 'começou a seguir você', like: 'curtiu sua publicação', reply: 'respondeu sua publicação', repost: 'repostou sua publicação', review: 'avaliou o seu livro' };
const query = () => sb.from('notifications').select(`*, actor:profiles!notifications_actor_id_fkey(${PERSON}), post:posts!notifications_post_id_fkey(content)`).eq('user_id', me.id);
const markRead = (ids) => ids.length && run(() => q(sb.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids)));

export function Notifications() {
  // As linhas guardam read_at como chegou, para destacar o que era novo ao abrir a tela.
  const list = useCursor(async (c) => {
    const rows = await q(page(query(), c));
    markRead(rows.filter((n) => !n.read_at).map((n) => n.id));
    return rows;
  }, []);

  useEffect(() => {
    const ch = sb.channel('notifications-' + crypto.randomUUID())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + me.id }, async ({ new: n }) => {
        const row = await run(() => q(query().eq('id', n.id).maybeSingle()));
        if (!row) return;
        list.update((items) => [row, ...items.filter((x) => x.id !== row.id)]);
        markRead([row.id]);
      }).subscribe();
    return () => { sb.removeChannel(ch); };
  }, []);

  return (
    <>
      <Header title="Notificações" />
      {list.items.map((n) => (
        <div key={n.id} class={'row fd-note' + (n.read_at ? '' : ' new')}>
          <Avatar user={n.actor} />
          <button class="fd-plain grow" onClick={() => go(n.publication_id ? '/obra/' + n.publication_id : n.post_id ? '/post/' + n.post_id : '/user/' + n.actor_id)}>
            <b>{n.actor?.display_name}</b> {TEXT[n.kind]} <span class="muted">· {ago(n.created_at)}</span>
            {n.post?.content && <span class="muted fd-preview">{n.post.content}</span>}
          </button>
        </div>
      ))}
      <More list={list} empty="Nada novo por aqui" hint="Curtidas, respostas, reposts e novos seguidores aparecem nesta tela." />
    </>
  );
}
