import { fail } from '../../ui/validate.js';
import { useEffect, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Avatar, Cover, Tabs, Loading, Empty } from '../../ui/index.jsx';
import { PAGE, usePaged, More, useBusy, replace, hoje, dataBR, membros, rotulo, tom } from './util.jsx';

const FIELDS = '*, books!groups_current_book_id_fkey(id,title,author,cover_url), group_members(user_id,profiles!group_members_user_id_fkey(display_name,avatar_url))';
let lastTab = 'mine';

const GroupCard = ({ g }) => (
  <button class="card g-card" onClick={() => go('/group/' + g.id)}>
    <span class={'g-card-top ' + tom(g)}>
      {g.cover_url ? <img src={g.cover_url} alt="" loading="lazy" /> : <b aria-hidden="true">{g.name.trim()[0]?.toUpperCase()}</b>}
      <span class="g-tag">{g.is_closed && <Icon name="lock" size={12} />}{rotulo(g)}</span>
    </span>
    <span class="g-card-body">
      <span class="grow">
        <b class="g-clip g-card-name">{g.name}</b>
        {g.books && <span class="context g-clip">Lendo: {g.books.title}</span>}
        {g.ends_at && <span class="muted g-clip">{g.ends_at < hoje() ? 'Encerrada em' : 'Termina em'} {dataBR(g.ends_at)}</span>}
        <span class="g-card-who">
          <span class="g-faces">{(g.group_members || []).slice(0, 4).map((m) => <Avatar key={m.user_id} user={{ ...m.profiles }} size={26} />)}</span>
          <span class="muted">{membros(g.members_count)}</span>
        </span>
      </span>
      {g.books && <Cover book={g.books} width={46} />}
    </span>
  </button>
);

const List = ({ list, map = (x) => x, title, children }) => {
  if (!list.items) return <Loading error={list.error} onRetry={list.reload} />;
  if (!list.items.length) return <Empty title={title}>{children}</Empty>;
  return <>{list.items.map(map).filter(Boolean).map((g) => <GroupCard key={g.id} g={g} />)}<More list={list} /></>;
};

function Mine() {
  const list = usePaged(async (last) => {
    let s = sb.from('group_members').select(`group_id, joined_at, groups(${FIELDS})`).eq('user_id', me.id)
      .order('joined_at', { ascending: false }).order('group_id', { ascending: false }).limit(PAGE).limit(4, { referencedTable: 'groups.group_members' });
    if (last) s = s.or(`joined_at.lt."${last.joined_at}",and(joined_at.eq."${last.joined_at}",group_id.lt.${last.group_id})`);
    return q(s);
  });
  return <List list={list} map={(r) => r.groups} title="Você ainda não está em um grupo">Toque em "Entrar em um grupo" ou crie o seu.</List>;
}

/** Grupos abertos (ou maratonas em andamento), do maior para o menor. */
function Discover({ kind }) {
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => { const t = setTimeout(() => setTerm(text.trim()), 350); return () => clearTimeout(t); }, [text]);
  const list = usePaged(async (last) => {
    let s = sb.from('groups').select(FIELDS).eq('kind', kind).eq('is_closed', false)
      .order('members_count', { ascending: false }).order('id', { ascending: false }).limit(PAGE).limit(4, { referencedTable: 'group_members' });
    if (kind === 'marathon') s = s.gte('ends_at', hoje());
    if (term) s = s.ilike('name', `%${term.replace(/[\\%_]/g, '\\$&')}%`);
    if (last) s = s.or(`members_count.lt.${last.members_count},and(members_count.eq.${last.members_count},id.lt.${last.id})`);
    return q(s);
  }, [kind, term]);
  return (
    <>
      <input type="search" placeholder="Buscar por nome" aria-label="Buscar por nome" value={text} onInput={(e) => setText(e.target.value)} />
      <List list={list} title={term ? 'Nada encontrado' : kind === 'marathon' ? 'Nenhuma maratona aberta agora' : 'Nenhum grupo aberto ainda'}>
        {term ? 'Tente outro nome.' : 'Que tal criar a primeira?'}
      </List>
    </>
  );
}

export function GroupsHome() {
  const [tab, setTab] = useState(lastTab);
  const change = (t) => { lastTab = t; setTab(t); };
  return (
    <>
      <Header title="Grupos" noBack />
      <Tabs items={[['mine', 'Meus grupos'], ['find', 'Descobrir'], ['marathon', 'Maratonas']]} value={tab} onChange={change} />
      <div class="page">
        <button class="btn" onClick={() => go('/group-new?kind=' + (tab === 'marathon' ? 'marathon' : 'club'))}>
          <Icon name="plus" size={18} />{tab === 'marathon' ? 'Criar maratona' : 'Criar clube'}
        </button>
        <button class="btn ghost" onClick={() => go('/join')}><Icon name="users" size={18} />Entrar em um grupo</button>
        {tab === 'mine' ? <Mine /> : <Discover key={tab} kind={tab === 'find' ? 'club' : 'marathon'} />}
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
        <Discover kind="club" />
      </div>
    </>
  );
}
