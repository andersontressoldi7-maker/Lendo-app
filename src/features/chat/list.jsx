import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Avatar, Sheet, Loading, Empty, useAsync } from '../../ui/index.jsx';
import { useLive } from './live.js';
import { shortWhen } from './time.js';

const PAGE = 30;
// Avatar sem id: o toque abre a conversa, não o perfil.
const face = (p) => ({ display_name: p.display_name, avatar_url: p.avatar_url });

export function Messages() {
  const [limit, setLimit] = useState(PAGE);
  const [rows, setRows] = useState();
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);

  const load = () => {
    const v = ++latest.current;
    q(sb.rpc('dm_conversations', { max_rows: limit })).then(
      (data) => { if (v === latest.current) { setRows(data); setError(''); } },
      (e) => { if (v === latest.current) setError(e.message); });
  };
  useLive(load, null, [limit, attempt]);
  const retry = () => { setError(''); setAttempt(attempt + 1); };

  return (
    <>
      <Header title="Mensagens" right={<button class="icon" onClick={() => setPicking(true)} aria-label="Nova conversa"><Icon name="plus" /></button>} />
      <div class="page dm-list">
        {!rows ? <Loading error={error} onRetry={retry} /> : (
          <>
            {error && <Loading error={error} onRetry={retry} />}
            {!rows.length && (
              <>
                <Empty title="Nenhuma conversa ainda">Para conversar em particular, vocês dois precisam se seguir.</Empty>
                <button class="btn" onClick={() => setPicking(true)}>Nova conversa</button>
              </>
            )}
            {rows.map((c) => (
              <button key={c.other_id} class={'card row dm-item' + (c.unread ? ' unread' : '')} onClick={() => go('/dm/' + c.other_id)}>
                <Avatar user={face(c)} size={46} />
                <span class="grow">
                  <span class="row"><b class="grow dm-clip">{c.display_name}</b><time class="muted">{shortWhen(c.created_at)}</time></span>
                  <span class="row">
                    <span class="grow dm-clip dm-preview">{c.mine ? 'Você: ' : ''}{c.content}</span>
                    {c.unread > 0 && <span class="dm-count" aria-label={c.unread + ' não lidas'}>{c.unread > 99 ? '99+' : c.unread}</span>}
                  </span>
                </span>
              </button>
            ))}
            {rows.length === limit && limit < 500 && <button class="btn ghost" onClick={() => setLimit(limit + PAGE)}>Ver mais</button>}
          </>
        )}
      </div>
      {picking && <NewChat onClose={() => setPicking(false)} />}
    </>
  );
}

function NewChat({ onClose }) {
  const [typed, setTyped] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => { const t = setTimeout(() => setTerm(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);
  const [people, reload, error] = useAsync(() => q(sb.rpc('dm_contacts', { term })), [term]);
  const open = (path) => { onClose(); go(path); };
  return (
    <Sheet title="Nova conversa" onClose={onClose}>
      <input type="search" value={typed} onInput={(e) => setTyped(e.target.value)} placeholder="Buscar por nome ou @usuário" aria-label="Buscar pessoa" />
      {!people ? <Loading error={error} onRetry={reload} /> : !people.length ? (
        term ? <p class="muted center">Ninguém encontrado. Só aparecem pessoas que você segue e que seguem você.</p> : (
          <>
            <p class="muted center">Aqui aparecem as pessoas que você segue e que também seguem você.</p>
            <button class="btn ghost" onClick={() => open('/search')}>Procurar pessoas</button>
          </>
        )
      ) : people.map((p) => (
        <button key={p.id} class="card row dm-item" onClick={() => open('/dm/' + p.id)}>
          <Avatar user={face(p)} />
          <span class="grow"><b class="dm-clip">{p.display_name}</b><span class="muted dm-clip">@{p.username}</span></span>
        </button>
      ))}
    </Sheet>
  );
}
