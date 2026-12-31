// Liga a IA da própria pessoa ao Lendo por MCP. O endereço é secreto e aparece uma vez só.
import { useState } from 'preact/hooks';
import { sb, q, SB_URL } from '../../lib/sb.js';
import { Sheet, toast, run, useAsync, confirmar } from '../../ui/index.jsx';

export const AiTag = () => <span class="wr-ai" title="Feito com inteligência artificial">IA</span>;

export function AiConnect({ onClose }) {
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
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast('Endereço copiado'); } catch { toast('Toque e segure no endereço para copiar.', 'error'); }
  };
  return (
    <Sheet title="Escrever com IA" onClose={onClose}>
      <p>Use o seu próprio assistente de IA para criar livros aqui. Ele precisa aceitar conectores <b>MCP</b>.</p>
      <ol class="wr-steps">
        <li>Gere o seu endereço.</li>
        <li>No assistente, adicione um conector personalizado e cole o endereço.</li>
        <li>Peça, por exemplo: "crie um livro no Lendo sobre uma menina e um farol".</li>
      </ol>
      <p class="muted">Todo livro escrito pela IA recebe a marca <AiTag />, que não pode ser retirada.</p>
      {url && <><input class="wr-url" readOnly value={url} aria-label="Seu endereço secreto" onFocus={(e) => e.target.select()} /><button type="button" class="btn" onClick={copy}>Copiar endereço</button><p class="muted">Não mostre a ninguém: quem tiver esse endereço lê e altera os seus livros. Ele não aparece de novo.</p></>}
      {!url && <button type="button" class="btn" disabled={busy || !status} onClick={create}>{status?.since ? 'Gerar outro endereço' : 'Gerar meu endereço'}</button>}
      {status?.since && <button type="button" class="btn link" onClick={off}>Desconectar a IA</button>}
    </Sheet>
  );
}
