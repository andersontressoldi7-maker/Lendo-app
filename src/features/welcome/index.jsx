// Boas-vindas de conta nova: mostra, com exemplos, o que dá para fazer, e convida à primeira publicação.
import { useEffect, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { Icon, Avatar, useAsync, run, toast } from '../../ui/index.jsx';
import { fail } from '../../ui/validate.js';
import { forget } from '../feed/data.js';
import './welcome.css';

const key = () => 'lendo-tour-' + me.id;
export function markTour() { try { localStorage.setItem(key(), '1'); } catch { /* sem armazenamento */ } }
/** Só para conta criada há menos de um dia que ainda não viu o tutorial. */
export function needsTour() {
  try { return !localStorage.getItem(key()) && Date.now() - Date.parse(me.created_at) < 864e5; } catch { return false; }
}

const Example = ({ children }) => <div class="wc-example"><span class="wc-tag">Exemplo</span>{children}</div>;
const Face = ({ name }) => <Avatar user={{ display_name: name }} />;
const How = ({ steps }) => <ol class="wc-how">{steps.map((s) => <li key={s}>{s}</li>)}</ol>;

function FeedDemo() {
  const [open, setOpen] = useState(false);
  return (
    <Example>
      <div class="row"><Face name="Marina" /><span class="grow"><b>Marina</b><span class="muted wc-line">Lendo Dom Casmurro · pág. 120</span></span></div>
      <p>Esse capítulo me deixou sem chão!</p>
      <button type="button" class="wc-spoiler" onClick={() => setOpen(!open)}>{open ? 'Aqui apareceria o trecho com spoiler.' : 'Spoiler da página 120. Toque para ver'}</button>
      <div class="row muted"><Icon name="heart" size={18} />12<Icon name="comment" size={18} />3<Icon name="bookmark" size={18} /></div>
    </Example>
  );
}

function People() {
  const [people] = useAsync(() => q(sb.from('profiles').select('id,username,display_name,avatar_url').neq('id', me.id).order('created_at').limit(4)), []);
  const [followed, setFollowed] = useState({});
  const follow = (id) => run(async () => {
    const { error } = await sb.from('follows').insert({ following_id: id });
    if (error && error.code !== '23505') throw new Error(error.message);
    setFollowed((f) => ({ ...f, [id]: true }));
    forget();
  });
  if (!people?.length) return <Example><div class="row"><Face name="Rafael" /><span class="grow"><b>Rafael</b><span class="muted wc-line">@rafa.le · 8 livros este ano</span></span><button type="button" class="btn small" disabled>Seguir</button></div></Example>;
  return (
    <div class="card wc-list">
      <p class="muted">Leitores que já estão no Lendo:</p>
      {people.map((p) => (
        <div key={p.id} class="row">
          <Avatar user={{ display_name: p.display_name, avatar_url: p.avatar_url }} />
          <span class="grow"><b>{p.display_name}</b><span class="muted wc-line">@{p.username}</span></span>
          <button type="button" class={'btn small' + (followed[p.id] ? ' ghost' : '')} disabled={followed[p.id]} onClick={() => follow(p.id)}>{followed[p.id] ? 'Seguindo' : 'Seguir'}</button>
        </div>
      ))}
    </div>
  );
}

const STEPS = [
  ['book', 'Que bom ter você aqui', 'O Lendo é onde você acompanha suas leituras e conversa com quem lê. Veja em um minuto como funciona.', () => (
    <ul class="wc-how"><li>Publicar o que está lendo</li><li>Seguir leitores e conversar</li><li>Entrar em clubes do livro</li><li>Criar metas e marcar os dias de leitura</li></ul>
  )],
  ['home', 'Veja o que estão lendo', 'No Início aparecem as publicações. Spoilers ficam escondidos até você chegar naquela página.', () => (
    <><FeedDemo /><How steps={['Seguindo: quem você segue', 'Explorar: publicações de todo mundo']} /></>
  )],
  ['user', 'Siga outros leitores', 'Quem você segue aparece no seu Início. A lupa no topo encontra pessoas pelo nome.', () => <People />],
  ['users', 'Clubes de leitura', 'Leiam o mesmo livro juntos, com conversa por capítulos, enquetes e maratonas.', () => (
    <>
      <Example><div class="row"><span class="wc-thumb"><Icon name="users" /></span><span class="grow"><b>Clube dos Clássicos</b><span class="muted wc-line">8 membros · Lendo: O Cortiço</span></span></div></Example>
      <How steps={['Abra a aba Grupos', 'Toque em "Criar clube" e dê um nome', 'Escolha o livro e envie o convite aos amigos', 'Ou toque em "Entrar em um grupo"']} />
    </>
  )],
  ['comment', 'Converse no privado', 'Quando duas pessoas se seguem, podem trocar mensagens. Os dois ✓✓ azuis mostram que foi visualizada.', () => (
    <Example>
      <p class="wc-bubble">Já terminou o capítulo 3?</p>
      <p class="wc-bubble mine">Quase! Sem spoiler, por favor. <Icon name="checks" size={16} /></p>
    </Example>
  )],
  ['target', 'Acompanhe sua leitura', 'Toque no botão verde "Registrar leitura" (no Início, na Estante ou em Metas) e diga a página em que parou.', () => (
    <Example>
      <div class="wc-week">{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => <span key={i} class={i < 5 && i !== 2 ? 'on' : ''}>{d}</span>)}</div>
      <p class="muted center">Na aba Metas ficam suas metas, o calendário e os dias seguidos.</p>
    </Example>
  )],
];

export function Welcome() {
  const [step, setStep] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const last = step === STEPS.length;
  useEffect(() => { markTour(); }, []); // aparecer uma vez já basta, mesmo que a pessoa saia no meio
  const finish = () => location.replace('#/'); // sem voltar para o tutorial
  async function publish() {
    if (!text.trim()) return fail('[data-f=primeira]', 'Escreva algo para publicar, ou toque em "Agora não".');
    setBusy(true);
    const ok = await run(async () => { await q(sb.from('posts').insert({ type: 'reaction', content: text.trim() })); return true; });
    setBusy(false);
    if (ok) { forget(); toast('Sua primeira publicação está no ar!'); finish(); }
  }
  const [icon, title, hint, Body] = last ? ['edit', 'Faça sua primeira publicação', 'Conte o que está lendo ou o que quer ler. Você pode editar ou apagar depois.'] : STEPS[step];
  return (
    <div class="wc">
      <div class="row">
        <div class="wc-dots grow" aria-label={`Passo ${step + 1} de ${STEPS.length + 1}`}>{[...STEPS, 0].map((_, i) => <i key={i} class={i <= step ? 'on' : ''} />)}</div>
        <button type="button" class="btn ghost small" onClick={() => finish()}>Pular</button>
      </div>
      <div class="wc-body" key={step}>
        <span class="wc-icon"><Icon name={icon} size={30} /></span>
        <h1>{title}</h1>
        <p class="muted">{hint}</p>
        {last ? <>
          <textarea data-f="primeira" maxLength={600} value={text} onInput={(e) => setText(e.target.value)} placeholder="O que você está lendo agora?" aria-label="Sua primeira publicação" />
          <div class="wrap">{['Comecei um livro novo!', 'Aceito indicações de leitura.', 'Minha meta: ler mais este ano.'].map((s) => <button type="button" key={s} class="chip" onClick={() => setText(s)}>{s}</button>)}</div>
        </> : <Body />}
      </div>
      <div class="wc-actions">
        {last ? <>
          <button type="button" class="btn big" disabled={busy} onClick={publish}>Publicar</button>
          <button type="button" class="btn ghost" onClick={() => finish()}>Agora não</button>
        </> : <>
          <button type="button" class="btn big" onClick={() => setStep(step + 1)}>{step ? 'Continuar' : 'Vamos lá'}</button>
          {step > 0 && <button type="button" class="btn ghost" onClick={() => setStep(step - 1)}>Voltar</button>}
        </>}
      </div>
    </div>
  );
}

export const routes = [['/welcome', Welcome]];
