import { fail } from '../../ui/validate.js';
import { useEffect, useState } from 'preact/hooks';
import { sb, me, q, uploadImage } from '../../lib/sb.js';
import { Header, Icon, Cover, Loading, Empty, useAsync, toast } from '../../ui/index.jsx';
import { BookPicker } from '../shelf/index.jsx';
import { useBusy, replace, hoje, ehModeracao } from './util.jsx';
import { GENRES, PACES } from './styles.js';

const nextSunday = () => {
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + (7 - d.getDay() || 7));
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** /group-new?kind=club|marathon cria; /group-new?id=N edita (moderação). */
export function GroupForm({ kind = 'club', id }) {
  const [data, reload, error] = useAsync(async () => {
    if (!id) return {};
    const [group, member] = await Promise.all([
      q(sb.from('groups').select('*, books!groups_current_book_id_fkey(*)').eq('id', id).maybeSingle()),
      q(sb.from('group_members').select('role').eq('group_id', id).eq('user_id', me.id).maybeSingle()),
    ]);
    return { group, member };
  }, [id]);
  if (!data) return <><Header title="Grupo" /><Loading error={error} onRetry={reload} /></>;
  if (id && (!data.group || !ehModeracao(data.member))) return <><Header title="Grupo" /><Empty title="Sem permissão">Só a moderação edita o grupo.</Empty></>;
  return <Fields group={data.group} isAdmin={!id || data.member.role === 'admin'} kind={data.group?.kind || (kind === 'marathon' ? 'marathon' : 'club')} />;
}

function Fields({ group, kind, isAdmin }) {
  const marathon = kind === 'marathon';
  const [f, set] = useState({
    name: group?.name || '', description: group?.description || '', is_closed: group?.is_closed || false,
    allow_cross_post: group ? group.allow_cross_post : true, goal_text: group?.goal_text || '',
    goal_due: group?.goal_due || '', ends_at: group?.ends_at || '',
    genre: group?.genre || '', pace: group?.pace || '',
  });
  const [book, setBook] = useState(group?.books || null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(group?.cover_url || '');
  const [picking, setPicking] = useState(false);
  const [busy, act] = useBusy();
  const bind = (k) => ({ value: f[k], onInput: (e) => set({ ...f, [k]: e.target.value }) });
  const tick = (k) => ({ checked: f[k], onChange: (e) => set({ ...f, [k]: e.target.checked }) });
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const submit = (e) => {
    e.preventDefault();
    if (!f.name.trim()) return fail('[data-f=nome]', 'Dê um nome ao grupo.');
    act(async () => {
      const row = {
        name: f.name.trim(), description: f.description.trim() || null, is_closed: f.is_closed,
        allow_cross_post: !f.is_closed && f.allow_cross_post, current_book_id: book?.id || null,
        genre: f.genre || null, pace: f.pace || null, goal_text: f.goal_text.trim() || null, goal_due: f.goal_due || null, ends_at: marathon ? f.ends_at || null : null,
      };
      if (file) row.cover_url = await uploadImage(file);
      const saved = await q((group ? sb.from('groups').update(row).eq('id', group.id) : sb.from('groups').insert({ ...row, kind })).select('id').single());
      if (group) history.back(); else replace('/group/' + saved.id);
    });
  };

  const what = marathon ? 'maratona' : 'clube';
  return (
    <>
      <Header title={group ? `Editar ${what}` : marathon ? 'Nova maratona' : 'Novo clube'} />
      <form class="page" onSubmit={submit}>
        <label class="g-upload">
          {preview ? <img src={preview} alt="Capa escolhida" /> : <span><Icon name="camera" /> Adicionar capa</span>}
          <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && setFile(e.target.files[0])} />
        </label>
        <label class="field">Nome<input data-f="nome" {...bind('name')} required maxLength={100} /></label>
        <label class="field">Descrição<textarea {...bind('description')} maxLength={400} /></label>
        <label class="field">Estilo
          <select {...bind('genre')}><option value="">Escolha o estilo</option>{GENRES.map(([g, icon]) => <option key={g} value={g}>{icon} {g}</option>)}</select>
        </label>
        {!marathon && <label class="field">Ritmo de leitura
          <select value={f.pace} onChange={(e) => {
            const pace = e.target.value;
            const weekly = pace === 'week' && !f.goal_text && !f.goal_due;
            set({ ...f, pace, ...(weekly && { goal_text: 'Terminar o livro até domingo', goal_due: nextSunday() }) });
          }}><option value="">Sem ritmo definido</option>{PACES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
        </label>}
        {marathon && <label class="field">Data final<input type="date" {...bind('ends_at')} required min={group ? undefined : hoje()} /></label>}
        <div class="card row">
          {book ? <Cover book={book} width={44} /> : <Icon name="book" />}
          <span class="grow"><b class="g-clip">{book ? book.title : marathon ? 'Livro da maratona' : 'Livro da vez'}</b><span class="muted g-clip">{book ? book.author : 'Nenhum escolhido'}</span></span>
          {book && <button type="button" class="icon" aria-label="Tirar livro" onClick={() => setBook(null)}><Icon name="close" size={18} /></button>}
          <button type="button" class="btn small ghost" onClick={() => setPicking(true)}>{book ? 'Trocar' : 'Escolher'}</button>
        </div>
        <label class="field">Meta atual<input {...bind('goal_text')} maxLength={160} placeholder="Ex.: Ler até o capítulo 12" /></label>
        <label class="field">Prazo da meta<input type="date" {...bind('goal_due')} /></label>
        <label class="check"><input type="checkbox" {...tick('is_closed')} disabled={!isAdmin} />Grupo fechado (entra só por convite)</label>
        {!isAdmin && <p class="muted">Só a administração muda a privacidade do grupo.</p>}
        {!f.is_closed && <label class="check"><input type="checkbox" {...tick('allow_cross_post')} />Permitir compartilhar posts no feed geral</label>}
        <button class="btn" disabled={busy}>{busy ? 'Salvando…' : group ? 'Salvar' : `Criar ${what}`}</button>
      </form>
      {picking && <BookPicker onPick={(b) => { setBook(b); setPicking(false); }} onClose={() => setPicking(false)} />}
    </>
  );
}
