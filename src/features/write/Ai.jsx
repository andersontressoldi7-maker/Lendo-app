// Usar IA no livro: aviso da marca "IA" e passo a passo de cada assistente.
// Dois caminhos: copiar e colar (qualquer IA) ou ligar direto por MCP (endereço secreto).
import { useState } from 'preact/hooks';
import { sb, q, SB_URL } from '../../lib/sb.js';
import { Sheet, Icon, toast, run, useAsync, confirmar } from '../../ui/index.jsx';
import { planText } from './fields.js';

export const AiTag = () => <span class="wr-ai" title="Feito com inteligência artificial">IA</span>;

const copyText = async (value, done) => {
  try { await navigator.clipboard.writeText(value); toast(done); } catch { toast('Toque e segure no texto para copiar.', 'error'); }
};

const ask = (book) => `Estou escrevendo um livro chamado "${book.title}".${book.synopsis ? ` Sinopse: ${book.synopsis}` : ''}
${planText(book.plan) ? `\nFicha da história:\n${planText(book.plan)}\n\n` : ''}Me ajude a escrever o próximo capítulo, em português do Brasil.
Escreva só texto original, sem copiar outros autores, adequado para adolescentes.
Antes de escrever, me pergunte o que eu quero que aconteça.`;

const NAMES = [['chatgpt', 'ChatGPT'], ['gemini', 'Gemini'], ['claude', 'Claude'], ['other', 'Outra IA']];
const OPEN = { chatgpt: 'o aplicativo do ChatGPT (ou chatgpt.com)', gemini: 'o aplicativo do Gemini (ou gemini.google.com)', claude: 'o aplicativo do Claude (ou claude.ai)', other: 'o seu assistente de IA' };

/** Passos para ligar direto. `note` diz quem consegue, hoje (conferido em dezembro de 2026). */
const DIRECT = {
  claude: {
    note: 'Funciona em todos os planos. No gratuito, o Claude aceita um conector personalizado.',
    steps: ['Toque em "Gerar meu endereço", aqui embaixo, e depois em "Copiar endereço".',
      'No navegador, abra claude.ai e entre na sua conta. No celular, serve o próprio navegador.',
      'Abra o menu e toque em "Customize" (Personalizar) e depois em "Connectors" (Conectores). O atalho é claude.ai/customize/connectors.',
      'Toque em "Add custom connector" (Adicionar conector personalizado).',
      'Em nome, escreva Lendo. Em "MCP server URL", cole o endereço que você copiou.',
      'Se perguntar sobre autenticação, escolha "No sign-in" (sem login). Toque em "Add".',
      'Abra uma conversa nova, toque no "+", depois em "Connectors", e ligue o Lendo.',
      'Peça: "Crie um livro no Lendo sobre uma menina e um farol e escreva o primeiro capítulo". Quando ele pedir permissão, aprove.',
      'Volte aqui e abra "Escrever": o livro estará na lista, com a marca IA.'],
  },
  chatgpt: {
    note: 'Atenção: pela documentação disponível, só as contas Business, Enterprise e Edu do ChatGPT conseguem gravar por conector. Nas contas grátis e Plus, use o "Copiar e colar".',
    steps: ['Gere e copie o seu endereço, aqui embaixo.', 'No computador, ou no navegador em modo computador, abra chatgpt.com/plugins.',
      'Toque no "+" e em "Add custom MCP server" (Adicionar servidor MCP).', 'Em nome, escreva Lendo e cole o endereço.',
      'Em autenticação, escolha "No authentication" (sem autenticação).', 'Marque que entende o aviso, toque em "Create as a plugin" e instale.',
      'Abra uma conversa nova e peça para criar o livro no Lendo.'],
  },
  gemini: {
    note: 'Atenção: hoje o Google só libera conectores próprios no Gemini para maiores de 18 nos Estados Unidos, em inglês. No Brasil, use o "Copiar e colar".',
    steps: ['Gere e copie o seu endereço, aqui embaixo.', 'No computador, abra gemini.google.com.',
      'Toque em "Settings" (Configurações) e em "Connected Apps" (Apps conectados).', 'Em "Custom apps", toque em "Add a custom app".',
      'Cole o endereço, toque em "Next" e siga a tela.', 'Na conversa, digite @ e escolha o Lendo.'],
  },
  other: {
    note: 'Serve se a sua IA aceitar um servidor MCP remoto, também chamado de conector personalizado.',
    steps: ['Gere e copie o seu endereço, aqui embaixo.', 'Nas configurações da sua IA, procure por "Conectores", "Apps" ou "MCP".',
      'Adicione um servidor remoto, cole o endereço e escolha "sem autenticação".', 'Peça para criar o livro no Lendo.'],
  },
};

function Address() {
  const [status, reload] = useAsync(() => q(sb.rpc('mcp_key_status')).then((since) => ({ since })), []);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const create = async () => {
    if (status?.since && !(await confirmar('O endereço antigo vai parar de funcionar. Gerar outro?', 'Gerar outro'))) return;
    setBusy(true);
    await run(async () => { setUrl(`${SB_URL}/functions/v1/mcp?key=${await q(sb.rpc('mcp_key_new'))}`); reload(); });
    setBusy(false);
  };
  const off = () => run(async () => { await q(sb.rpc('mcp_key_revoke')); setUrl(''); reload(); toast('IA desconectada'); });
  return (
    <>
      {url ? (
        <>
          <input class="wr-url" readOnly value={url} aria-label="Seu endereço secreto" onFocus={(e) => e.target.select()} />
          <button type="button" class="btn" onClick={() => copyText(url, 'Endereço copiado')}>Copiar endereço</button>
          <p class="muted">Não mostre a ninguém: quem tiver esse endereço lê e altera os seus livros. Ele não aparece de novo.</p>
        </>
      ) : <button type="button" class="btn" disabled={busy || !status} onClick={create}>{status?.since ? 'Gerar outro endereço' : 'Gerar meu endereço'}</button>}
      {status?.since && <button type="button" class="btn link" onClick={off}>Desconectar a IA</button>}
    </>
  );
}

const Steps = ({ list }) => <ol class="wr-steps">{list.map((s) => <li key={s}>{s}</li>)}</ol>;

function Guide({ book }) {
  const [who, setWho] = useState('chatgpt');
  const [way, setWay] = useState('copy');
  const name = NAMES.find(([k]) => k === who)[1];
  const pick = (k) => { setWho(k); setWay(k === 'claude' ? 'direct' : 'copy'); };
  return (
    <>
      <b>1. Qual IA você usa?</b>
      <div class="wr-chips">{NAMES.map(([k, label]) => <button type="button" key={k} class={'chip' + (k === who ? ' on' : '')} aria-pressed={k === who} onClick={() => pick(k)}>{label}</button>)}</div>
      <b>2. Como quer usar?</b>
      <div class="segment">{[['copy', 'Copiar e colar'], ['direct', 'Ligar direto']].map(([k, label]) => <button type="button" key={k} class={k === way ? 'on' : ''} aria-pressed={k === way} onClick={() => setWay(k)}>{label}</button>)}</div>
      {way === 'copy' ? (
        <>
          <p class="muted">Funciona com qualquer conta, inclusive grátis, no celular.</p>
          <Steps list={[
            book ? 'Toque em "Copiar pedido pronto", aqui embaixo.' : 'Volte, crie ou abra um livro e toque em "Usar IA": lá aparece o pedido pronto, com o nome do seu livro.',
            `Abra ${OPEN[who]} e comece uma conversa nova.`,
            'Toque e segure na caixa de mensagem, escolha "Colar" e envie.',
            'Responda o que a IA perguntar e peça ajustes até gostar do capítulo.',
            'Toque e segure na resposta e escolha "Copiar" (ou toque no ícone de copiar).',
            'Volte ao Lendo, abra o seu livro, toque em "Novo capítulo" (ou abra um), e cole no texto.',
            'Leia tudo com calma e mude o que quiser. O texto é salvo sozinho.',
          ]} />
          {book && <button type="button" class="btn" onClick={() => copyText(ask(book), 'Pedido copiado. Agora abra ' + name + '.')}>Copiar pedido pronto</button>}
        </>
      ) : (
        <>
          <p class="muted">A IA cria o livro e os capítulos direto no Lendo, sem copiar nada.</p>
          <p class={who === 'claude' || who === 'other' ? 'muted' : 'alert'}>{DIRECT[who].note}</p>
          <Steps list={DIRECT[who].steps} />
          <Address />
        </>
      )}
    </>
  );
}

/** `book` é o livro aberto (se houver). `onMark` grava a marca IA nele. */
export function AiSheet({ book, onMark, onClose }) {
  const [ok, setOk] = useState(!!book?.ai);
  const [busy, setBusy] = useState(false);
  const accept = async () => {
    setBusy(true);
    if (book) await run(async () => { await q(sb.from('writings').update({ ai: true }).eq('id', book.id)); onMark(); setOk(true); });
    else setOk(true);
    setBusy(false);
  };
  return (
    <Sheet title="Escrever com IA" onClose={onClose}>
      {!ok ? (
        <>
          <p class="notice">{book ? <>Ao usar IA, o livro <b>"{book.title}"</b> fica com a marca <AiTag /> para todos saberem. Não dá para tirar depois.</> : <>Todo livro escrito com IA fica com a marca <AiTag /> para todos saberem. Não dá para tirar depois.</>}</p>
          <p class="muted">A IA pode errar ou repetir textos que já existem. Leia e revise antes de mostrar a alguém.</p>
          <button type="button" class="btn" disabled={busy} onClick={accept}>Entendi, quero usar IA</button>
          <button type="button" class="btn link" onClick={onClose}>Agora não</button>
        </>
      ) : <Guide book={book} />}
    </Sheet>
  );
}

/** A chamada que aparece nas telas de escrita. */
export const AiNotice = ({ onClick }) => (
  <button type="button" class="wr-notice" onClick={onClick}>
    <AiTag /><span class="grow"><b>Você pode usar IA para escrever</b><small>Veja como fazer no ChatGPT, Gemini, Claude e outras</small></span><Icon name="back" size={18} />
  </button>
);
