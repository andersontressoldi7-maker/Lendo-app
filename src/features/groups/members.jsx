import { OwnerTag } from '../../ui/owner.jsx';
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { Avatar, Icon, Sheet, Loading, Empty, confirmar, useAsync } from '../../ui/index.jsx';
import { PAGE, usePaged, More, useBusy } from './util.jsx';

const ROLES = { admin: 'Admin', moderator: 'Moderação', member: 'Membro' };

/** Resumo na página do grupo: quem criou, quem entrou por último e quantos são. */
export function People({ group, label, onOpen }) {
  const [data] = useAsync(async () => {
    const [owner, last] = await Promise.all([
      q(sb.from('profiles').select('id,username,display_name,avatar_url').eq('id', group.owner_id).maybeSingle()),
      q(sb.from('group_members').select('user_id,profiles!group_members_user_id_fkey(id,username,display_name,avatar_url)')
        .eq('group_id', group.id).order('joined_at', { ascending: false }).limit(5)),
    ]);
    return { owner, last };
  }, [group.id, group.members_count]);
  return (
    <button type="button" class="card g-people" onClick={onOpen}>
      {data?.last.length > 0 && <span class="g-faces">{data.last.map((m) => <Avatar key={m.user_id} user={m.profiles} />)}</span>}
      <span class="grow"><b class="g-block">{label}</b>{data?.owner && <span class="muted g-block">Criado por {data.owner.display_name}</span>}<span class="muted g-block">Ver quem participa</span></span>
    </button>
  );
}

/** Lista de membros. Só admin altera papel, silencia e remove (regra do banco). */
export function Members({ group, isAdmin, onClose }) {
  const list = usePaged(async (last) => {
    let s = sb.from('group_members').select('user_id,role,is_muted,joined_at,profiles!group_members_user_id_fkey(id,username,display_name,avatar_url)')
      .eq('group_id', group.id).order('joined_at').order('user_id').limit(PAGE);
    if (last) s = s.or(`joined_at.gt."${last.joined_at}",and(joined_at.eq."${last.joined_at}",user_id.gt.${last.user_id})`);
    return q(s);
  }, [group.id]);
  const [open, setOpen] = useState(null);
  const [busy, act] = useBusy();
  const row = (query, m) => query.eq('group_id', group.id).eq('user_id', m.user_id);
  const update = (m, patch) => act(async () => {
    await q(row(sb.from('group_members').update(patch), m).select('user_id').single());
    await list.reload();
  });
  const remove = async (m) => {
    if (!(await confirmar(`Remover ${m.profiles.display_name} do grupo? A pessoa não poderá voltar.`, 'Remover'))) return;
    act(async () => {
      await q(row(sb.from('group_members').delete(), m).select('user_id').single());
      await list.reload();
    });
  };
  return (
    <Sheet title="Membros" onClose={onClose}>
      {!list.items ? <Loading error={list.error} onRetry={list.reload} /> : !list.items.length ? <Empty title="Nenhum membro" /> : list.items.map((m) => {
        const manage = isAdmin && m.user_id !== me.id && m.user_id !== group.owner_id;
        return (
          <div key={m.user_id} class="card">
            <div class="row">
              <Avatar user={m.profiles} />
              <span class="grow"><b class="g-clip">{m.profiles.display_name}<OwnerTag id={m.user_id} /></b><span class="muted g-clip">@{m.profiles.username} • {m.user_id === group.owner_id ? 'Criou o grupo' : ROLES[m.role]}{m.is_muted && ' • Silenciado'}</span><span class="muted g-clip">Entrou em {new Date(m.joined_at).toLocaleDateString('pt-BR')}</span></span>
              {manage && <button class="icon" aria-label="Opções do membro" onClick={() => setOpen(open === m.user_id ? null : m.user_id)}><Icon name="more" /></button>}
            </div>
            {manage && open === m.user_id && (
              <div class="g-manage">
                <label class="field">Papel
                  <select value={m.role} disabled={busy} onChange={(e) => update(m, { role: e.target.value })}>
                    {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <div class="wrap">
                  <button class="btn small ghost" disabled={busy} onClick={() => update(m, { is_muted: !m.is_muted })}>{m.is_muted ? 'Tirar silêncio' : 'Silenciar'}</button>
                  <button class="btn small danger" disabled={busy} onClick={() => remove(m)}>Remover</button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      <More list={list} />
    </Sheet>
  );
}
