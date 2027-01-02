import { fail } from '../../ui/validate.js';
import { useEffect, useState } from 'preact/hooks';
import { sb, q } from '../../lib/sb.js';
import { go, back } from '../../lib/router.js';
import { Header, Loading, Empty, Icon, toast, run } from '../../ui/index.jsx';
import { useCursor, fetchPost, fetchReplies, listOps, friendly } from './data.js';
import { PostCard } from './PostCard.jsx';
import { More } from './lists.jsx';

function ReplyForm({ parent, onSent }) {
  const [text, setText] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [pageNo, setPage] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return fail('#fd-reply', 'Escreva sua resposta antes de enviar.');
    const needsPage = spoiler && parent.book_id;
    if (needsPage && (pageNo === '' || +pageNo < 0 || !Number.isInteger(+pageNo) || (parent.book?.total_pages && +pageNo > parent.book.total_pages))) return fail('.fd-page', `Informe até qual página vai o spoiler (de 0 a ${parent.book?.total_pages || 20000}).`);
    setBusy(true);
    await run(async () => {
      try {
        const row = await q(sb.from('posts').insert({
          parent_post_id: parent.id, content: text.trim(), has_spoiler: spoiler,
          book_id: needsPage ? parent.book_id : null, page_number: needsPage ? +pageNo : null,
        }).select('id').single());
        setText(''); setSpoiler(false); setPage('');
        onSent(row.id);
      } catch (e2) {
        if (parent.group_id && /row-level security/i.test(e2.message)) throw new Error('Só membros do grupo, sem silêncio, podem responder.');
        throw new Error(friendly(e2.message));
      }
    });
    setBusy(false);
  };
  return (
    <form class="fd-reply fd-form" onSubmit={send}>
      <div class="row">
        <input id="fd-reply" placeholder="Escreva uma resposta" maxLength={2000} value={text} onInput={(e) => setText(e.target.value)} />
        <button class="btn" disabled={busy} aria-label="Responder"><Icon name="send" size={18} /></button>
      </div>
      <div class="row">
        <label class="check grow"><input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />Contém spoiler?</label>
        {spoiler && parent.book_id && <input class="fd-page" type="number" inputMode="numeric" min="0" placeholder="Até a pág." value={pageNo} onInput={(e) => setPage(e.target.value)} />}
      </div>
    </form>
  );
}

export function PostPage({ id }) {
  const main = useCursor(async (c) => (c ? [] : [await fetchPost(id)].filter(Boolean)), [id]);
  const replies = useCursor((c) => fetchReplies(id, c), [id]);
  const post = main.items[0];
  // Um repost aberto pela rota leva ao original.
  useEffect(() => { if (post?.repost_of) location.replace('#/post/' + post.repost_of); }, [post?.id]);
  const mainOps = listOps(main.update);
  const replyOps = listOps(replies.update);
  // O livro pode estar no post e nas respostas: atualiza os dois.
  const patchBook = (b, ub) => { mainOps.patchBook(b, ub); replyOps.patchBook(b, ub); };
  const removeReply = (test) => {
    const gone = replies.items.filter(test).length;
    replyOps.remove(test);
    if (gone) mainOps.patch(post.id, (p) => ({ replies_count: Math.max(0, p.replies_count - gone) }));
  };

  const onSent = async (newId) => {
    mainOps.patch(post.id, (p) => ({ replies_count: p.replies_count + 1 }));
    // Se ainda há páginas por carregar, a resposta nova aparece no fim, em "Carregar mais".
    if (replies.more) return toast('Resposta enviada');
    const row = await run(() => fetchPost(newId));
    if (row) replies.update((items) => [...items, row]);
  };

  return (
    <>
      <Header title="Conversa" />
      {!post ? (main.busy || main.error ? <Loading error={main.error} onRetry={main.loadMore} /> : <Empty title="Publicação indisponível">Ela pode ter sido apagada ou ser de um grupo fechado.</Empty>) : <>
        {post.parent_post_id && <button class="btn ghost small fd-parent" onClick={() => go('/post/' + post.parent_post_id)}>Ver publicação anterior</button>}
        <PostCard item={post} ops={{ ...mainOps, patchBook }} onDeleted={back} full />
        <ReplyForm parent={post} onSent={onSent} />
        <div class="fd-replies">
          {replies.items.map((r) => <PostCard key={r.id} item={r} reply ops={{ ...replyOps, patchBook, remove: removeReply }} />)}
          <More list={replies} empty="Sem respostas ainda" hint="Comece a conversa." />
        </div>
      </>}
    </>
  );
}
