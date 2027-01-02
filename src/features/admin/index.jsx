// Administração: só aparece para quem o dono definiu. O banco confere a permissão em cada ação.
import { useEffect, useState } from 'preact/hooks';
import { sb, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Avatar, Sheet, Loading, Empty, Filters, useAsync, confirmar, toast, run } from '../../ui/index.jsx';
import { fail } from '../../ui/validate.js';
import { status } from '../../lib/status.js';
import { Thread, STATUS, stamp } from '../support/index.jsx';
import './admin.css';

const rpc = (name, args) => q(sb.rpc(name, args));
const TIPO = { post: 'Publicação', message: 'Mensagem de grupo', user: 'Usuário', dm: 'Mensagem privada', publication: 'Livro publicado', review: 'Avaliação de livro' };
const dmy = (s) => (s ? new Date(s.length === 10 ? s + 'T12:00' : s).toLocaleDateString('pt-BR') : 'nunca');
let lastTab = 'painel';

/** Carrega e mostra: estado de carregando, erro e vazio iguais em todas as abas. */
function Load({ fn, deps = [], empty, children }) {
  const [data, reload, error] = useAsync(fn, deps);
  if (!data) return <Loading error={error} onRetry={reload} />;
  if (empty && !data.length) return <Empty title={empty} />;
  return children(data, reload);
}

const Search = ({ value, onInput, label }) => <input type="search" placeholder={label} aria-label={label} value={value} onInput={(e) => onInput(e.target.value)} />;
function useTerm() {
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => { const t = setTimeout(() => setTerm(text.trim()), 350); return () => clearTimeout(t); }, [text]);
  return [text, setText, term];
}

function Chart({ days, field, title }) {
  const max = Math.max(1, ...days.map((d) => d[field]));
  return (
    <div class="card">
      <h3>{title}</h3>
      <div class="ad-chart">{days.map((d) => (
        <div key={d.day} title={`${dmy(d.day)}: ${d[field]}`}><span>{d[field] || ''}</span><i style={{ height: (d[field] / max) * 64 + 2 + 'px' }} /><small>{d.day.slice(8)}</small></div>
      ))}</div>
    </div>
  );
}

const Dashboard = ({ open }) => (
  <Load fn={() => rpc('admin_dashboard')}>{(d) => (
    <>
      <div class="ad-stats">
        <button class={'card' + (d.reports_open ? ' alerta' : '')} onClick={() => open('denuncias')}><b>{d.reports_open}</b><span>denúncias abertas</span></button>
        <button class={'card' + (d.support_open ? ' alerta' : '')} onClick={() => open('suporte')}><b>{d.support_open}</b><span>pedidos de suporte</span></button>
        <button class="card" onClick={() => open('usuarios')}><b>{d.users}</b><span>usuários</span></button>
        <div class="card"><b>{d.new_7d}</b><span>novos em 7 dias</span></div>
        <div class="card"><b>{d.active_today}</b><span>ativos hoje</span></div>
        <div class="card"><b>{d.active_7d}</b><span>ativos em 7 dias</span></div>
        <div class="card"><b>{d.active_30d}</b><span>ativos em 30 dias</span></div>
        <div class="card"><b>{d.posts_7d}</b><span>posts em 7 dias ({d.posts} no total)</span></div>
        <button class="card" onClick={() => open('grupos')}><b>{d.groups}</b><span>grupos</span></button>
        <div class="card"><b>{d.suspended}</b><span>contas suspensas</span></div>
        <div class="card"><b>{d.reports_resolved_30d}</b><span>resolvidas em 30 dias</span></div>
      </div>
      <Chart days={d.days} field="active" title="Usuários ativos por dia" />
      <Chart days={d.days} field="new" title="Novas contas por dia" />
      {d.categories.length > 0 && <div class="card"><h3>Denúncias abertas por motivo</h3>{d.categories.map((c) => <p key={c.name} class="row"><span class="grow">{c.name}</span><b>{c.total}</b></p>)}</div>}
    </>
  )}</Load>
);

/** Suspender ou excluir uma conta, sempre com o motivo registrado. */
function UserSheet({ user, onClose, onDone }) {
  const [why, setWhy] = useState('');
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  async function act(fn, message) {
    setBusy(true);
    const ok = await run(async () => { await fn(); return true; });
    setBusy(false);
    if (ok) { toast(message); onClose(); onDone(); }
  }
  const suspend = () => {
    if (!why.trim()) return fail('[data-f=motivo]', 'Escreva o motivo. A pessoa vai ver.');
    act(() => rpc('admin_suspend', { target: user.id, days: days || null, why: why.trim() }), 'Conta suspensa');
  };
  const remove = async () => {
    if (!(await confirmar(`Excluir a conta de @${user.username} e tudo que ela publicou? Não dá para desfazer.`, 'Excluir'))) return;
    act(() => rpc('admin_delete_user', { target: user.id, why: why.trim() }), 'Conta excluída');
  };
  return (
    <Sheet title={'@' + user.username} onClose={onClose}>
      {user.suspended && <button class="btn" disabled={busy} onClick={() => act(() => rpc('admin_unsuspend', { target: user.id }), 'Conta reativada')}>Reativar conta</button>}
      <label class="field">Motivo<textarea data-f="motivo" maxLength={300} value={why} onInput={(e) => setWhy(e.target.value)} /></label>
      <div class="segment">{[[1, '1 dia'], [7, '7 dias'], [30, '30 dias'], [0, 'Sem prazo']].map(([v, l]) => <button type="button" key={v} class={days === v ? 'on' : ''} onClick={() => setDays(v)}>{l}</button>)}</div>
      <button class="btn ghost" disabled={busy} onClick={suspend}>Suspender conta</button>
      <button class="btn danger" disabled={busy} onClick={remove}>Excluir conta</button>
      <button class="btn ghost" onClick={() => go('/user/' + user.id)}>Ver perfil</button>
    </Sheet>
  );
}

function Reports() {
  const [done, setDone] = useState(false);
  return (
    <>
      <div class="segment"><button class={done ? '' : 'on'} onClick={() => setDone(false)}>Abertas</button><button class={done ? 'on' : ''} onClick={() => setDone(true)}>Resolvidas</button></div>
      {done ? <ResolvedReports /> : <OpenReports />}
    </>
  );
}

// As resolvidas saem do registro da administração: decisão, motivo, quem decidiu e quando.
const ResolvedReports = () => (
  <Load fn={async () => (await rpc('admin_history')).filter((l) => l.action === 'removeu' || l.action === 'manteve')} empty="Nenhuma denúncia resolvida">{(list) => list.map((l) => {
    const [kind, ref] = l.target.split(' ');
    return (
      <div key={l.id} class="card">
        <p><b>{TIPO[kind] || kind}</b> · {l.action === 'removeu' ? 'apagado' : 'mantido'}</p>
        {l.details && <p class="muted">Motivo: {l.details}</p>}
        <p class="muted">Por @{l.admin_name} · {stamp(l.created_at)}</p>
        {kind === 'post' && l.action === 'manteve' && <button class="btn ghost small" onClick={() => go('/post/' + ref)}>Ver publicação</button>}
      </div>
    );
  })}</Load>
);

function OpenReports() {
  const [target, setTarget] = useState(null);
  return (
    <Load fn={() => rpc('admin_reports')} empty="Nenhuma denúncia aberta">{(items, reload) => <>
      {items.map((r) => {
        const moderate = async (remove) => {
          const msg = remove ? (r.kind === 'user' ? `Excluir a conta de @${r.author} e tudo que ela publicou?` : 'Apagar este conteúdo?') : 'Manter e encerrar a denúncia?';
          if (!(await confirmar(msg, remove ? 'Apagar' : 'Manter'))) return;
          await run(async () => { await rpc('admin_moderate', { kind: r.kind, target: r.target, remove }); toast(remove ? 'Apagado' : 'Denúncia encerrada'); reload(); });
        };
        return (
          <article key={r.kind + r.target} class={'card ad-report' + (r.urgent ? ' urgente' : '')}>
            {r.urgent && <p class="ad-tag">Prioridade</p>}
            <p class="context">{TIPO[r.kind]} de @{r.author} · {r.total} {r.total === 1 ? 'denúncia' : 'denúncias'} · {stamp(r.last_at)}{r.suspended && ' · suspenso'}</p>
            {r.content && <p class="ad-content">{r.content}</p>}
            {r.media_url && <img src={r.media_url} alt="Imagem denunciada" />}
            <p class="muted ad-pre">{r.reasons}</p>
            <div class="actions">
              <button class="btn danger small" onClick={() => moderate(true)}>{r.kind === 'user' ? 'Excluir conta' : 'Apagar conteúdo'}</button>
              <button class="btn ghost small" onClick={() => moderate(false)}>Manter</button>
              {r.kind !== 'user' && <button class="btn danger small" onClick={async () => {
                if (!(await confirmar('Grave e comprovado (criança ou conteúdo adulto)? O conteúdo é apagado e a conta suspensa para sempre. Caso com criança também deve ser levado à polícia (Disque 100).', 'Suspender'))) return;
                await run(async () => {
                  await rpc('admin_moderate', { kind: r.kind, target: r.target, remove: true });
                  await rpc('admin_suspend', { target: r.author_id, days: null, why: 'Violação grave das diretrizes' });
                  toast('Conta suspensa'); reload();
                });
              }}>Grave: suspender para sempre</button>}
              <button class="btn ghost small" onClick={() => setTarget({ id: r.author_id, username: r.author, suspended: r.suspended, reload })}>Suspender autor</button>
              <button class="btn ghost small" onClick={() => go('/user/' + r.author_id)}>Ver perfil</button>
              {r.kind === 'post' && <button class="btn ghost small" onClick={() => go('/post/' + r.target)}>Ver publicação</button>}
              {r.kind === 'publication' && <button class="btn ghost small" onClick={() => go('/obra/' + r.target)}>Ler o livro</button>}
            </div>
          </article>
        );
      })}
      {target && <UserSheet user={target} onClose={() => setTarget(null)} onDone={target.reload} />}
    </>}</Load>
  );
}

const USER_FILTERS = [['all', 'Todos'], ['reports', 'Denunciados'], ['suspended', 'Suspensos'], ['is_admin', 'Admins']];
const GROUP_FILTERS = [['all', 'Todos'], ['club', 'Clubes'], ['marathon', 'Maratonas'], ['closed', 'Fechados']];
const inGroup = (g, k) => k === 'all' || (k === 'closed' ? g.is_closed : g.kind === k);

function Users() {
  const [only, setOnly] = useState('all');
  // Com filtro, pede o máximo que o banco entrega (500), para não olhar só os 100 mais novos.
  const max = only === 'all' ? 100 : 500;
  const [text, setText, term] = useTerm();
  const [picked, setPicked] = useState(null);
  return (
    <>
      <Search value={text} onInput={setText} label="Buscar por nome, usuário ou e-mail" />
      <Filters items={USER_FILTERS} value={only} onChange={setOnly} />
      <Load key={term + max} fn={() => rpc('admin_users', { term, max_rows: max })} deps={[term, max]} empty="Ninguém encontrado">{(users, reload) => <>
        {only !== 'all' && !users.some((u) => u[only]) && <Empty title="Ninguém nesse filtro" />}
        {users.filter((u) => only === 'all' || u[only]).map((u) => (
          <button key={u.id} class="card row ad-user" onClick={() => setPicked({ ...u, reload })}>
            <Avatar user={{ display_name: u.display_name, avatar_url: u.avatar_url }} />
            <span class="grow">
              <b>{u.display_name} <span class="muted">@{u.username}</span></b>
              <span class="muted">{u.email}</span>
              <span class="muted">Entrou {dmy(u.created_at)} · ativo {dmy(u.last_active)} · {u.posts} posts{u.reports > 0 && ` · ${u.reports} denúncias`}</span>
              {u.suspended && <span class="ad-tag">Suspensa {u.suspended_until ? 'até ' + dmy(u.suspended_until) : 'sem prazo'}</span>}
              {u.is_admin && <span class="ad-tag ok">Administrador</span>}
            </span>
          </button>
        ))}
        {picked && <UserSheet user={picked} onClose={() => setPicked(null)} onDone={picked.reload} />}
      </>}</Load>
    </>
  );
}

function Groups() {
  const [text, setText, term] = useTerm();
  const [only, setOnly] = useState('all');
  return (
    <>
      <Search value={text} onInput={setText} label="Buscar grupo" />
      <Filters items={GROUP_FILTERS} value={only} onChange={setOnly} />
      <Load key={term} fn={() => rpc('admin_groups', { term })} deps={[term]} empty="Nenhum grupo">{(groups, reload) => !groups.some((g) => inGroup(g, only)) ? <Empty title="Nenhum grupo nesse filtro" /> : groups.filter((g) => inGroup(g, only)).map((g) => (
        <div key={g.id} class="card row">
          <span class="grow">
            <b>{g.name}</b>
            <span class="muted ad-line">{g.kind === 'marathon' ? 'Maratona' : 'Clube'} · {g.is_closed ? 'fechado' : 'aberto'} · {g.members} {g.members === 1 ? 'membro' : 'membros'}</span>
            <span class="muted ad-line">Dono: @{g.owner} · criado {dmy(g.created_at)}</span>
          </span>
          <button class="btn ghost small" onClick={async () => {
            if (!(await confirmar(`Excluir o grupo "${g.name}" e todas as conversas dele?`, 'Excluir'))) return;
            await run(async () => { await rpc('admin_delete_group', { gid: g.id, why: '' }); toast('Grupo excluído'); reload(); });
          }}>Excluir</button>
        </div>
      ))}</Load>
    </>
  );
}

const CONTESTAVEIS = ['Sua denúncia foi analisada', 'Conteúdo removido pela moderação', 'Sua conta foi suspensa'];

// Cópia do que a moderação removeu, para decidir a contestação.
function Removed({ what }) {
  const [data] = useAsync(() => rpc('admin_removed', { what }), [what]);
  const c = data?.[0];
  return c ? <div class="card"><p class="muted">Conteúdo removido</p><p class="ad-content">{c.content}</p>{c.media_url && <img src={c.media_url} alt="Imagem removida" style={{ maxWidth: '100%' }} />}</div> : null;
}

// Quem não concordou com uma decisão da moderação (denunciante ou autor) e respondeu ao aviso.
const Appeals = () => (
  <Load fn={() => rpc('admin_appeals')} empty="Nenhuma contestação">{(list) => list.map((t) => (
    <button key={t.id} class="card sp-item" onClick={() => go('/admin/ticket/' + t.id)}>
      <b>{t.subject === CONTESTAVEIS[0] ? 'Denunciante não concordou' : 'Autor não concordou'}</b>
      <span class="muted">@{t.username}</span><span class="muted">{STATUS[t.status]} · {stamp(t.updated_at)}</span>
    </button>
  ))}</Load>
);

function Tickets() {
  const [view, setView] = useState('open');
  const load = async () => {
    const list = await rpc('admin_tickets', { only_open: view === 'open' });
    const geral = list.filter((t) => !CONTESTAVEIS.includes(t.subject));
    return view === 'done' ? geral.filter((t) => t.status !== 'open') : geral;
  };
  return (
    <>
      <div class="segment">{[['open', 'Abertos'], ['done', 'Respondidos'], ['all', 'Todos']].map(([k, l]) => <button key={k} class={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>)}</div>
      <Load key={view} fn={load} deps={[view]} empty="Nenhum pedido">{(list) => list.map((t) => (
        <button key={t.id} class="card sp-item" onClick={() => go('/admin/ticket/' + t.id)}>
          <b>{t.subject}</b><span class="muted">@{t.username} · {t.email}</span><span class="muted">{STATUS[t.status]} · {stamp(t.updated_at)}</span>
        </button>
      ))}</Load>
    </>
  );
}

function AdminTicket({ id }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [data, reload, error] = useAsync(async () => {
    const [ticket, messages] = await Promise.all([
      q(sb.from('support_tickets').select('*').eq('id', id).maybeSingle()),
      q(sb.from('support_messages').select('*').eq('ticket_id', id).order('id').limit(200)),
    ]);
    return { ticket, messages };
  }, [id]);
  async function reply(close) {
    if (!close && !text.trim()) return fail('[data-f=resposta]', 'Escreva a resposta.');
    setBusy(true);
    await run(async () => { await rpc('admin_reply', { ticket: Number(id), content: text, close }); setText(''); toast(close ? 'Pedido encerrado' : 'Resposta enviada'); reload(); });
    setBusy(false);
  }
  return (
    <>
      <Header title={data?.ticket?.subject || 'Pedido'} />
      <div class="page">
        {!data ? <Loading error={error} onRetry={reload} /> : <>
          {data.ticket?.ref?.startsWith('post ') && (
            <div class="actions">
              <button class="btn ghost small" onClick={() => go('/post/' + data.ticket.ref.slice(5))}>Ver publicação</button>
              {data.ticket.subject === CONTESTAVEIS[0] && data.ticket.status === 'open' && <button class="btn danger small" onClick={async () => {
                if (!(await confirmar('Apagar esta publicação?', 'Apagar'))) return;
                await run(async () => { await rpc('admin_moderate', { kind: 'post', target: data.ticket.ref.slice(5), remove: true }); toast('Apagado'); reload(); });
              }}>Apagar publicação</button>}
            </div>
          )}
          {data.ticket?.ref && <Removed what={data.ticket.ref} />}
          {CONTESTAVEIS.indexOf(data.ticket?.subject) > 0 && data.ticket.status === 'open' && <button class="btn" onClick={async () => {
            if (!(await confirmar('Aceitar a contestação? O aviso é retirado e a conta é reativada.', 'Aceitar'))) return;
            await run(async () => { await rpc('admin_accept_appeal', { ticket: Number(id) }); toast('Contestação aceita'); reload(); });
          }}>Aceitar contestação</button>}
          <Thread messages={data.messages} mine team={CONTESTAVEIS.includes(data.ticket?.subject) ? 'Lendo · Moderadores' : undefined} />
          <textarea data-f="resposta" maxLength={1000} value={text} onInput={(e) => setText(e.target.value)} placeholder="Resposta" aria-label="Resposta" />
          <button class="btn" disabled={busy} onClick={() => reply(false)}>Responder</button>
          <button class="btn ghost" disabled={busy} onClick={() => reply(true)}>Encerrar pedido</button>
        </>}
      </div>
    </>
  );
}

function Notices() {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  return (
    <Load fn={() => q(sb.from('announcements').select('*').order('id', { ascending: false }).limit(30))}>{(list, reload) => <>
      <div class="card sp-form">
        <h3>Novo aviso para todos</h3>
        <label class="field">Título<input data-f="titulo" maxLength={80} value={title} onInput={(e) => setTitle(e.target.value)} /></label>
        <label class="field">Texto<textarea data-f="texto" maxLength={500} value={body} onInput={(e) => setBody(e.target.value)} /></label>
        <button class="btn" onClick={async () => {
          if (!title.trim()) return fail('[data-f=titulo]', 'Escreva o título.');
          if (!body.trim()) return fail('[data-f=texto]', 'Escreva o texto do aviso.');
          if (!(await confirmar('Mostrar este aviso para todos os usuários?', 'Publicar'))) return;
          await run(async () => { await rpc('admin_announce', { title, body }); setTitle(''); setBody(''); toast('Aviso publicado'); reload(); });
        }}>Publicar aviso</button>
      </div>
      {list.map((a) => (
        <div key={a.id} class="card">
          <b>{a.title}</b><p class="ad-pre">{a.body}</p>
          <button class="btn ghost small" onClick={() => run(async () => { await rpc('admin_remove_announcement', { aid: a.id }); reload(); })}>Remover</button>
        </div>
      ))}
    </>}</Load>
  );
}

function Team() {
  const [text, setText, term] = useTerm();
  return (
    <Load fn={() => rpc('admin_team')}>{(team, reload) => {
      const set = async (u, make) => {
        if (!(await confirmar(make ? `Tornar @${u.username} administrador?` : `Tirar @${u.username} da administração?`, 'Confirmar'))) return;
        await run(async () => { await rpc('admin_set_admin', { target: u.id, make }); toast('Equipe atualizada'); setText(''); reload(); });
      };
      return <>
        {team.map((u) => (
          <div key={u.id} class="card row">
            <span class="grow"><b>{u.display_name}</b><span class="muted ad-line">@{u.username} · {u.email}</span></span>
            {u.is_owner ? <span class="ad-tag ok">Dono</span> : status.owner && <button class="btn ghost small" onClick={() => set(u, false)}>Remover</button>}
          </div>
        ))}
        {status.owner ? <>
          <h3>Adicionar administrador</h3>
          <Search value={text} onInput={setText} label="Buscar usuário ou e-mail" />
          {term && <Load key={term} fn={() => rpc('admin_users', { term, max_rows: 10 })} deps={[term]} empty="Ninguém encontrado">{(users) => users.filter((u) => !u.is_admin).map((u) => (
            <div key={u.id} class="card row">
              <span class="grow"><b>@{u.username}</b><span class="muted ad-line">{u.email}</span></span>
              <button class="btn small" onClick={() => set(u, true)}>Tornar admin</button>
            </div>
          ))}</Load>}
        </> : <p class="muted">Só o dono do app define quem é administrador.</p>}
      </>;
    }}</Load>
  );
}

const History = () => (
  <Load fn={() => rpc('admin_history')} empty="Nada registrado ainda">{(list) => list.map((l) => (
    <div key={l.id} class="card">
      <p><b>@{l.admin_name}</b> {l.action} {l.target}</p>
      {l.details && <p class="muted">{l.details}</p>}
      <p class="muted">{stamp(l.created_at)}</p>
    </div>
  ))}</Load>
);

const TABS = [['painel', 'Painel'], ['denuncias', 'Denúncias'], ['contestacoes', 'Contestações'], ['usuarios', 'Usuários'], ['grupos', 'Grupos'], ['suporte', 'Suporte'], ['avisos', 'Avisos'], ['equipe', 'Equipe'], ['registro', 'Registro']];

function Admin() {
  const [tab, setTab] = useState(lastTab);
  const open = (t) => { lastTab = t; setTab(t); };
  if (!status.admin) return <><Header title="Administração" /><Empty title="Acesso restrito" /></>;
  const Body = { painel: Dashboard, denuncias: Reports, contestacoes: Appeals, usuarios: Users, grupos: Groups, suporte: Tickets, avisos: Notices, equipe: Team, registro: History }[tab];
  return (
    <>
      <Header title="Administração" />
      <div class="ad-tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} class={tab === k ? 'on' : ''} onClick={() => open(k)}>{l}</button>)}</div>
      <div class="page"><Body open={open} /></div>
    </>
  );
}

export const routes = [['/admin', Admin], ['/admin/ticket/:id', AdminTicket]];
