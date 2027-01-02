// Boas-vindas de conta nova: mostra, com exemplos, o que dá para fazer. Ninguém precisa publicar nada.
import { useEffect, useState } from 'preact/hooks';
import { go } from '../../lib/router.js';
import { sb, me, q } from '../../lib/sb.js';
import { Icon, Avatar, useAsync, run } from '../../ui/index.jsx';
import { forget } from '../feed/data.js';
import './welcome.css';
import { setTheme } from '../../ui/theme.js';
import { NamePicker } from '../shelf/BuddyName.jsx';

const key = () => 'lendo-tour-' + me.id;
export function markTour() { try { localStorage.setItem(key(), '1'); } catch { /* sem armazenamento */ } }
/** Só para conta criada há menos de um dia que ainda não viu o tutorial. */
export function needsTour() {
  try { return !localStorage.getItem(key()) && Date.now() - Date.parse(me.created_at) < 864e5; } catch { return false; }
}

const Example = ({ children }) => <div class="wc-example"><span class="wc-tag">Exemplo</span>{children}</div>;
const Face = ({ name }) => <Avatar user={{ display_name: name }} />;
const How = ({ items }) => (
  <ul class="wc-feats">{items.map(([icon, title, text]) => <li key={title}><span><Icon name={icon} size={20} /></span><div><b>{title}</b><small>{text}</small></div></li>)}</ul>
);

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

function ThemePick() {
  const read = () => document.documentElement.dataset.theme === 'dark';
  const [dark, set] = useState(read);
  useEffect(() => { const f = () => set(read()); addEventListener('tema', f); return () => removeEventListener('tema', f); }, []);
  return (
    <div class="wc-themes" role="group" aria-label="Tema">
      {[['light', 'Claro', false], ['dark', 'Escuro', true]].map(([id, label, isDark]) => (
        <button type="button" key={id} class={'wc-theme ' + id + (dark === isDark ? ' on' : '')} aria-pressed={dark === isDark} onClick={() => setTheme(id)}>
          <span class="wc-page"><i /><i /><i /></span><b>{label}</b>
        </button>
      ))}
    </div>
  );
}

// [ícone, cor, título, explicação, conteúdo]
const STEPS = [
  ['book', 0, 'Que bom ter você aqui', 'O Lendo ajuda você a ler mais, do seu jeito, e a conversar com quem também gosta de ler.', () => (
    <How items={[
      ['target', 'Acompanhe sua leitura', 'Um toque para dizer que leu hoje'],
      ['search', 'Descubra livros', 'Sugestões pelo que você gosta'],
      ['users', 'Leia em companhia', 'Clubes, conversas e publicações'],
    ]} />
  )],
  ['sun', 2, 'Claro ou escuro?', 'Escolha como prefere ler. Dá para trocar quando quiser, no sol ou na lua do topo.', () => <ThemePick />],
  ['heart', 4, 'Escolha o nome', 'Essa capivara vai acompanhar a sua leitura. Ela fica no topo das telas e conversa com você.', () => <NamePicker />],
  ['target', 1, 'Comece pequeno', 'Não precisa ser um grande leitor. Cinco páginas por dia já contam.', () => (
    <>
      <Example>
        <div class="wc-week">{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => <span key={i} class={i < 4 ? 'on' : ''}>{i < 4 ? '✓' : d}</span>)}</div>
        <p class="center"><b>🔥 4 dias seguidos</b></p>
      </Example>
      <How items={[
        ['book', 'Botão "Li hoje"', 'Diga em que página parou. Pronto.'],
        ['trophy', 'Desafio de 7 dias', 'Sete dias para criar o hábito'],
        ['target', 'Aba Leitura', 'Metas, títulos de leitor e projeção do ano'],
      ]} />
    </>
  )],
  ['search', 2, 'Ache o próximo livro', 'Marque os gêneros que você curte e receba sugestões. Também dá para procurar pelo nome.', () => (
    <How items={[
      ['search', 'Descobrir livros', 'Fica na Estante e na Leitura'],
      ['bookmark', 'Quero ler', 'Um toque guarda o livro na sua estante'],
      ['share', 'Mostre suas leituras', 'Crie cartões da semana, do mês ou do ano'],
    ]} />
  )],
  ['home', 3, 'Veja o que estão lendo', 'No Início aparecem as publicações. Spoilers ficam escondidos até você tocar para ver.', () => <FeedDemo />],
  ['user', 4, 'Siga outros leitores', 'Quem você segue aparece na aba "Seguindo". Quando os dois se seguem, dá para conversar no privado.', () => <People />],
  ['users', 5, 'Clubes de leitura', 'Leiam o mesmo livro juntos, com salas de conversa, pergunta do dia e enquetes.', () => (
    <>
      <Example><div class="row"><span class="wc-thumb"><Icon name="users" /></span><span class="grow"><b>Clube dos Clássicos</b><span class="muted wc-line">8 membros · Lendo: O Cortiço</span></span></div></Example>
      <How items={[
        ['users', 'Aba Grupos', 'Entre em um clube aberto ou use um convite'],
        ['plus', 'Crie o seu', 'Escolha o livro e chame os amigos'],
      ]} />
    </>
  )],
];

export function Welcome() {
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;
  useEffect(() => { markTour(); }, []); // aparecer uma vez já basta, mesmo que a pessoa saia no meio
  const finish = () => location.replace('#/'); // sem voltar para o tutorial
  const finishAt = (path) => { finish(); setTimeout(() => go(path), 0); };
  const [icon, tone, title, hint, Body] = STEPS[step];
  return (
    <div class="wc">
      <div class={'wc-hero wc-t' + tone}>
        <div class="row">
          <div class="wc-dots grow" aria-label={`Passo ${step + 1} de ${STEPS.length}`}>{STEPS.map((_, i) => <i key={i} class={i <= step ? 'on' : ''} />)}</div>
          <button type="button" class="wc-skip" onClick={finish}>Pular</button>
        </div>
        <div class="wc-head" key={step}>
          <span class="wc-icon"><Icon name={icon} size={38} /></span>
          <h1>{title}</h1>
          <p>{hint}</p>
        </div>
      </div>
      <div class="wc-body" key={step}><Body /></div>
      <div class="wc-actions">
        {last ? <>
          <button type="button" class="btn big" onClick={() => finishAt('/discover')}>Escolher um livro</button>
          <button type="button" class="btn ghost" onClick={finish}>Ir para o Início</button>
        </> : <>
          <button type="button" class="btn big" onClick={() => setStep(step + 1)}>{step ? 'Continuar' : 'Vamos lá'}</button>
          {step > 0 && <button type="button" class="btn ghost" onClick={() => setStep(step - 1)}>Voltar</button>}
        </>}
      </div>
    </div>
  );
}

export const routes = [['/welcome', Welcome]];
