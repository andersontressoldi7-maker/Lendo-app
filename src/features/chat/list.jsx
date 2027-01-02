import { OwnerTag } from '../../ui/owner.jsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Avatar, Sheet, Loading, Empty, Filters, useAsync } from '../../ui/index.jsx';
import { useLive } from './live.js';
import { shortWhen } from './time.js';
import { MODERACAO, MODERADORES } from '../support/index.jsx';
import { logo } from '../../ui/index.jsx';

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
  const [typed, setTyped] = useState('');
  const [term, setTerm] = useState('');
  const [only, setOnly] = useState('all');
  useEffect(() => { const t = setTimeout(() => setTerm(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);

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
        <label class="dm-search"><Icon name="search" size={18} /><input type="search" value={typed} onInput={(e) => setTyped(e.target.value)} maxLength={60} placeholder="Buscar pessoas ou mensagens" aria-label="Buscar pessoas ou mensagens" /></label>
        {term ? <Results term={term} only={only} setOnly={setOnly} /> : !rows ? <Loading error={error} onRetry={retry} /> : (
          <>
            {error && <Loading error={error} onRetry={retry} />}
            <ModeratorsEntry />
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
                  <span class="row"><span class="grow dm-clip"><b>{c.display_name}</b><OwnerTag id={c.other_id} /></span><time class="muted">{shortWhen(c.created_at)}</time></span>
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

// Perfil dos moderadores: fica fixo no topo para quem já recebeu algum aviso.
function ModeratorsEntry() {
  const [data] = useAsync(() => q(sb.from('support_tickets').select('id,updated_at,subject').eq('user_id', me.id).in('subject', MODERACAO).order('updated_at', { ascending: false }).limit(1)), []);
  const t = data?.[0];
  if (!t) return null;
  return (
    <button class="card row dm-item" onClick={() => go('/moderadores')}>
      <img src={logo} alt="" width="46" height="46" style={{ borderRadius: '50%' }} />
      <span class="grow">
        <span class="row"><b class="grow dm-clip">{MODERADORES}</b><time class="muted">{shortWhen(t.updated_at)}</time></span>
        <span class="dm-clip dm-preview">{t.subject}</span>
      </span>
    </button>
  );
}

// Procura em quem posso conversar ou já conversei, e no texto de todas as minhas conversas.
async function search(term) {
  const like = '%' + term.replace(/[\\%_]/g, '\\$&') + '%';
  const low = term.toLowerCase().replace(/^@/, '');
  const [contacts, talks, found] = await Promise.all([
    q(sb.rpc('dm_contacts', { term: term.replace(/^@/, '') })),
    q(sb.rpc('dm_conversations', { max_rows: 500 })),
    q(sb.from('direct_messages').select('id,sender_id,recipient_id,content,created_at').ilike('content', like).order('created_at', { ascending: false }).limit(30)),
  ]);
  const people = new Map();
  for (const c of talks) if (c.display_name.toLowerCase().includes(low) || c.username.includes(low)) people.set(c.other_id, { ...c, id: c.other_id });
  for (const c of contacts) people.set(c.id, c);
  const byId = new Map(talks.map((c) => [c.other_id, c]));
  const messages = found.map((m) => ({ ...m, mine: m.sender_id === me.id, other: byId.get(m.sender_id === me.id ? m.recipient_id : m.sender_id) })).filter((m) => m.other);
  return { people: [...people.values()], messages };
}

// Mostra o trecho em volta do que foi procurado.
function Snippet({ text, term }) {
  const i = text.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return text;
  const start = Math.max(0, i - 20);
  return <>{start > 0 && '…'}{text.slice(start, i)}<mark>{text.slice(i, i + term.length)}</mark>{text.slice(i + term.length)}</>;
}

function Results({ term, only, setOnly }) {
  const [data, reload, error] = useAsync(() => search(term), [term]);
  if (!data) return <Loading error={error} onRetry={reload} />;
  if (!data.people.length && !data.messages.length) return <Empty title="Nada encontrado">Tente outro nome ou outra palavra.</Empty>;
  const people = only === 'messages' ? [] : data.people;
  const messages = only === 'people' ? [] : data.messages;
  return (
    <>
      {(only !== 'all' || data.people.length > 0 && data.messages.length > 0) && <Filters items={[['all', 'Tudo'], ['people', 'Pessoas'], ['messages', 'Mensagens']]} value={only} onChange={setOnly} label="Mostrar" />}
      {!people.length && !messages.length && <p class="muted center">Nada em {only === 'people' ? 'Pessoas' : 'Mensagens'} com essa busca.</p>}
      {people.length > 0 && <h3 class="dm-section">Pessoas</h3>}
      {people.map((p) => (
        <button key={p.id} class="card row dm-item" onClick={() => go('/dm/' + p.id)}>
          <Avatar user={face(p)} />
          <span class="grow"><b class="dm-clip">{p.display_name}</b><span class="muted dm-clip">@{p.username}</span></span>
        </button>
      ))}
      {messages.length > 0 && <h3 class="dm-section">Mensagens</h3>}
      {messages.map((m) => (
        <button key={'m' + m.id} class="card row dm-item" onClick={() => go('/dm/' + m.other.other_id)}>
          <Avatar user={face(m.other)} />
          <span class="grow">
            <span class="row"><b class="grow dm-clip">{m.other.display_name}</b><time class="muted">{shortWhen(m.created_at)}</time></span>
            <span class="dm-clip dm-preview">{m.mine ? 'Você: ' : ''}<Snippet text={m.content} term={term} /></span>
          </span>
        </button>
      ))}
    </>
  );
}

function NewChat({ onClose }) {
  const [typed, setTyped] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => { const t = setTimeout(() => setTerm(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);
  const [people, reload, error] = useAsync(() => q(sb.rpc('dm_contacts', { term })), [term]);
  const [only, setOnly] = useState('all');
  const [talks] = useAsync(() => q(sb.rpc('dm_conversations', { max_rows: 500 })), []);
  const talked = new Set(talks?.map((c) => c.other_id));
  const shown = only === 'all' || !term ? people : people?.filter((p) => talked.has(p.id) === (only === 'old'));
  // Só faz sentido quando há os dois tipos no resultado.
  const mixed = talks && people?.some((p) => talked.has(p.id)) && people.some((p) => !talked.has(p.id));
  const open = (path) => { onClose(); go(path); };
  return (
    <Sheet title="Nova conversa" onClose={onClose}>
      <input type="search" value={typed} onInput={(e) => setTyped(e.target.value)} placeholder="Buscar por nome ou @usuário" aria-label="Buscar pessoa" />
      {term && (mixed || only !== 'all') && <Filters items={[['all', 'Todos'], ['old', 'Já conversei'], ['new', 'Sem conversa']]} value={only} onChange={setOnly} />}
      {people?.length > 0 && !shown.length && <p class="muted center">Ninguém nesse filtro.</p>}
      {!people ? <Loading error={error} onRetry={reload} /> : !people.length ? (
        term ? <p class="muted center">Ninguém encontrado. Só aparecem pessoas que você segue e que seguem você.</p> : (
          <>
            <p class="muted center">Aqui aparecem as pessoas que você segue e que também seguem você.</p>
            <button class="btn ghost" onClick={() => open('/search')}>Procurar pessoas</button>
          </>
        )
      ) : shown.map((p) => (
        <button key={p.id} class="card row dm-item" onClick={() => open('/dm/' + p.id)}>
          <Avatar user={face(p)} />
          <span class="grow"><b class="dm-clip">{p.display_name}</b><span class="muted dm-clip">@{p.username}</span></span>
        </button>
      ))}
    </Sheet>
  );
}
