import { OwnerTag } from '../../ui/owner.jsx';
import { ReportSheet } from '../../ui/report.jsx';
import { fail } from '../../ui/validate.js';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { sb, q, me } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { shareText } from '../../lib/share.js';
import { Icon, Avatar, Cover, Sheet, confirmar, toast, run, logo } from '../../ui/index.jsx';
import { removeMedia, friendly, forget } from './data.js';
import { OfficialByline, OFFICIAL } from './official.jsx';
import { AiTag } from '../write/Ai.jsx';
import '../write/write.css';

export function ago(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'agora';
  if (s < 3600) return Math.floor(s / 60) + ' min';
  if (s < 86400) return Math.floor(s / 3600) + ' h';
  if (s < 604800) return Math.floor(s / 86400) + ' d';
  return new Date(iso).toLocaleDateString('pt-BR');
}
const LABEL = { reaction: 'Lendo', quote: 'Citação', review: 'Resenha', milestone: 'Marco', poll: 'Enquete', author: 'Autor novo' };

export function isHidden(p) {
  if (!p.has_spoiler || p.user_id === me.id) return false;
  if (p.ub?.status === 'read') return false;
  return !(p.ub?.status === 'reading' && p.page_number != null && p.ub.current_page >= p.page_number);
}
const spoilerText = (p) => {
  const where = [p.page_number != null && `Pág. ${p.page_number}`, p.book && `de '${p.book.title}'`].filter(Boolean).join(' ');
  return `⚠️ Spoiler${where ? ': ' + where : ''} • Toque para ver`;
};

export async function block(user) {
  if (!(await confirmar(`Bloquear @${user.username}? Vocês deixam de se ver e de se seguir.`, 'Bloquear'))) return false;
  return run(async () => { await q(sb.from('blocks').insert({ blocked_id: user.id })); forget(); toast('Usuário bloqueado'); return true; });
}

function Menu({ post, ops, onDeleted, onClose }) {
  const [reason, setReason] = useState(null);
  const [draft, setDraft] = useState(null);
  const save = (e) => {
    e.preventDefault();
    const content = draft.content.trim();
    const max = post.book?.total_pages || 20000;
    const needsPage = draft.has_spoiler && post.book_id;
    if (!content && !post.media_url) return fail('.fd-edit', 'Escreva algo antes de salvar.');
    if (needsPage && (draft.page === '' || !Number.isInteger(+draft.page) || +draft.page < 0 || +draft.page > max)) return fail('.fd-edit-page', `Informe até qual página vai o spoiler (de 0 a ${max}).`);
    run(async () => {
      const changes = { content, has_spoiler: draft.has_spoiler, page_number: draft.page === '' ? null : +draft.page };
      const row = await q(sb.from('posts').update(changes).eq('id', post.id).select('content,has_spoiler,page_number,edited_at').single());
      ops.patch(post.id, () => row);
      toast('Publicação atualizada');
      onClose();
    });
  };
  const mine = post.user_id === me.id;
  // A moderação do grupo pode apagar publicações dos membros (regra do banco).
  const [mod, setMod] = useState(false);
  useEffect(() => {
    if (mine || !post.group_id) return;
    sb.from('group_members').select('role').eq('group_id', post.group_id).eq('user_id', me.id).maybeSingle()
      .then(({ data }) => setMod(data?.role === 'admin' || data?.role === 'moderator'));
  }, []);
  const del = async () => {
    onClose();
    if (!(await confirmar('Apagar esta publicação?', 'Apagar'))) return;
    run(async () => {
      const gone = await q(sb.from('posts').delete().eq('id', post.id).select('id'));
      if (!gone.length) throw new Error('Não foi possível apagar.');
      await removeMedia(post.media_url);
      ops.remove((p) => p.id === post.id || p.repost_of === post.id);
      onDeleted?.(post);
    });
  };
  if (reason !== null) return <ReportSheet title="Denunciar publicação" target={{ post_id: post.id }} onClose={onClose} />;
  return (
    <Sheet title={draft ? 'Editar publicação' : 'Publicação'} onClose={onClose}>
      {draft ? (
        <form class="fd-form" onSubmit={save}>
          <textarea class="fd-edit" aria-label="Texto" maxLength={2000} value={draft.content} onInput={(e) => setDraft({ ...draft, content: e.target.value })} />
          <label class="check"><input type="checkbox" checked={draft.has_spoiler} onChange={(e) => setDraft({ ...draft, has_spoiler: e.target.checked })} />Contém spoiler?</label>
          {draft.has_spoiler && post.book_id && <label class="field">Spoiler até a página<input class="fd-edit-page" type="number" inputMode="numeric" min="0" value={draft.page} onInput={(e) => setDraft({ ...draft, page: e.target.value })} /></label>}
          <button class="btn">Salvar alterações</button>
        </form>
      ) : mine ? <>
        {!post.repost_of && <button class="btn ghost" onClick={() => setDraft({ content: post.content || '', has_spoiler: !!post.has_spoiler, page: post.page_number ?? '' })}><Icon name="edit" size={18} />Editar publicação</button>}
        <button class="btn danger" onClick={del}>Apagar publicação</button>
      </> : <>
        <button class="btn ghost" onClick={() => setReason('')}>Denunciar</button>
        <button class="btn ghost" onClick={async () => {
          onClose();
          if (await block(post.author)) { ops.remove((p) => p.user_id === post.user_id || p.original?.user_id === post.user_id); onDeleted?.(post); }
        }}>Bloquear @{post.author?.username}</button>
        {mod && <button class="btn danger" onClick={del}>Apagar publicação (moderação)</button>}
      </>}
    </Sheet>
  );
}

function Poll({ post, ops }) {
  const [busy, setBusy] = useState(false);
  const total = post.options.reduce((s, o) => s + o.votes, 0);
  const vote = async (id) => {
    if (busy || post.myVote === id) return;
    setBusy(true);
    await run(async () => {
      await q(sb.from('poll_votes').upsert({ post_id: post.id, option_id: id, user_id: me.id }, { onConflict: 'post_id,user_id' }));
      ops.patch(post.id, (p) => ({ myVote: id, options: p.options.map((o) => ({ ...o, votes: o.votes + (o.id === id ? 1 : o.id === p.myVote ? -1 : 0) })) }));
    });
    setBusy(false);
  };
  return (
    <div class="fd-poll">
      {post.options.map((o) => {
        const pct = total ? Math.round((o.votes * 100) / total) : 0;
        return (
          <button key={o.id} class={post.myVote === o.id ? 'on' : ''} disabled={busy} onClick={() => vote(o.id)} aria-pressed={post.myVote === o.id}>
            {post.myVote && <i style={{ width: pct + '%' }} />}
            {o.book && <Cover book={o.book} width={28} />}
            <span class="grow">{o.label}</span>
            {post.myVote && <b>{pct}%</b>}
          </button>
        );
      })}
      <p class="muted">{total} {total === 1 ? 'voto' : 'votos'}</p>
    </div>
  );
}

function BookCard({ post, ops }) {
  const { book, ub } = post;
  const open = () => go('/book/' + book.id);
  const want = () => run(async () => {
    await q(sb.from('user_books').upsert({ user_id: me.id, book_id: book.id, status: 'want_to_read' }, { onConflict: 'user_id,book_id', ignoreDuplicates: true }));
    const row = await q(sb.from('user_books').select('book_id,status,current_page').eq('user_id', me.id).eq('book_id', book.id).single());
    ops.patchBook(book.id, row);
    toast('Adicionado em Quero Ler');
  });
  return (
    <div class="fd-book row">
      <button class="fd-plain" onClick={open} aria-label={'Abrir ' + book.title}><Cover book={book} width={68} /></button>
      <div class="grow">
        <button class="fd-plain fd-title" onClick={open}>{book.title}</button>
        <p class="muted">{book.author}</p>
        {post.rating != null && <p class="muted">⭐ {post.rating.toFixed(1).replace('.', ',')}</p>}
        <button class="btn small fd-want" onClick={ub ? open : want}>
          <Icon name="book" size={16} />{!ub ? 'Quero Ler' : ub.status === 'reading' ? 'Lendo' : 'Ver progresso'}
        </button>
      </div>
    </div>
  );
}

// Texto longo fica recolhido em 6 linhas. O botão só aparece se o texto realmente não couber.
function PostText({ text, quote, full, hidden }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const clamp = !full && !open;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!clamp) return;
    const measure = () => setLong(el.scrollHeight > el.clientHeight + 1);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [text, clamp]);
  return (
    <>
      <p ref={ref} class={'fd-text' + (quote ? ' quote' : '') + (clamp ? ' clamp' : '')}>{text}</p>
      {!full && long && !hidden && <button class="fd-expand" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Mostrar menos' : 'Mostrar mais'}</button>}
    </>
  );
}

/** Card de um post. `ops` vem de listOps(); `reply` esconde o mini-card do livro. */
export function PostCard({ item, ops, onDeleted, reply, full }) {
  const [shown, setShown] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const post = item.repost_of ? item.original : item;
  const by = item.repost_of && (
    <p class="muted fd-by"><Icon name="repost" size={14} /> {item.user_id === me.id ? 'Você' : '@' + item.author?.username} repostou</p>
  );
  if (!post) return <article class="fd-post">{by}<p class="card muted">Publicação indisponível.</p></article>;

  const hidden = isHidden(post) && !shown;
  // Grupo fechado: nada sai do grupo. Sem envio ao feed geral: sem repost.
  const closed = !!post.grp?.is_closed;
  const canRepost = !post.parent_post_id && !closed && post.grp?.allow_cross_post !== false;
  const once = async (fn) => { if (busy) return; setBusy(true); await run(fn); setBusy(false); };
  const favorite = () => once(async () => {
    const on = !post.saved;
    await q(on ? sb.from('post_saves').insert({ post_id: post.id }) : sb.from('post_saves').delete().eq('post_id', post.id).eq('user_id', me.id));
    ops.patch(post.id, () => ({ saved: on }));
    toast(on ? 'Salvo. Veja em Perfil › Salvos.' : 'Removido dos salvos');
  });
  const like = () => once(async () => {
    const on = !post.liked;
    await q(on ? sb.from('post_likes').upsert({ post_id: post.id, user_id: me.id }, { ignoreDuplicates: true })
      : sb.from('post_likes').delete().eq('post_id', post.id).eq('user_id', me.id));
    ops.patch(post.id, (p) => ({ liked: on, likes_count: p.likes_count + (on ? 1 : -1) }));
  });
  const repost = () => once(async () => {
    const on = !post.reposted;
    try {
      await q(on ? sb.from('posts').insert({ repost_of: post.id, content: '' }) : sb.from('posts').delete().eq('repost_of', post.id).eq('user_id', me.id));
    } catch (e) { throw new Error(friendly(e.message)); }
    ops.patch(post.id, (p) => ({ reposted: on, reposts_count: p.reposts_count + (on ? 1 : -1) }));
    if (!on) ops.remove((p) => p.repost_of === post.id && p.user_id === me.id);
    toast(on ? 'Repostado' : 'Repost desfeito');
  });
  const by2 = post.official ? ` e ${OFFICIAL}` : '';
  const share = () => shareText(post.has_spoiler
    ? `⚠️ @${post.author?.username}${by2} publicou um spoiler${post.book ? ` de '${post.book.title}'` : ''} no Lendo.`
    : `@${post.author?.username}${by2} no Lendo${post.book ? `, sobre '${post.book.title}'` : ''}: ${post.content}`);
  const open = (e) => { if (!full && !e.target.closest('button,a,input,.fd-body.hidden')) go('/post/' + post.id); };
  const context = post.book
    ? <><b>{LABEL[post.type]}</b>{post.page_number != null ? ` • Pág. ${post.page_number} de ` : ' • '}'{post.book.title}'</>
    : post.type !== 'reaction' && <b>{LABEL[post.type]}</b>;

  return (
    <>
      <article class="fd-post" onClick={open}>
        {by}
        <div class="fd-cols">
          {post.official ? <div class="fd-duo"><Avatar user={post.author} /><img src={logo} alt="" width="22" height="22" /></div> : <Avatar user={post.author} />}
          <div class="fd-main">
            <div class="fd-head">
              <div class="grow">
                <button class="fd-plain fd-who" onClick={() => go('/user/' + post.user_id)}>
                  <b>{post.author?.display_name}</b><OwnerTag id={post.author?.id} />{post.ai && <AiTag />}<span class="muted fd-handle">@{post.author?.username}</span><span class="muted fd-time">· {ago(post.created_at)}{post.edited_at ? ' · editado' : ''}</span>
                </button>
                {post.official && <OfficialByline />}
                {hidden ? <p class="fd-context">{spoilerText(post)}</p> : context && <p class="fd-context">{context}</p>}
              </div>
              {post.user_id !== me.id && <button class="icon fd-flag-btn" onClick={() => setReporting(true)} aria-label="Denunciar publicação"><Icon name="flag" size={17} /></button>}
              <button class="icon fd-more" onClick={() => setMenu(true)} aria-label="Mais opções"><Icon name="more" /></button>
            </div>
            {post.is_hidden && <p class="fd-flag">Oculto por denúncias, em análise. Se foi engano, fale com o Suporte.</p>}

            <div class={'fd-body' + (hidden ? ' hidden' : '')}>
              <div class="fd-content" inert={hidden} aria-hidden={hidden}>
                {post.content && <PostText key={post.id} text={post.content} quote={post.type === 'quote'} full={full} hidden={hidden} />}
                {post.media_url && <img class="fd-photo" src={post.media_url} alt="Foto da publicação" loading="lazy" />}
                {post.type === 'poll' && <Poll post={post} ops={ops} />}
              </div>
              {hidden && <button class="fd-reveal" onClick={() => setShown(true)}>Toque para ver</button>}
            </div>

            {post.book && !reply && <BookCard post={post} ops={ops} />}

            <div class="fd-actions">
              <button class={post.liked ? 'liked' : ''} onClick={like} aria-label="Curtir" aria-pressed={post.liked}><Icon name="heart" size={19} fill={post.liked} />{post.likes_count}</button>
              <button onClick={() => (full ? document.getElementById('fd-reply')?.focus() : go('/post/' + post.id))} aria-label="Comentar"><Icon name="comment" size={19} />{post.replies_count}</button>
              {(canRepost || post.reposted) && <button class={post.reposted ? 'on' : ''} onClick={repost} aria-label="Repostar" aria-pressed={post.reposted}><Icon name="repost" size={19} />{post.reposts_count}</button>}
              {!closed && <button onClick={share} aria-label="Compartilhar"><Icon name="share" size={19} /></button>}
              <button class={'fd-save' + (post.saved ? ' on' : '')} onClick={favorite} aria-label={post.saved ? 'Remover dos salvos' : 'Favoritar'} aria-pressed={!!post.saved}><Icon name="bookmark" size={19} fill={post.saved} /></button>
            </div>
          </div>
        </div>
      </article>
      {menu && <Menu post={post} ops={ops} onDeleted={onDeleted} onClose={() => setMenu(false)} />}
      {reporting && <ReportSheet title="Denunciar publicação" target={{ post_id: post.id }} onClose={() => setReporting(false)} />}
    </>
  );
}
