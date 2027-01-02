import { OwnerTag } from '../../ui/owner.jsx';
import { ReportSheet } from '../../ui/report.jsx';
import { canMessage } from '../chat/index.jsx';
import { useEffect, useState } from 'preact/hooks';
import { sb, q, me } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { status } from '../../lib/status.js';
import { Header, Icon, Avatar, Cover, Tabs, Filters, Sheet, Loading, Empty, run, useAsync, toast } from '../../ui/index.jsx';
import { useCursor, useKept, forget, page, PERSON } from './data.js';
import { block } from './PostCard.jsx';
import { Posts, More, Saved } from './lists.jsx';

export const Person = ({ user, onClick, children }) => (
  <div class="row fd-line">
    <Avatar user={user} />
    <button class="fd-plain grow" onClick={() => { onClick?.(); go('/user/' + user.id); }}><b>{user.display_name}</b><OwnerTag id={user.id} /><br /><span class="muted">@{user.username}</span></button>
    {children}
  </div>
);

/** kind: 'followers' ou 'following' */
function Follows({ userId, kind, onClose }) {
  const [mine, other] = kind === 'followers' ? ['following_id', 'follower_id'] : ['follower_id', 'following_id'];
  const list = useCursor((c) => q(page(sb.from('follows').select(`created_at,${other},user:profiles!follows_${other}_fkey(${PERSON})`).eq(mine, userId), c, { key: other })), [userId, kind]);
  return (
    <Sheet title={kind === 'followers' ? 'Seguidores' : 'Seguindo'} onClose={onClose}>
      {list.items.map((f) => <Person key={f[other]} user={f.user} onClick={onClose} />)}
      <More list={list} empty="Ninguém por aqui ainda" />
    </Sheet>
  );
}

function Shelf({ userId }) {
  const [data, reload, error] = useAsync(() => Promise.all(['reading', 'read'].map(async (status) => {
    const { data: rows, count, error: e } = await sb.from('user_books').select('current_page,book:books(*)', { count: 'exact' })
      .eq('user_id', userId).eq('status', status).order('updated_at', { ascending: false }).limit(30);
    if (e) throw new Error(e.message);
    return { rows, count };
  })), [userId]);
  if (!data) return <Loading error={error} onRetry={reload} />;
  return (
    <div class="page">
      {['Lendo agora', 'Lidos'].map((title, i) => (
        <section key={title}>
          <h2>{title} ({data[i].count})</h2>
          {!data[i].rows.length && <p class="muted">Nenhum livro aqui.</p>}
          <div class="fd-shelf">
            {data[i].rows.map(({ book, current_page }) => (
              <button class="fd-plain" key={book.id} onClick={() => go('/book/' + book.id)} aria-label={book.title}>
                <Cover book={book} width={72} />
                {i === 0 && <span class="muted">Pág. {current_page}</span>}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function Profile({ id }) {
  const uid = id || me.id;
  const own = uid === me.id;
  const [tab, setTab] = useState('posts');
  const [sheet, setSheet] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [menu, setMenu] = useState(false);
  const [dm, setDm] = useState(false);
  const [why, setWhy] = useState('');
  const [data, reload, error] = useAsync(async () => {
    const head = (col) => sb.from('follows').select('*', { count: 'exact', head: true }).eq(col, uid);
    const [user, followers, following, follow, blocked] = await Promise.all([
      q(sb.from('profiles').select('*').eq('id', uid).maybeSingle()),
      head('following_id'), head('follower_id'),
      q(sb.from('follows').select('follower_id').eq('follower_id', me.id).eq('following_id', uid)),
      q(sb.from('blocks').select('blocked_id').eq('blocker_id', me.id).eq('blocked_id', uid)),
    ]);
    return { user, followers: followers.count || 0, following: following.count || 0, follows: follow.length > 0, blocked: blocked.length > 0 };
  }, [uid]);

  useEffect(() => { setDm(false); setWhy(''); if (!own) { canMessage(uid).then(setDm); q(sb.rpc('dm_block_reason', { other: uid })).then((r) => setWhy(r || ''), () => {}); } }, [uid, data?.follows]);
  const [suspenso, setSuspenso] = useState(false);
  useEffect(() => { setSuspenso(false); if (!own) q(sb.rpc('profile_suspended', { who: uid })).then((v) => setSuspenso(!!v), () => {}); }, [uid, data?.follows]);
  const header = <Header title="Perfil" noBack={!id}
    right={own ? <>
      {status.admin && <button class="icon" onClick={() => go('/admin')} aria-label="Administração"><Icon name="shield" /></button>}
      <button class="icon" onClick={() => go('/settings')} aria-label="Configurações"><Icon name="gear" /></button>
    </> : data?.user && !data.blocked && <button class="icon" onClick={() => setMenu(true)} aria-label="Mais opções"><Icon name="more" /></button>} />;
  if (!data) return <>{header}<Loading error={error} onRetry={reload} /></>;
  const { user } = data;
  if (!user) return <>{header}<Empty title="Perfil não encontrado" /></>;

  const act = async (fn) => { setBusy(true); await run(fn); forget(); await reload(); setBusy(false); };
  const toggle = () => act(() => q(data.follows
    ? sb.from('follows').delete().eq('follower_id', me.id).eq('following_id', uid)
    : sb.from('follows').insert({ following_id: uid })));
  const unblock = () => act(() => q(sb.from('blocks').delete().eq('blocker_id', me.id).eq('blocked_id', uid)));

  return (
    <>
      {header}
      <div class="page pf-head">
        {suspenso && <p class="notice" role="status">Esse perfil foi suspenso por não seguir as diretrizes.</p>}
        <div class="row">
          <Avatar user={user} size={72} />
          <div class="grow">
            <h2>{user.display_name}</h2>
            <p class="muted">@{user.username}</p>
            <OwnerTag id={user.id} full />
          </div>
        </div>
        {user.bio && <p class="fd-text">{user.bio}</p>}
        <div class="row pf-counts">
          <button class="fd-plain" onClick={() => setSheet('followers')}><b>{data.followers}</b> <span class="muted">seguidores</span></button>
          <button class="fd-plain" onClick={() => setSheet('following')}><b>{data.following}</b> <span class="muted">seguindo</span></button>
        </div>
        {own && <button type="button" class="pro-cta" onClick={() => go('/pro')}><b>⭐ Lendo Pro</b><span>Leia sem anúncios</span></button>}
        {own ? <button class="btn ghost" onClick={() => go('/settings')}>{user.avatar_url ? 'Editar perfil' : 'Escolher avatar'}</button>
          : data.blocked ? <button class="btn ghost" disabled={busy} onClick={unblock}>Desbloquear</button>
            : <div class="row">
              <button class={'btn grow' + (data.follows ? ' ghost' : '')} disabled={busy} onClick={toggle} aria-label={data.follows ? 'Deixar de seguir' : undefined}>{data.follows ? <><Icon name="check" size={18} />Seguindo</> : 'Seguir'}</button>
              {dm ? <button class="btn ghost grow" onClick={() => go('/dm/' + uid)}>Mensagem</button> : why && <button class="btn ghost grow" onClick={() => toast(why)}>Mensagem 🔒</button>}
            </div>}
      </div>
      {data.blocked ? <Empty title="Você bloqueou este usuário">Desbloqueie para ver as publicações.</Empty> : <>
        <Tabs items={[['posts', 'Publicações'], ['shelf', 'Estante'], ...(own ? [['saved', 'Salvos']] : [])]} value={tab} onChange={setTab} />
        {tab === 'posts' ? <Posts key={uid} filter={{ userId: uid }} /> : tab === 'saved' ? <Saved /> : <Shelf userId={uid} />}
      </>}
      {menu && <Sheet title={'@' + user.username} onClose={() => setMenu(false)}>
        <button class="btn ghost" disabled={busy} onClick={async () => { setMenu(false); if (await block(user)) reload(); }}>Bloquear</button>
        <button class="btn ghost" onClick={() => { setMenu(false); setReporting(true); }}>Denunciar</button>
      </Sheet>}
      {reporting && <ReportSheet title={'Denunciar @' + user.username} target={{ reported_user_id: uid }} onClose={() => setReporting(false)} />}
      {sheet && <Follows userId={uid} kind={sheet} onClose={() => setSheet(null)} />}
    </>
  );
}

const ALL = 5;
const clean = (s) => s.replace(/["\\%*]/g, '').trim();

export function Search() {
  const [tab, setTab] = useKept('search-tab', 'all');
  const [input, setInput] = useKept('search-input', '');
  const [term, setTerm] = useState(() => clean(input));
  useEffect(() => { const t = setTimeout(() => setTerm(clean(input)), 350); return () => clearTimeout(t); }, [input]);
  const list = useCursor(async (c) => {
    if (!term) return [];
    const like = `"%${term}%"`;
    const name = `"%${term.replace(/^@/, '')}%"`;
    const books = (size) => q(page(sb.from('books').select('*').or(`title.ilike.${like},author.ilike.${like}`), c, { size }));
    const people = (size) => q(page(sb.from('profiles').select(PERSON + ',created_at').or(`username.ilike.${name},display_name.ilike.${name}`), c, { size }));
    if (tab === 'books') return books();
    if (tab === 'people') return people();
    // Tudo: só os primeiros de cada um; o resto fica no filtro de cada tipo.
    return (await Promise.all([people(ALL), books(ALL)])).flat();
  }, [term, tab], { keep: `search:${tab}:${term}` });
  const found = { people: list.items.filter((x) => x.username), books: list.items.filter((x) => x.title) };
  const row = (x) => x.username
    ? <Person key={x.id} user={x} />
    : <button class="fd-plain row fd-line" key={'b' + x.id} onClick={() => go('/book/' + x.id)}>
      <Cover book={x} width={44} /><span class="grow"><b>{x.title}</b><br /><span class="muted">{x.author}</span></span>
    </button>;
  return (
    <>
      <Header title="Buscar" />
      <div class="page">
        <input type="search" autofocus={!input} placeholder="Pessoas ou livros" value={input} onInput={(e) => setInput(e.target.value)} aria-label="Buscar" />
        {term && <Filters items={[['all', 'Tudo'], ['people', 'Pessoas'], ['books', 'Livros']]} value={tab} onChange={setTab} label="Mostrar" />}
      </div>
      {!term ? <Empty title="O que você procura?">Digite um nome, usuário, título ou autor.</Empty> : (
        <div class="page">
          {tab === 'all' ? [['people', 'Pessoas', 'Ver mais pessoas'], ['books', 'Livros', 'Ver mais livros']].map(([k, title, see]) => found[k].length > 0 && (
            <section key={k} class="fd-found">
              <h3>{title}</h3>
              {found[k].map(row)}
              {found[k].length === ALL && <button type="button" class="btn ghost small" onClick={() => setTab(k)}>{see}</button>}
            </section>
          )) : found[tab].map(row)}
          <More list={list} empty="Nada encontrado" hint={tab === 'books' ? 'A busca mostra livros já cadastrados no Lendo.' : 'Confira o nome digitado.'} />
        </div>
      )}
    </>
  );
}
