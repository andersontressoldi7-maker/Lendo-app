import { fail } from '../../ui/validate.js';
import { useRef, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go, back } from '../../lib/router.js';
import { shareText } from '../../lib/share.js';
import { Header, Icon, Cover, Progress, Tabs, Sheet, Loading, Empty, useAsync, confirmar, toast } from '../../ui/index.jsx';
import { PostList } from '../feed/index.jsx';
import { PAGE, usePaged, More, useBusy, replace, dataBR, membros, rotulo, ehModeracao, tom } from './util.jsx';
import { Members, People } from './members.jsx';
import { Together } from './together.jsx';
import { Note } from './note.jsx';
import { seen } from './rooms.js';
import { Prompt } from './prompt.jsx';
import { emoji, paceName } from './styles.js';

const tabs = new Map(); // aba aberta de cada grupo, para o "voltar" cair no mesmo lugar

export function GroupPage({ id }) {
  const gid = Number(id);
  const [data, reload, error] = useAsync(async () => {
    const [g, member] = await Promise.all([
      q(sb.from('groups').select('*, books!groups_current_book_id_fkey(*)').eq('id', gid).maybeSingle()),
      q(sb.from('group_members').select('role,is_muted').eq('group_id', gid).eq('user_id', me.id).maybeSingle()),
    ]);
    const progress = g?.current_book_id ? await q(sb.rpc('group_progress', { gid })) : 0;
    return { g, member, progress };
  }, [gid]);
  const [tab, setTab] = useState(tabs.get(gid) || 'feed');
  const [sheet, setSheet] = useState(null); // 'manage' | 'members' | 'goal' | { code, until }
  const [busy, act] = useBusy();
  const tabsTop = useRef(null);

  if (!data) return <><Header title="Grupo" /><Loading error={error} onRetry={reload} /></>;
  const { g, member, progress } = data;
  if (!g) return (
    <>
      <Header title="Grupo" />
      <Empty title="Grupo indisponível">Ele pode ter sido apagado ou ser fechado. Se você recebeu um convite, entre com o código.</Empty>
      <div class="page"><button class="btn" onClick={() => go('/join')}>Entrar em um grupo</button></div>
    </>
  );

  const mod = ehModeracao(member);
  const owner = g.owner_id === me.id;
  const canPost = member && !member.is_muted;
  const canInvite = member && (mod || !g.is_closed);
  const change = (t) => { tabs.set(gid, t); setTab(t); };
  // Os atalhos levam a tela até a aba, para o toque ter efeito visível.
  const show = (t) => { change(t); requestAnimationFrame(() => tabsTop.current?.scrollIntoView({ behavior: 'smooth' })); };

  const join = () => act(async () => {
    try { await q(sb.from('group_members').insert({ group_id: gid, user_id: me.id })); }
    catch (err) {
      // O banco recusa a entrada direta de quem foi silenciado e saiu.
      if (/row-level security/i.test(err.message)) throw new Error('Não foi possível entrar. Peça um convite à moderação.');
      throw err;
    }
    toast('Você entrou no grupo');
    await reload();
  });
  const leave = async () => {
    if (owner) return toast('Você criou este grupo. Para encerrar, apague o grupo em Gerenciar.');
    if (!(await confirmar(g.is_closed ? 'Sair do grupo? Para voltar você vai precisar de um novo convite.' : 'Sair do grupo?', 'Sair'))) return;
    act(async () => {
      await q(sb.from('group_members').delete().eq('group_id', gid).eq('user_id', me.id));
      if (g.is_closed) replace('/groups'); else await reload();
    });
  };
  const invite = () => act(async () => {
    // Gerar um código novo invalida o anterior: a moderação reaproveita o que ainda vale.
    let row = mod ? await q(sb.from('group_invites').select('code,expires_at').eq('group_id', gid).maybeSingle()) : null;
    if (!row || new Date(row.expires_at) < Date.now() + 86400000) {
      const code = await q(sb.rpc('create_invite', { gid }));
      // O banco reaproveita o código que ainda vale: a data certa só a moderação consegue ler.
      row = mod ? await q(sb.from('group_invites').select('code,expires_at').eq('group_id', gid).maybeSingle()) : { code };
    }
    setSheet({ code: row.code, until: row.expires_at && new Date(row.expires_at).toLocaleDateString('pt-BR') });
  });
  const share = ({ code, until }) => shareText(`${g.books ? `Vem ler '${g.books.title}' comigo no Lendo!` : `Vem para o grupo '${g.name}' comigo no Lendo!`} Abra o app, toque em Grupos > Entrar em um grupo e digite ${code} (${until ? `vale até ${until}` : 'vale por até 7 dias'}).`);
  const remove = async () => {
    setSheet(null);
    if (!(await confirmar('Apagar o grupo? Posts e conversas serão perdidos.', 'Apagar grupo'))) return;
    act(async () => {
      await q(sb.from('groups').delete().eq('id', gid).select('id').single());
      replace('/groups');
    });
  };

  return (
    <>
      <div class={'g-banner ' + tom(g)}>
        {g.cover_url && <img src={g.cover_url} alt="" />}
        {!g.cover_url && mod && <button class="g-addphoto" onClick={() => go('/group-new?id=' + gid)}><Icon name="camera" size={16} />Adicionar foto</button>}
        <button class="icon g-float g-left" onClick={back} aria-label="Voltar"><Icon name="back" /></button>
        {mod && <button class="icon g-float g-right" onClick={() => setSheet('manage')} aria-label="Gerenciar grupo"><Icon name="gear" /></button>}
      </div>
      <div class="page g-group">
        <span class={'g-avatar ' + tom(g)}>{g.cover_url ? <img src={g.cover_url} alt="" /> : <Icon name={g.kind === 'marathon' ? 'trophy' : 'users'} size={34} />}</span>
        <div>
          <h1>{g.name}</h1>
          <p class="muted">{rotulo(g)} • <button class="g-members" onClick={() => setSheet('members')}>{membros(g.members_count)}</button></p>
          {(g.genre || g.pace) && <p class="g-pills">{g.genre && <i>{emoji(g.genre)} {g.genre}</i>}{g.pace && <i class={g.pace === 'week' ? 'hot' : ''}>{paceName(g.pace)}</i>}</p>}
          {g.ends_at && <p class="muted">Data final: {dataBR(g.ends_at)}</p>}
          {g.description && <p class="g-text">{g.description}</p>}
        </div>

        <People group={g} label={membros(g.members_count)} onOpen={() => setSheet('members')} />

        <Note gid={gid} mod={mod} />

        {g.books
          ? <Together key={g.books.id} g={g} member={member} progress={progress} onChange={reload} />
          : <p class="card muted">O grupo ainda não escolheu o livro da vez.</p>}

        {canPost && <Prompt gid={gid} book={g.books} />}

        <div class="g-actions">
          <button disabled={busy} class={member ? 'on' : ''} onClick={member ? leave : join}><Icon name="users" />{member ? 'Membro' : 'Entrar'}</button>
          <button onClick={() => show('feed')}><Icon name="book" />Mural</button>
          <button onClick={() => show('chat')}><Icon name="comment" />Conversar</button>
          <button onClick={() => setSheet('goal')}><Icon name="trophy" />Metas do Grupo</button>
        </div>
        {canInvite && <button class="btn small ghost" disabled={busy} onClick={invite}><Icon name="share" size={16} />Convidar</button>}
        {member?.is_muted && <p class="card g-warn"><Icon name="warn" size={18} /> Você está silenciado neste grupo: pode ler, mas não publicar.</p>}

        <div class="g-bleed" ref={tabsTop}><Tabs items={[['feed', 'Feed do Grupo'], ['chat', 'Salas de Chat'], ['shelf', 'Estante']]} value={tab} onChange={change} /></div>
        <div class="g-content">
          {tab === 'feed' && <div class="g-bleed"><PostList groupId={gid} /></div>}
          {tab === 'chat' && <Rooms gid={gid} member={member} mod={mod} />}
          {tab === 'shelf' && <GroupShelf g={g} canPost={canPost} />}
        </div>
      </div>

      {canPost && <div class="g-bar"><button class="g-post" onClick={() => go('/compose?group=' + gid)}><Icon name="send" size={20} />Adicionar post no grupo</button></div>}

      {sheet === 'manage' && (
        <Sheet title="Gerenciar grupo" onClose={() => setSheet(null)}>
          <button class="btn ghost" onClick={() => go('/group-new?id=' + gid)}>Editar grupo, livro e meta</button>
          <button class="btn ghost" onClick={() => setSheet('members')}>Membros</button>
          <button class="btn ghost" onClick={() => { setSheet(null); show('chat'); }}>Salas de chat</button>
          {owner && <button class="btn danger" onClick={remove}>Apagar grupo</button>}
        </Sheet>
      )}
      {sheet === 'members' && <Members group={g} isAdmin={member?.role === 'admin'} onClose={() => { setSheet(null); reload(); }} />}
      {sheet === 'goal' && (
        <Sheet title="Metas do Grupo" onClose={() => setSheet(null)}>
          {g.goal_text ? <p class="g-text">{g.goal_text}</p> : <p class="muted">Nenhuma meta definida.</p>}
          {g.goal_due && <p class="muted">Prazo: {dataBR(g.goal_due)}</p>}
          {g.ends_at && <p class="muted">A maratona termina em {dataBR(g.ends_at)}</p>}
          {g.books && <><Progress value={progress} /><p class="muted">{progress}% de “{g.books.title}” lido pelo grupo</p></>}
          {mod && <button class="btn" onClick={() => go('/group-new?id=' + gid)}>Alterar livro e meta</button>}
        </Sheet>
      )}
      {sheet?.code && (
        <Sheet title="Convite" onClose={() => setSheet(null)}>
          <p class="card g-code">{sheet.code}</p>
          <p class="muted">{sheet.until ? `Vale até ${sheet.until}.` : 'Vale por até 7 dias.'}</p>
          <button class="btn" onClick={() => share(sheet)}><Icon name="share" size={18} />Compartilhar convite</button>
        </Sheet>
      )}
    </>
  );
}

function Rooms({ gid, member, mod }) {
  const [rooms, reload, error] = useAsync(() => q(sb.from('channels').select('id,name,messages(id,user_id,content,profiles!messages_user_id_fkey(display_name))').eq('group_id', gid).order('created_at').order('id')
    .order('created_at', { referencedTable: 'messages', ascending: false }).order('id', { referencedTable: 'messages', ascending: false }).limit(1, { referencedTable: 'messages' })), [gid]);
  const [name, setName] = useState('');
  const [busy, act] = useBusy();
  const create = (e) => {
    e.preventDefault();
    if (!name.trim()) return fail('[aria-label="Nome da nova sala"]', 'Escreva o nome da sala antes de criar.');
    act(async () => {
      try { await q(sb.from('channels').insert({ group_id: gid, name: name.trim() })); }
      catch (err) { if (/duplicate/i.test(err.message)) return fail('[aria-label="Nome da nova sala"]', 'Já existe uma sala com esse nome.'); throw err; }
      setName('');
      await reload();
    });
  };
  if (!rooms) return <Loading error={error} onRetry={reload} />;
  return (
    <>
      {!member && <p class="muted">Entre no grupo para conversar nas salas.</p>}
      {!rooms.length && <Empty title="Nenhuma sala ainda" />}
      {rooms.map((r) => {
        const last = r.messages?.[0];
        const mine = last?.user_id === me.id;
        const unread = last && !mine && last.id > seen(r.id);
        return (
          <button key={r.id} class="card row g-item g-room" onClick={() => (member ? go('/channel/' + r.id) : toast('Entre no grupo para conversar.'))}>
            <Icon name="comment" />
            <span class="grow">
              <b class="g-clip">#{r.name}</b>
              {member && <span class="muted g-clip">{last ? `${mine ? 'Você' : last.profiles?.display_name || 'Alguém'}: ${last.content}` : 'Sem mensagens ainda'}</span>}
            </span>
            {unread && <span class="g-new">Nova</span>}
            {!member && <Icon name="lock" size={16} />}
          </button>
        );
      })}
      {mod && (
        <form class="row" onSubmit={create}>
          <input class="grow" value={name} onInput={(e) => setName(e.target.value)} maxLength={60} placeholder="Nome da nova sala" aria-label="Nome da nova sala" />
          <button class="btn small" disabled={busy}>Criar</button>
        </form>
      )}
    </>
  );
}

function GroupShelf({ g, canPost }) {
  const list = usePaged(async (last) => {
    let s = sb.from('group_books').select('book_id,read_at,books(*)').eq('group_id', g.id)
      .order('read_at', { ascending: false }).order('book_id', { ascending: false }).limit(PAGE);
    if (last) s = s.or(`read_at.lt.${last.read_at},and(read_at.eq.${last.read_at},book_id.lt.${last.book_id})`);
    return q(s);
  }, [g.id, g.current_book_id]);
  return (
    <>
      {canPost && <button class="btn ghost" onClick={() => go(`/compose?group=${g.id}&type=poll`)}><Icon name="plus" size={18} />Enquete do próximo livro</button>}
      {!list.items ? <Loading error={list.error} onRetry={list.reload} /> : !list.items.length ? <Empty title="Nenhum livro lido ainda">Quando o grupo trocar o livro da vez, o anterior aparece aqui.</Empty> : (
        <>
          {list.items.map((r) => (
            <button key={r.book_id} class="card row g-item" onClick={() => go('/book/' + r.book_id)}>
              <Cover book={r.books} width={44} />
              <span class="grow"><b class="g-clip">{r.books.title}</b><span class="muted g-clip">{r.books.author}</span><span class="muted g-block">Lido pelo grupo em {dataBR(r.read_at)}</span></span>
            </button>
          ))}
          <More list={list} />
        </>
      )}
    </>
  );
}
