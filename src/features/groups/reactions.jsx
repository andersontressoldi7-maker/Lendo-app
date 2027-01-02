// Reações nas mensagens (salas e privado): uma por pessoa em cada mensagem; tocar de novo tira.
import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { run } from '../../ui/index.jsx';

export const EMOJIS = ['❤️', '😂', '😮', '😢', '🔥', '👏'];
const NAMES = ['Amei', 'Engraçado', 'Chocante', 'Triste', 'Pegando fogo', 'Palmas'];
const name = (e) => NAMES[EMOJIS.indexOf(e)];

/** `list` são as mensagens na tela; busca as reações da mais antiga em diante. */
export function useReactions(channelId, list, name_ = 'message_reactions') {
  const [map, setMap] = useState({}); // { idDaMensagem: { idDaPessoa: emoji } }
  const [online, setOnline] = useState(0);
  const first = list?.length ? Math.min(...list.map((m) => m.id)) : 0;
  const put = (mid, uid, emoji) => setMap((old) => {
    const row = { ...old[mid] };
    if (emoji) row[uid] = emoji; else delete row[uid];
    return { ...old, [mid]: row };
  });

  useEffect(() => {
    const change = ({ new: r }) => put(r.message_id, r.user_id, r.emoji);
    const on = { schema: 'public', table: name_ };
    // No privado não há sala para filtrar: o banco só entrega o que é das minhas conversas.
    const scope = name_ === 'message_reactions' ? { filter: 'channel_id=eq.' + channelId } : {};
    const live = sb.channel(`reactions:${name_}:${channelId}:${Date.now()}`)
      .on('postgres_changes', { ...on, ...scope, event: 'INSERT' }, change)
      .on('postgres_changes', { ...on, ...scope, event: 'UPDATE' }, change)
      // Exclusões não aceitam filtro no realtime; chega só a chave.
      .on('postgres_changes', { ...on, event: 'DELETE' }, ({ old: r }) => put(r.message_id, r.user_id, null))
      .subscribe((s) => s === 'SUBSCRIBED' && setOnline((n) => n + 1));
    return () => { sb.removeChannel(live); };
  }, [channelId]);

  useEffect(() => {
    if (!first) return;
    let alive = true;
    // Sem as reações a conversa continua: não há aviso de erro.
    let query = sb.from(name_).select('message_id,user_id,emoji').gte('message_id', first);
    if (name_ === 'message_reactions') query = query.eq('channel_id', channelId);
    q(query
      .order('message_id', { ascending: false }).limit(1000))
      .then((rows) => {
        if (!alive) return;
        const next = {};
        for (const r of rows) (next[r.message_id] ||= {})[r.user_id] = r.emoji;
        setMap(next);
      }, () => {});
    return () => { alive = false; };
  }, [channelId, first, online]);

  const mine = (mid) => map[mid]?.[me.id];
  const pending = useRef(new Set()); // toque duplo não grava duas vezes
  const toggle = (mid, emoji) => {
    if (pending.current.has(mid)) return;
    pending.current.add(mid);
    const before = mine(mid);
    const after = before === emoji ? null : emoji;
    put(mid, me.id, after);
    run(async () => {
      try {
        const table = () => sb.from(name_);
        await q(!after ? table().delete().eq('message_id', mid).eq('user_id', me.id)
          : before ? table().update({ emoji: after }).eq('message_id', mid).eq('user_id', me.id)
            : table().insert({ message_id: mid, emoji: after }));
      } catch (e) { put(mid, me.id, before || null); throw e; }
      finally { pending.current.delete(mid); }
    });
  };
  const of = (mid) => {
    const all = Object.values(map[mid] || {});
    return EMOJIS.map((emoji) => ({ emoji, n: all.filter((x) => x === emoji).length, mine: mine(mid) === emoji })).filter((r) => r.n);
  };
  return { of, mine, toggle };
}

export const ReactionBar = ({ items, onToggle, disabled }) => (items.length ? (
  <div class="g-reacts">
    {items.map((r) => (
      <button type="button" key={r.emoji} class={r.mine ? 'on' : ''} disabled={disabled} aria-pressed={r.mine} aria-label={`${name(r.emoji)}: ${r.n}`} onClick={() => onToggle(r.emoji)}>
        <span>{r.emoji} {r.n}</span>
      </button>
    ))}
  </div>
) : null);

export const ReactionPicker = ({ value, onPick }) => (
  <div class="g-picker" role="group" aria-label="Reagir">
    {EMOJIS.map((e) => <button type="button" key={e} class={value === e ? 'on' : ''} aria-pressed={value === e} aria-label={name(e)} onClick={() => onPick(e)}>{e}</button>)}
  </div>
);
