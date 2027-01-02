import { OwnerTag } from '../../ui/owner.jsx';
import { ReportSheet } from '../../ui/report.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Avatar, Sheet, Loading, Empty, useAsync, confirmar, toast, run } from '../../ui/index.jsx';
import { fail, clearError } from '../../ui/validate.js';
import { useLive } from './live.js';
import { BookPicker } from '../shelf/index.jsx';
import { BookMsg, BOOK_FIELDS, bookText } from '../../ui/bookmsg.jsx';
import { useQuoted, Quote, ReplyBar, Links } from '../../ui/reply.jsx';
import { hour, dayLabel } from './time.js';
import { useReactions, ReactionBar, ReactionPicker } from '../groups/reactions.jsx';
import { useGestures } from '../../ui/gestures.js';
import '../groups/groups.css';

const SIZE = 30;
const FIELDS = 'id,sender_id,recipient_id,content,read_at,created_at,reply_to,from_message,' + BOOK_FIELDS;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const order = (a, b) => new Date(a.created_at) - new Date(b.created_at) || a.id - b.id;
const merge = (a, b) => [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort(order);
const page = (other, before) => {
  let s = sb.from('direct_messages').select(FIELDS)
    .or(`and(sender_id.eq.${me.id},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${me.id})`)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(SIZE);
  if (before) s = s.or(`created_at.lt."${before.created_at}",and(created_at.eq."${before.created_at}",id.lt.${before.id})`);
  return q(s);
};

/** Impede toque duplo enquanto a ação roda. */
function useBusy() {
  const lock = useRef(false);
  const [busy, set] = useState(false);
  return [busy, async (fn) => {
    if (lock.current) return;
    lock.current = true; set(true);
    await run(fn);
    lock.current = false; set(false);
  }];
}

const GROUP_FIELDS = 'id,user_id,content,channel_id,channels(name)';

export function Conversation({ id, from }) {
  const valid = UUID.test(id) && id !== me.id;
  const [data, reload, error] = useAsync(async () => ({
    other: valid ? await q(sb.from('profiles').select('id,username,display_name,avatar_url').eq('id', id).maybeSingle()) : null,
  }), [id]);
  if (!data) return <><Header title="Conversa" /><Loading error={error} onRetry={reload} /></>;
  if (!data.other) return <><Header title="Conversa" /><Empty title="Conversa indisponível">Essa pessoa não está mais no Lendo.</Empty></>;
  return <Chat other={data.other} from={Number(from) || null} />;
}

function Chat({ other, from }) {
  const [list, setList] = useState(); // em ordem cronológica
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const [allowed, setAllowed] = useState(); // undefined enquanto confere
  const [text, setText] = useState('');
  const [why, setWhy] = useState('');
  const [selected, setSelected] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [picking, setPicking] = useState(false);
  const [busy, act] = useBusy();
  const [loadingOld, actOld] = useBusy();
  const current = useRef([]);
  const scroll = useRef(null); // 'bottom' ou a distância até o fim, aplicada após desenhar
  const input = useRef(null);
  const reactions = useReactions(other.id, list, 'dm_reactions');
  const gestures = useGestures();
  const [replying, setReplying] = useState(null);
  const quoted = useQuoted(list, 'reply_to', (ids) => sb.from('direct_messages').select(FIELDS).in('id', ids));
  const fromGroup = useQuoted(list, 'from_message', (ids) => sb.from('messages').select(GROUP_FIELDS).in('id', ids));
  const who = (m) => (m.sender_id === me.id ? 'você' : other.display_name);
  const inRoom = (m) => `${m.user_id === me.id ? 'Você' : other.display_name} em #${m.channels?.name || 'sala'}`;
  // Veio de "Responder no privado" numa sala: a fala citada acompanha a próxima mensagem.
  useEffect(() => {
    if (from) q(sb.from('messages').select(GROUP_FIELDS).eq('id', from).maybeSingle()).then((m) => m && setReplying({ ...m, room: true }), () => {});
  }, [from]);
  const cite = () => (!replying ? {} : replying.room ? { from_message: replying.id } : { reply_to: replying.id });

  const nearBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 140;
  const update = (fn) => setList((old) => (current.current = fn(old || [])));
  const check = () => q(sb.rpc('can_dm', { other: other.id })).then((ok) => {
    setAllowed(ok);
    if (!ok) q(sb.rpc('dm_block_reason', { other: other.id })).then((r) => setWhy(r || ''), () => {});
  }, () => {});

  const sync = () => {
    check();
    page(other.id).then((rows) => {
      const have = current.current;
      const overlaps = rows.some((r) => have.some((m) => m.id === r.id));
      if (!have.length || nearBottom()) scroll.current = 'bottom';
      if (!overlaps) setMore(rows.length === SIZE);
      // Dentro do trecho buscado vale o servidor (some o que foi apagado).
      update((old) => merge(overlaps ? old.filter((m) => order(m, rows.at(-1)) < 0 || order(m, rows[0]) > 0) : [], rows));
      setError('');
    }, (e) => setError(e.message));
  };

  useLive(sync, ({ eventType, new: row, old }) => {
    if (eventType === 'DELETE') return update((l) => l.filter((m) => m.id !== old.id));
    if (row.sender_id !== other.id && row.recipient_id !== other.id) return;
    if (eventType === 'INSERT' && nearBottom()) scroll.current = 'bottom';
    // O evento vem sem a capa do livro: busca a mensagem completa.
    if (row.book_id) return q(sb.from('direct_messages').select(FIELDS).eq('id', row.id).maybeSingle()).then((full) => full && update((l) => merge(l, [full])), () => {});
    update((l) => merge(l, [row]));
  }, [other.id]);

  useLayoutEffect(() => {
    const target = scroll.current;
    if (target === null || !list) return;
    scroll.current = null;
    const h = document.documentElement.scrollHeight;
    scrollTo(0, target === 'bottom' ? h : h - target);
  }, [list]);

  // Marca como lidas as recebidas, só com a tela visível.
  const marking = useRef(false);
  useEffect(() => {
    if (marking.current || document.visibilityState !== 'visible') return;
    if (!list?.some((m) => m.sender_id === other.id && !m.read_at)) return;
    marking.current = true;
    const now = new Date().toISOString();
    q(sb.from('direct_messages').update({ read_at: now }).eq('sender_id', other.id).eq('recipient_id', me.id).is('read_at', null))
      .then(() => update((l) => l.map((m) => (m.sender_id === other.id && !m.read_at ? { ...m, read_at: now } : m))), () => {})
      .finally(() => (marking.current = false));
  }, [list]);

  const older = () => actOld(async () => {
    const rows = await page(other.id, current.current[0]);
    scroll.current = document.documentElement.scrollHeight - scrollY;
    setMore(rows.length === SIZE);
    update((old) => merge(rows, old));
  });

  const send = (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) return fail(input.current, 'Escreva a mensagem antes de enviar.');
    act(async () => {
      let row;
      try { row = await q(sb.from('direct_messages').insert({ recipient_id: other.id, content, ...cite() }).select(FIELDS).single()); }
      catch (err) {
        if (/row-level security/i.test(err.message)) return setAllowed(false); // deixou de seguir ou bloqueou
        return fail(input.current, err.message);
      }
      setText('');
      setReplying(null);
      clearError(input.current);
      scroll.current = 'bottom';
      update((old) => merge(old, [row]));
    });
  };

  const sendBook = async (book) => {
    setPicking(false);
    if (!(await confirmar(`Enviar "${book.title}"?`, 'Enviar livro'))) return;
    act(async () => {
      let row;
      try { row = await q(sb.from('direct_messages').insert({ recipient_id: other.id, content: bookText(book), book_id: book.id, ...cite() }).select(FIELDS).single()); }
      catch (err) {
        if (/row-level security/i.test(err.message)) return setAllowed(false);
        throw err;
      }
      setReplying(null);
      scroll.current = 'bottom';
      update((old) => merge(old, [row]));
    });
  };

  const answer = (m) => { setReplying(m); setSelected(null); setTimeout(() => input.current?.focus(), 50); };
  const copy = (m) => { setSelected(null); navigator.clipboard?.writeText(m.content).then(() => toast('Texto copiado'), () => toast('Não deu para copiar.', 'error')); };

  const remove = async (m) => {
    setSelected(null);
    if (!(await confirmar('Apagar esta mensagem para os dois?', 'Apagar'))) return;
    run(async () => {
      await q(sb.from('direct_messages').delete().eq('id', m.id).select('id').single());
      update((old) => old.filter((x) => x.id !== m.id));
    });
  };

  return (
    <div class="dm">
      <Header title={<>{other.display_name}<OwnerTag id={other.id} /></>} right={<Avatar user={other} size={36} />} />
      <div class="page dm-chat">
        {!list ? <Loading error={error} onRetry={sync} /> : (
          <>
            {error && <Loading error={error} onRetry={sync} />}
            {more && <button class="btn small ghost" disabled={loadingOld} onClick={older}>{loadingOld ? 'Carregando…' : 'Mensagens anteriores'}</button>}
            {list.some((m) => m.sender_id !== me.id) && <p class="report-tip">Segure a mensagem para reagir. Arraste para o lado para responder.</p>}
            {!list.length && <Empty title="Nenhuma mensagem ainda">{allowed === false ? 'Não há mensagens nesta conversa.' : 'Comece a conversa.'}</Empty>}
            {list.map((m, i) => {
              const mine = m.sender_id === me.id;
              const day = dayLabel(m.created_at);
              return (
                <div key={m.id} class="dm-entry">
                  {(!i || dayLabel(list[i - 1].created_at) !== day) && <p class="dm-day">{day}</p>}
                  <div id={'msg-' + m.id} class={'dm-msg' + (mine ? ' mine' : '')}>
                    <div class="dm-bubble" {...gestures({ onHold: () => setSelected(m), onReply: allowed ? () => answer(m) : null })}>
                      {m.reply_to && <Quote of={quoted(m.reply_to)} who={who} />}
                      {m.from_message && <Quote of={fromGroup(m.from_message)} who={inRoom} onClick={() => go('/channel/' + fromGroup(m.from_message).channel_id)} />}
                      {m.book ? <BookMsg book={m.book} /> : <p class="dm-text"><Links text={m.content} /></p>}
                      <div class="dm-meta">
                        <time class="muted">{hour(m.created_at)}</time>
                        {mine && <span class={'dm-tick' + (m.read_at ? ' read' : '')} role="img" aria-label={m.read_at ? 'Visualizada' : 'Enviada'}><Icon name={m.read_at ? 'checks' : 'check'} size={16} /></span>}
                        <button class="dm-dots" aria-label="Opções da mensagem" onClick={() => setSelected(m)}><Icon name="more" size={18} /></button>
                      </div>
                      <ReactionBar items={reactions.of(m.id)} onToggle={(e) => reactions.toggle(m.id, e)} />
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      {allowed !== undefined && (
        <div class="dm-bar">
          {allowed ? (
            <>
            {replying && <ReplyBar of={replying} who={replying.room ? inRoom : who} onCancel={() => setReplying(null)} />}
            <form class="row" onSubmit={send} noValidate>
              <button type="button" class="icon" onClick={() => setPicking(true)} aria-label="Enviar um livro"><Icon name="book" /></button>
              <input ref={input} class="grow" value={text} onInput={(e) => setText(e.target.value)} maxLength={600} placeholder="Escreva uma mensagem" aria-label="Mensagem" enterkeyhint="send" autocomplete="off" />
              <button class="btn" disabled={busy} aria-label="Enviar"><Icon name="send" size={20} /></button>
            </form>
            </>
          ) : (
            <div class="dm-closed">
              <p><Icon name="lock" size={18} /> {why || 'Você não pode enviar mensagens para essa pessoa. É preciso que vocês dois se sigam e que não haja bloqueio.'}</p>
              <button class="btn small ghost" onClick={() => go('/user/' + other.id)}>Ver perfil</button>
            </div>
          )}
        </div>
      )}

      {selected && (
        <Sheet title="Mensagem" onClose={() => setSelected(null)}>
          <ReactionPicker value={reactions.mine(selected.id)} onPick={(e) => { reactions.toggle(selected.id, e); setSelected(null); }} />
          {allowed && <button class="btn" onClick={() => answer(selected)}>Responder</button>}
          <button class="btn ghost" onClick={() => copy(selected)}>Copiar texto</button>
          {selected.sender_id === me.id
            ? <button class="btn danger" onClick={() => remove(selected)}>Apagar mensagem</button>
            : <button class="btn ghost" onClick={() => { setReporting(selected); setSelected(null); }}>Denunciar mensagem</button>}
        </Sheet>
      )}
      {picking && <BookPicker onClose={() => setPicking(false)} onPick={sendBook} />}
      {reporting && <ReportSheet title="Denunciar mensagem" target={{ dm_id: reporting.id }} onClose={() => setReporting(null)} />}
    </div>
  );
}
