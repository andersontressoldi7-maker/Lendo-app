// Família: vínculo entre o menor e o responsável. O responsável vê conexões, nunca mensagens.
import { useEffect, useState } from 'preact/hooks';
import { sb, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { status, loadStatus } from '../../lib/status.js';
import { Header, Loading, confirmar, toast, run, useAsync } from '../../ui/index.jsx';
import { fail } from '../../ui/validate.js';
import { ageFrom } from '../../lib/age.js';

export const READ_ONLY = 'Seu perfil está no modo leitura: publicar e conversar, só com o monitoramento dos pais. Estante, metas e leitura funcionam normalmente.';

function Birth() {
  const [born, setBorn] = useState('');
  // Quem já informou a data não volta a ver esta tela (botão voltar, endereço antigo).
  const known = status.age != null;
  useEffect(() => { if (known) location.replace('#/'); }, [known]);
  async function save(e) {
    e.preventDefault();
    if (!born || born < '1900-01-01') return fail('[data-f=nascimento]', 'Informe sua data de nascimento.');
    if (ageFrom(born) < 13) return fail('[data-f=nascimento]', 'O Lendo é para pessoas com 13 anos ou mais.');
    if (!(await confirmar(`Nascimento em ${born.split('-').reverse().join('/')}: ${ageFrom(born)} anos. Está certo? Depois só o suporte altera.`, 'Sim, está certo'))) return;
    await run(async () => { await q(sb.rpc('set_birth', { born })); await loadStatus(); toast('Data salva'); location.replace('#/'); });
  }
  return (
    <>
      <Header title="Data de nascimento" />
      <form class="page" onSubmit={save} noValidate>
        <p>Precisamos da sua data de nascimento para aplicar as regras de segurança. Ela não aparece para ninguém; de adultos, aparece só a idade.</p>
        <label class="field">Data de nascimento<input class="birth" data-f="nascimento" type="date" value={born} onInput={(e) => setBorn(e.target.value)} /></label>
        <button class="btn">Salvar</button>
      </form>
    </>
  );
}

const List = ({ title, items }) => (
  <details><summary>{title} ({items.length})</summary>{items.length ? <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul> : <p class="muted">Nenhum.</p>}</details>
);

function Family() {
  const [code, setCode] = useState('');
  const [typed, setTyped] = useState('');
  const minor = status.age != null && status.age < 18;
  const [kids, reload, error] = useAsync(() => (minor ? Promise.resolve([]) : q(sb.rpc('guardian_children'))), [minor]);
  const newCode = () => run(async () => setCode(await q(sb.rpc('guardian_code'))));
  async function link(e) {
    e.preventDefault();
    if (!typed.trim()) return fail('[data-f=codigo]', 'Digite o código que apareceu no celular do seu filho.');
    await run(async () => {
      const problem = await q(sb.rpc('guardian_link', { code: typed }));
      if (problem) return fail('[data-f=codigo]', problem);
      setTyped(''); toast('Vínculo criado'); await reload();
    });
  }
  return (
    <>
      <Header title="Família e monitoramento" />
      <div class="page">
        {minor ? (status.guardian ? <>
          <p class="guard-box">🛡 Sua conta é monitorada por <b>{status.guardian}</b>.</p>
          <p class="muted">Essa pessoa vê quem você segue, seus grupos e com quem você conversa, mas não lê suas mensagens. Seu perfil mostra o selo de conta monitorada.</p>
          {!status.social && <p class="notice">{READ_ONLY}</p>}
        </> : <>
          {!status.social && <p class="notice">{READ_ONLY}</p>}
          <p>Peça a um dos seus pais ou responsável para criar uma conta no Lendo, abrir <b>Configurações → Família e monitoramento</b> e digitar o seu código.</p>
          <button class="btn" onClick={newCode}>Gerar código</button>
          {code && <p class="link-code">{code}<span class="muted">Vale por 24 horas. Entregue só para seu pai, sua mãe ou responsável.</span></p>}
        </>) : <>
          <p>Para acompanhar um filho menor de 18, peça o código que ele gera em <b>Configurações → Família e monitoramento</b>. Vincule só se você for o responsável legal.</p>
          <form onSubmit={link} noValidate>
            <label class="field">Código<input data-f="codigo" maxLength={8} autocapitalize="characters" value={typed} onInput={(e) => setTyped(e.target.value)} /></label>
            <button class="btn">Vincular</button>
          </form>
          {!kids ? <Loading error={error} onRetry={reload} /> : kids.map((k) => (
            <section class="card" key={k.id}>
              <h2>{k.display_name}</h2><p class="muted">@{k.username}</p>
              <label class="check"><input type="checkbox" checked={k.social_allowed} onChange={(e) => run(async () => { await q(sb.rpc('guardian_set', { child: k.id, allow: e.target.checked })); await reload(); })} />Pode publicar e conversar</label>
              <List title="Segue" items={k.following} /><List title="Seguidores" items={k.followers} />
              <List title="Grupos" items={k.groups} /><List title="Conversa no privado com" items={k.chats} />
              <button class="btn ghost" onClick={async () => { if (await confirmar(`Deixar de monitorar ${k.display_name}?`, 'Desvincular')) run(async () => { await q(sb.rpc('guardian_unlink', { child: k.id })); await reload(); }); }}>Desvincular</button>
            </section>
          ))}
        </>}
      </div>
    </>
  );
}

export const routes = [['/family', Family], ['/birth', Birth]];
