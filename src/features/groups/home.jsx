import { BuddyButton } from '../shelf/Buddy.jsx';
import { fail } from '../../ui/validate.js';
import { useEffect, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Avatar, Tabs, Loading, Empty } from '../../ui/index.jsx';
import { PAGE, usePaged, More, useBusy, replace, hoje, dataBR, membros, tom } from './util.jsx';
import { GENRES, PACES, emoji, paceName } from './styles.js';

const FIELDS = '*, books!groups_current_book_id_fkey(id,title,author,cover_url), group_members(user_id,profiles!group_members_user_id_fkey(display_name,avatar_url))';
let lastTab = 'mine';
let lastFilter = { genre: '', pace: '' };

const GroupRow = ({ g }) => (
  <button class="card g-row" onClick={() => go('/group/' + g.id)}>
    <span class={'g-thumb ' + tom(g)}>
      {g.cover_url ? <img src={g.cover_url} alt="" loading="lazy" /> : <b aria-hidden="true">{emoji(g.genre) || g.name.trim()[0]?.toUpperCase()}</b>}
    </span>
    <span class="grow">
      <b class="g-clip g-row-name">{g.is_closed && <Icon name="lock" size={13} />}{g.name}</b>
      {g.books && <span class="context g-clip">Lendo: {g.books.title}</span>}
      {g.ends_at && <span class="muted g-clip">{g.ends_at < hoje() ? 'Encerrada em' : 'Termina em'} {dataBR(g.ends_at)}</span>}
      <span class="g-pills">{g.genre && <i>{g.genre}</i>}{g.pace && <i class={g.pace === 'week' ? 'hot' : ''}>{paceName(g.pace)}</i>}</span>
      <span class="g-card-who">
        <span class="g-faces">{(g.group_members || []).slice(0, 4).map((m) => <Avatar key={m.user_id} user={{ ...m.profiles }} size={22} />)}</span>
        <span class="muted">{membros(g.members_count)}</span>
      </span>
    </span>
  </button>
);

const List = ({ list, map = (x) => x, title, children }) => {
  if (!list.items) return <Loading error={list.error} onRetry={list.reload} />;
  if (!list.items.length) return <Empty title={title}>{children}</Empty>;
  return <>{list.items.map(map).filter(Boolean).map((g) => <GroupRow key={g.id} g={g} />)}<More list={list} /></>;
};

function Mine({ onDiscover }) {
  const list = usePaged(async (last) => {
    let s = sb.from('group_members').select(`group_id, joined_at, groups(${FIELDS})`).eq('user_id', me.id)
      .order('joined_at', { ascending: false }).order('group_id', { ascending: false }).limit(PAGE).limit(4, { referencedTable: 'groups.group_members' });
    if (last) s = s.or(`joined_at.lt."${last.joined_at}",and(joined_at.eq."${last.joined_at}",group_id.lt.${last.group_id})`);
    return q(s);
  });
  return <List list={list} map={(r) => r.groups} title="Você ainda não está em um grupo">{onDiscover && <button type="button" class="btn" onClick={onDiscover}>Descobrir grupos</button>}</List>;
}

/** Grupos abertos (ou maratonas em andamento), do maior para o menor, com os filtros escolhidos. */
function Results({ kind, term = '', genre = '', pace = '' }) {
  const list = usePaged(async (last) => {
    let s = sb.from('groups').select(FIELDS).eq('is_closed', false)
      .order('members_count', { ascending: false }).order('id', { ascending: false }).limit(PAGE).limit(4, { referencedTable: 'group_members' });
    if (kind) s = s.eq('kind', kind);
    if (kind === 'marathon') s = s.gte('ends_at', hoje());
    if (genre) s = s.eq('genre', genre);
    if (pace) s = s.eq('pace', pace);
    if (term) s = s.ilike('name', `%${term.replace(/[\\%_]/g, '\\$&')}%`);
    if (last) s = s.or(`members_count.lt.${last.members_count},and(members_count.eq.${last.members_count},id.lt.${last.id})`);
    return q(s);
  }, [kind, term, genre, pace]);
  return (
    <List list={list} title={term || genre || pace ? 'Nada por aqui ainda' : kind === 'marathon' ? 'Nenhuma maratona aberta agora' : 'Nenhum grupo aberto ainda'}>
      {term ? (genre || pace ? 'Tente outro nome ou tire os filtros.' : 'Tente outro nome.') : 'Que tal criar o primeiro?'}
    </List>
  );
}

/** Achar um grupo: por estilo, por ritmo ou só olhando os mais movimentados. */
function Discover({ filter, set }) {
  const { genre, pace } = filter;
  return (
    <>
      <div class="g-chips" role="group" aria-label="Ritmo de leitura">
        {PACES.map(([k, label]) => <button type="button" key={k} class={'chip' + (pace === k ? ' on' : '')} aria-pressed={pace === k} onClick={() => set({ ...filter, pace: pace === k ? '' : k })}>{label}</button>)}
      </div>
      {!genre && !pace && (
        <>
          <button type="button" class="g-weekly" onClick={() => set({ genre: '', pace: 'week' })}>
            <b>📅 Um livro por semana</b><span>Entre num grupo com data para terminar e leia junto.</span>
          </button>
          <h2>Qual é o seu estilo?</h2>
          <div class="g-genres">{GENRES.map(([g, icon]) => <button type="button" key={g} onClick={() => set({ ...filter, genre: g })}><span aria-hidden="true">{icon}</span>{g}</button>)}</div>
          <h2>Mais movimentados</h2>
        </>
      )}
      {(genre || pace) && (
        <div class="row">
          <h2 class="grow">{genre || paceName(pace)}</h2>
          <button type="button" class="btn small ghost" onClick={() => set({ genre: '', pace: '' })}>Limpar filtros</button>
        </div>
      )}
      <Results key={genre + pace} kind="club" genre={genre} pace={pace} />
    </>
  );
}

export function GroupsHome() {
  const [tab, setTab] = useState(lastTab);
  const [filter, setFilter] = useState(lastFilter);
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [only, setOnly] = useState({ genre: '', pace: '' }); // filtros da busca, separados dos do Descobrir
  useEffect(() => { const t = setTimeout(() => setTerm(text.trim()), 350); return () => clearTimeout(t); }, [text]);
  const change = (t) => { lastTab = t; setTab(t); };
  const pick = (f) => { lastFilter = f; setFilter(f); };
  return (
    <>
      <Header title="Grupos" noBack right={<>
        <BuddyButton />
        <button type="button" class="btn small" onClick={() => go('/group-new?kind=' + (tab === 'marathon' ? 'marathon' : 'club'))}>
          <Icon name="plus" size={18} />{tab === 'marathon' ? 'Criar maratona' : 'Criar grupo'}
        </button>
      </>} />
      <div class="page g-find">
        <input type="search" placeholder="Buscar grupo pelo nome" aria-label="Buscar grupo pelo nome" value={text} onInput={(e) => setText(e.target.value)} />
        {term && (
          <div class="row">
            <select class="pick grow" aria-label="Estilo" value={only.genre} onChange={(e) => setOnly({ ...only, genre: e.target.value })}>
              <option value="">Todo estilo</option>{GENRES.map(([g]) => <option key={g} value={g}>{g}</option>)}
            </select>
            <select class="pick grow" aria-label="Ritmo" value={only.pace} onChange={(e) => setOnly({ ...only, pace: e.target.value })}>
              <option value="">Todo ritmo</option>{PACES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
        )}
      </div>
      {!term && <Tabs items={[['mine', 'Meus grupos'], ['find', 'Descobrir'], ['marathon', 'Maratonas']]} value={tab} onChange={change} />}
      <div class="page">
        {term ? <Results key={'busca' + only.genre + only.pace} term={term} genre={only.genre} pace={only.pace} /> : (
          <>
            {tab === 'mine' ? <Mine onDiscover={() => change('find')} /> : tab === 'find' ? <Discover filter={filter} set={pick} /> : <Results key="maratona" kind="marathon" />}
            <button type="button" class="btn ghost" onClick={() => go('/join')}><Icon name="users" size={18} />Tenho um convite</button>
          </>
        )}
      </div>
    </>
  );
}

export function Join({ code = '' }) {
  const [value, setValue] = useState(code.toUpperCase());
  const [busy, act] = useBusy();
  const submit = (e) => {
    e.preventDefault();
    act(async () => {
      try { replace('/group/' + await q(sb.rpc('join_group', { invite: value.trim() }))); }
      catch (err) { fail('.g-code', err.message); }
    });
  };
  return (
    <>
      <Header title="Entrar em um grupo" />
      <form class="page" onSubmit={submit}>
        <h2>Recebeu um convite?</h2>
        <label class="field">Código do convite
          <input class="g-code" data-required="Digite o código do convite que você recebeu." value={value} required maxLength={20} autocapitalize="characters" autocomplete="off" spellcheck={false}
            onInput={(e) => setValue(e.target.value.toUpperCase().replace(/\s/g, ''))} />
        </label>
        <p class="muted">O convite vale por 7 dias. Peça um novo se este não funcionar.</p>
        <button class="btn" disabled={busy}>Entrar no grupo</button>
      </form>
      <div class="page">
        <h2>Grupos abertos</h2>
        <Results kind="club" />
      </div>
    </>
  );
}
