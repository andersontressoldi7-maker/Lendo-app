import { stopPush } from '../../lib/push.js';
import { themeChoice, setTheme } from '../../ui/theme.js';
import { fail } from '../../ui/validate.js';
import { useState } from 'preact/hooks';
import { sb, q, me, setMe, uploadImage, SITE } from '../../lib/sb.js';
import { AvatarPicker } from '../../ui/AvatarPicker.jsx';
import { go } from '../../lib/router.js';
import { exportLibrary } from '../../lib/export.js';
import { Header, Avatar, confirmar, toast, run, useAsync } from '../../ui/index.jsx';
import { useCursor, forget, page, removeMedia, PERSON } from './data.js';
import { clearDrafts } from './draft.js';
import { Person } from './people.jsx';
import { More } from './lists.jsx';

function Blocked() {
  const list = useCursor((c) => q(page(sb.from('blocks').select(`created_at,blocked_id,user:profiles!blocks_blocked_id_fkey(${PERSON})`).eq('blocker_id', me.id), c, { key: 'blocked_id' })), []);
  const unblock = (id) => run(async () => {
    await q(sb.from('blocks').delete().eq('blocker_id', me.id).eq('blocked_id', id));
    forget();
    list.update((items) => items.filter((b) => b.blocked_id !== id));
  });
  return (
    <section class="card fd-form">
      <h2>Usuários bloqueados</h2>
      {list.items.map((b) => <Person key={b.blocked_id} user={b.user}><button class="btn ghost small" onClick={() => unblock(b.blocked_id)}>Desbloquear</button></Person>)}
      {!list.busy && !list.error && !list.items.length && <p class="muted">Você não bloqueou ninguém.</p>}
      <More list={list} />
    </section>
  );
}

async function deleteAccount() {
  if (!(await confirmar('Excluir sua conta? Seus posts, estante e grupos que você criou serão apagados.', 'Continuar'))) return;
  if (!(await confirmar('Tem certeza? Não dá para desfazer.', 'Excluir minha conta'))) return;
  await run(async () => {
    for (;;) {
      const files = await q(sb.storage.from('media').list(me.id, { limit: 100 }));
      if (!files.length) break;
      const removed = await q(sb.storage.from('media').remove(files.map((f) => `${me.id}/${f.name}`)));
      if (!removed.length) throw new Error('Não foi possível apagar seus arquivos.');
    }
    await q(sb.rpc('delete_my_account'));
    forget(); clearDrafts();
    await sb.auth.signOut({ scope: 'local' });
    go('/');
    toast('Conta excluída');
  });
}

function Library() {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    const ok = await run(exportLibrary);
    setBusy(false);
    if (ok === false) toast('Sua estante ainda está vazia');
  };
  return (
    <section class="card fd-form">
      <h2>Seus dados de leitura</h2>
      <p class="muted">Uma planilha (CSV) com seus livros, notas, datas e citações, para guardar ou abrir no Excel.</p>
      <button type="button" class="btn ghost" disabled={busy} onClick={download}>{busy ? 'Preparando…' : 'Baixar minha estante'}</button>
    </section>
  );
}

export function Settings() {
  const [form, set] = useState({ display_name: me.display_name, username: me.username, bio: me.bio || '' });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(me.avatar_url);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const field = (k) => ({ value: form[k], onInput: (e) => set({ ...form, [k]: e.target.value }) });

  const [theme, setThemeState] = useState(themeChoice());
  const pickTheme = (t) => { setTheme(t); setThemeState(t); };

  async function save(e) {
    e.preventDefault(); setBusy(true);
    const username = form.username.trim().toLowerCase();
    await run(async () => {
      if (!/^[a-z0-9_.]{3,30}$/.test(username)) return fail('[name=username]', 'Use de 3 a 30 caracteres: letras sem acento, números, ponto ou _. Sem espaços.');
      if (!form.display_name.trim()) return fail('[name=display_name]', 'Escreva seu nome.');
      const old = me.avatar_url;
      const avatar_url = file ? await uploadImage(file, 512) : preview;
      const { data, error } = await sb.from('profiles').update({ display_name: form.display_name.trim(), username, bio: form.bio.trim() || null, avatar_url }).eq('id', me.id).select().single();
      if (error) {
        if (file) await removeMedia(avatar_url);
        if (error.code === '23505') return fail('[name=username]', 'Esse nome de usuário já está em uso. Tente outro.');
        throw new Error(error.message);
      }
      setMe(data);
      if (old && old !== avatar_url && old.includes('/storage/')) await removeMedia(old);
      set({ ...form, username }); setFile(null);
      toast('Perfil salvo');
    });
    setBusy(false);
  }

  return (
    <>
      <Header title="Configurações" />
      <div class="page">
        <form class="card fd-form" onSubmit={save}>
          <div class="row">
            <Avatar user={{ display_name: form.display_name, avatar_url: preview }} size={72} />
            <label class="btn ghost small">Trocar foto<input type="file" accept="image/*" hidden onChange={(e) => {
              const f = e.target.files[0];
              if (f) { setFile(f); setPreview(URL.createObjectURL(f)); }
            }} /></label>
            <button type="button" class="btn ghost small" onClick={() => setPicking(true)}>Usar avatar</button>
          </div>
          {picking && <AvatarPicker onClose={() => setPicking(false)} onPick={(url) => { setFile(null); setPreview(url); toast('Toque em Salvar para usar este avatar'); }} />}
          <label class="field">Nome<input name="display_name" maxLength={80} required {...field('display_name')} /></label>
          <label class="field">Usuário<input name="username" maxLength={30} required autocapitalize="off" {...field('username')} /></label>
          <label class="field">Bio<textarea maxLength={280} {...field('bio')} /></label>
          <button class="btn" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
        </form>
        <section class="card fd-form">
          <h2>Aparência</h2>
          <div class="segment">{[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, l]) => <button type="button" key={k} class={theme === k ? 'on' : ''} onClick={() => pickTheme(k)}>{l}</button>)}</div>
        </section>
        <Library />
        <Blocked />
        <section class="card fd-form legal">
          <h2>Ajuda e informações</h2>
          <a href="#/pro">Lendo Pro: sem anúncios</a>
          <a href="#/family">Família e monitoramento</a>
          <a href="#/support">Falar com o suporte</a>
          <a href="#/welcome">Ver o tutorial de novo</a>
          <a href={SITE + '/termos'} target="_blank" rel="noopener">Termos de uso</a>
          <a href={SITE + '/privacidade'} target="_blank" rel="noopener">Política de privacidade</a>
          <a href={SITE + '/seguranca-infantil'} target="_blank" rel="noopener">Segurança infantil</a>
        </section>
        <button class="btn ghost" onClick={async () => { if (await confirmar('Sair da conta?', 'Sair')) { forget(); clearDrafts(); await stopPush(); await sb.auth.signOut({ scope: 'local' }); go('/'); } }}>Sair</button>
        <button class="btn danger" onClick={deleteAccount}>Excluir conta</button>
      </div>
    </>
  );
}
