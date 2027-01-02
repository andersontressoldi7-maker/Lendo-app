import { status } from '../../lib/status.js';
import { READ_ONLY } from '../family/index.jsx';
import { OwnerTag } from '../../ui/owner.jsx';
import { ReportSheet } from '../../ui/report.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Avatar, Sheet, Loading, Empty, useAsync, confirmar, toast, run } from '../../ui/index.jsx';
import { useBusy, ehModeracao } from './util.jsx';
import { BookPicker } from '../shelf/index.jsx';
import { BookMsg, BOOK_FIELDS, bookText } from '../../ui/bookmsg.jsx';
import { useQuoted, Quote, ReplyBar, Mentions, Suggest } from '../../ui/reply.jsx';
import { useReactions, ReactionBar, ReactionPicker } from './reactions.jsx';
import { markSeen } from './rooms.js';
import { useGestures } from '../../ui/gestures.js';

const SIZE = 30;
const FIELDS = 'id,user_id,content,created_at,reply_to,profiles!messages_user_id_fkey(id,username,display_name,avatar_url),' + BOOK_FIELDS;
const order = (a, b) => new Date(a.created_at) - new Date(b.created_at) || a.id - b.id;
const merge = (a, b) => [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort(order);
const page = (channelId, before) => {
  let s = sb.from('messages').select(FIELDS).eq('channel_id', channelId)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(SIZE);
  if (before) s = s.or(`created_at.lt."${before.created_at}",and(created_at.eq."${before.created_at}",id.lt.${before.id})`);
  return q(s);
};

export function ChannelPage({ id }) {
  const cid = Number(id);
  const [data, reload, error] = useAsync(async () => {
    const room = await q(sb.from('channels').select('id,name,group_id,groups(name)').eq('id', cid).maybeSingle());
    const member = room && await q(sb.from('group_members').select('role,is_muted').eq('group_id', room.group_id).eq('user_id', me.id).maybeSingle());
    return { room, member };
  }, [cid]);
  if (!data) return <><Header title="Sala" /><Loading error={error} onRetry={reload} /></>;
  if (!data.room) return <><Header title="Sala" /><Empty title="Sala indisponível" /></>;
  if (!data.member) return (
    <>
      <Header title={'#' + data.room.name} />
      <Empty title="Só para membros">Entre no grupo para ler e enviar mensagens.</Empty>
      <div class="page"><button class="btn" onClick={() => go('/group/' + data.room.group_id)}>Ver o grupo</button></div>
    </>
  );
  return <Chat room={data.room} member={data.member} reload={reload} />;
}

function Chat({ room, member, reload }) {
  const [list, setList] = useState(); // em ordem cronológica
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [selected, setSelected] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [picking, setPicking] = useState(false);
  const [replying, setReplying] = useState(null);
  const [people, setPeople] = useState([]);
  const input = useRef(null);
  const quoted = useQuoted(list, 'reply_to', (ids) => sb.from('messages').select(FIELDS).in('id', ids));
  const who = (m) => (m.user_id === me.id ? 'você' : m.profiles?.display_name || 'alguém');
  useEffect(() => {
    q(sb.from('group_members').select('profiles!group_members_user_id_fkey(id,username,display_name)').eq('group_id', room.group_id).limit(500))
      .then((rows) => setPeople(rows.map((r) => r.profiles).filter((p) => p && p.id !== me.id)), () => {});
  }, [room.group_id]);
  const reactions = useReactions(room.id, list);
  const canTalk = status.social && !member.is_muted;
  const gestures = useGestures();
  const answer = (m) => { setReplying(m); setSelected(null); setTimeout(() => input.current?.focus(), 50); };
  const copy = (m) => { setSelected(null); navigator.clipboard?.writeText(m.content).then(() => toast('Texto copiado'), () => toast('Não deu para copiar.', 'error')); };
  useEffect(() => { if (list?.length) markSeen(room.id, Math.max(...list.map((m) => m.id))); }, [list]);
  const [busy, act] = useBusy();
  const [loadingOld, actOld] = useBusy();
  const current = useRef([]);
  const scroll = useRef(null); // 'bottom' ou a distância até o fim, aplicada após desenhar
  const resync = useRef(null);

  const nearBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 120;
  const update = (fn) => setList((old) => (current.current = fn(old || [])));

  useLayoutEffect(() => {
    const target = scroll.current;
    if (target === null) return;
    scroll.current = null;
    const h = document.documentElement.scrollHeight;
    scrollTo(0, target === 'bottom' ? h : h - target);
  }, [list]);

  useEffect(() => {
    let alive = true;
    // Roda ao abrir e a cada (re)conexão, para não perder mensagens.
    const sync = () => page(room.id).then((rows) => {
      if (!alive) return;
      const overlaps = rows.some((r) => current.current.some((m) => m.id === r.id));
      if (!current.current.length || nearBottom()) scroll.current = 'bottom';
      if (!overlaps) setMore(rows.length === SIZE);
      update((old) => merge(overlaps ? old : [], rows));
      setError('');
    }, (e) => alive && setError(e.message));
    resync.current = () => { setError(''); sync(); };
    sync();
    const live = sb.channel(`messages:${room.id}:${Date.now()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'channel_id=eq.' + room.id }, ({ new: row }) => run(async () => {
        // O evento não traz o autor; a consulta também respeita bloqueios.
        const full = await q(sb.from('messages').select(FIELDS).eq('id', row.id).maybeSingle());
        if (!alive || !full) return;
        if (nearBottom()) scroll.current = 'bottom';
        update((old) => merge(old, [full]));
      }))
      // Exclusões não aceitam filtro no realtime; chega só o id.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, ({ old: row }) => alive && update((old) => old.filter((m) => m.id !== row.id)))
      .subscribe((status) => status === 'SUBSCRIBED' && sync());
    return () => { alive = false; sb.removeChannel(live); };
  }, [room.id]);

  const older = () => actOld(async () => {
    const rows = await page(room.id, current.current[0]);
    scroll.current = document.documentElement.scrollHeight - scrollY;
    setMore(rows.length === SIZE);
    update((old) => merge(rows, old));
  });

  const send = (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    act(async () => {
      let row;
      try { row = await q(sb.from('messages').insert({ channel_id: room.id, content, reply_to: replying?.id }).select(FIELDS).single()); }
      catch (err) {
        if (!/row-level security/i.test(err.message)) throw err;
        await reload(); // foi silenciado ou removido com a sala aberta
        throw new Error('Você não pode enviar mensagens nesta sala.');
      }
      setText('');
      setReplying(null);
      scroll.current = 'bottom';
      update((old) => merge(old, [row]));
    });
  };

  const sendBook = async (book) => {
    setPicking(false);
    if (!(await confirmar(`Enviar "${book.title}"?`, 'Enviar livro'))) return;
    act(async () => {
      let row;
      try { row = await q(sb.from('messages').insert({ channel_id: room.id, content: bookText(book), book_id: book.id, reply_to: replying?.id }).select(FIELDS).single()); }
      catch (err) {
        if (!/row-level security/i.test(err.message)) throw err;
        await reload();
        throw new Error('Você não pode enviar mensagens nesta sala.');
      }
      setReplying(null);
      scroll.current = 'bottom';
      update((old) => merge(old, [row]));
    });
  };

  const remove = async (m) => {
    setSelected(null);
    if (!(await confirmar('Apagar esta mensagem?', 'Apagar'))) return;
    run(async () => {
      await q(sb.from('messages').delete().eq('id', m.id).select('id').single());
      update((old) => old.filter((x) => x.id !== m.id));
    });
  };

  return (
    <div class="g-channel">
      <Header title={'#' + room.name} right={<button class="g-members g-clip g-group-name" onClick={() => go('/group/' + room.group_id)}>{room.groups?.name}</button>} />
      <div class="page g-chat">
        {!list ? <Loading error={error} onRetry={() => resync.current()} /> : (
          <>
            {error && <Loading error={error} onRetry={() => resync.current()} />}
            {more && <button class="btn small ghost" disabled={loadingOld} onClick={older}>{loadingOld ? 'Carregando…' : 'Mensagens anteriores'}</button>}
            {list.some((m) => m.user_id !== me.id) && <p class="report-tip">Segure a mensagem para reagir. Arraste para o lado para responder. Use @ para mencionar.</p>}
            {!list.length && <Empty title="Nenhuma mensagem ainda">Comece a conversa.</Empty>}
            {list.map((m) => {
              const mine = m.user_id === me.id;
              return (
                <div key={m.id} id={'msg-' + m.id} class={'g-msg' + (mine ? ' mine' : '')}>
                  {!mine && <Avatar user={m.profiles} size={30} />}
                  <div class="g-bubble" {...gestures({ onHold: () => setSelected(m), onReply: canTalk ? () => answer(m) : null })}>
                    <div class="row">
                      <b class="context grow g-clip">{mine ? 'Você' : m.profiles?.display_name}<OwnerTag id={m.user_id} /></b>
                      <button class="g-dots" aria-label="Opções da mensagem" onClick={() => setSelected(m)}><Icon name="more" size={18} /></button>
                    </div>
                    {m.reply_to && <Quote of={quoted(m.reply_to)} who={who} />}
                    {m.book ? <BookMsg book={m.book} /> : <p class="g-text"><Mentions text={m.content} people={people} /></p>}
                    <time class="muted">{new Date(m.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</time>
                    <ReactionBar items={reactions.of(m.id)} disabled={!canTalk} onToggle={(e) => reactions.toggle(m.id, e)} />
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      <div class="g-bar">
        {!status.social ? <p class="g-warn"><Icon name="lock" size={18} /> {READ_ONLY}</p> : member.is_muted ? <p class="g-warn"><Icon name="warn" size={18} /> Você está silenciado neste grupo e não pode enviar mensagens.</p> : (
          <>
          {replying && <ReplyBar of={replying} who={who} onCancel={() => setReplying(null)} />}
          <Suggest text={text} people={people} onPick={(t) => { setText(t); input.current?.focus(); }} />
          <form class="row" onSubmit={send}>
            <button type="button" class="icon" onClick={() => setPicking(true)} aria-label="Enviar um livro"><Icon name="book" /></button>
            <input ref={input} class="grow" value={text} onInput={(e) => setText(e.target.value)} maxLength={600} placeholder="Escreva uma mensagem" aria-label="Mensagem" enterkeyhint="send" />
            <button class="btn" disabled={busy || !text.trim()} aria-label="Enviar"><Icon name="send" size={20} /></button>
          </form>
          </>
        )}
      </div>

      {selected && (
        <Sheet title="Mensagem" onClose={() => setSelected(null)}>
          {canTalk && <ReactionPicker value={reactions.mine(selected.id)} onPick={(e) => { reactions.toggle(selected.id, e); setSelected(null); }} />}
          {status.social && !member.is_muted && <button class="btn" onClick={() => answer(selected)}>Responder no grupo</button>}
          <button class="btn ghost" onClick={() => copy(selected)}>Copiar texto</button>
          {status.social && selected.user_id !== me.id && <button class="btn ghost" onClick={() => { setSelected(null); go(`/dm/${selected.user_id}?from=${selected.id}`); }}>Responder no privado</button>}
          {(selected.user_id === me.id || ehModeracao(member)) && <button class="btn danger" onClick={() => remove(selected)}>Apagar mensagem</button>}
          {selected.user_id !== me.id && <button class="btn ghost" onClick={() => { setReporting(selected); setSelected(null); }}>Denunciar mensagem</button>}
        </Sheet>
      )}
      {picking && <BookPicker onClose={() => setPicking(false)} onPick={sendBook} />}
      {reporting && <ReportSheet title="Denunciar mensagem" target={{ message_id: reporting.id }} onClose={() => setReporting(null)} />}
    </div>
  );
}

