// Suporte: a pessoa abre um chamado e conversa com a administração.
import { useState } from 'preact/hooks';
import { sb, me, q, CONTATO } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Loading, Empty, useAsync, run, toast, logo } from '../../ui/index.jsx';
import { fail } from '../../ui/validate.js';
import './support.css';

export const STATUS = { open: 'Aguardando resposta', answered: 'Respondido', closed: 'Encerrado' };
export const stamp = (s) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export const MODERACAO = ['Sua denúncia foi analisada', 'Conteúdo removido pela moderação', 'Sua conta foi suspensa'];
export const MODERADORES = 'Lendo · Moderadores';

export const Thread = ({ messages, mine, team = 'Equipe Lendo' }) => messages.map((m) => (
  <div key={m.id} class={'sp-msg' + (m.from_admin === mine ? ' mine' : '')}>
    <b>{m.from_admin ? team : mine ? 'Usuário' : 'Você'}</b><p>{m.content}</p><time>{stamp(m.created_at)}</time>
  </div>
));

function Support() {
  const [data, reload, error] = useAsync(() => q(sb.from('support_tickets').select('*').eq('user_id', me.id).order('updated_at', { ascending: false }).limit(50)), []);
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(e) {
    e.preventDefault();
    if (!subject.trim()) return fail('[data-f=assunto]', 'Escreva o assunto.');
    if (!text.trim()) return fail('[data-f=mensagem]', 'Conte o que está acontecendo.');
    setBusy(true);
    await run(async () => {
      const t = await q(sb.from('support_tickets').insert({ subject: subject.trim() }).select('id').single());
      await q(sb.from('support_messages').insert({ ticket_id: t.id, content: text.trim() }));
      setSubject(''); setText('');
      toast('Pedido enviado. A resposta aparece aqui.');
      reload();
    });
    setBusy(false);
  }
  return (
    <>
      <Header title="Suporte" />
      <div class="page">
        <form class="card sp-form" onSubmit={send} noValidate>
          <h2>Precisa de ajuda?</h2>
          <label class="field">Assunto<input data-f="assunto" maxLength={100} value={subject} onInput={(e) => setSubject(e.target.value)} placeholder="Ex.: não consigo entrar no grupo" /></label>
          <label class="field">Mensagem<textarea data-f="mensagem" maxLength={1000} value={text} onInput={(e) => setText(e.target.value)} /></label>
          <button class="btn" disabled={busy}>Enviar</button>
        </form>
        {!data ? <Loading error={error} onRetry={reload} /> : data.length > 0 && <>
          <h2>Meus pedidos</h2>
          {data.map((t) => (
            <button key={t.id} class="card sp-item" onClick={() => go('/support/' + t.id)}>
              <b>{t.subject}</b><span class="muted">{STATUS[t.status]} · {stamp(t.updated_at)}</span>
            </button>
          ))}
        </>}
        <p class="muted center">Também dá para escrever para <a href={`mailto:${CONTATO}?subject=Lendo%20-%20suporte`}>{CONTATO}</a></p>
      </div>
    </>
  );
}

function Ticket({ id }) {
  const [data, reload, error] = useAsync(async () => {
    const [ticket, messages] = await Promise.all([
      q(sb.from('support_tickets').select('*').eq('id', id).maybeSingle()),
      q(sb.from('support_messages').select('*').eq('ticket_id', id).order('id').limit(200)),
    ]);
    return { ticket, messages };
  }, [id]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return fail('[data-f=resposta]', 'Escreva a mensagem.');
    setBusy(true);
    await run(async () => { await q(sb.from('support_messages').insert({ ticket_id: Number(id), content: text.trim() })); setText(''); reload(); });
    setBusy(false);
  }
  if (!data) return <><Header title="Pedido" /><div class="page"><Loading error={error} onRetry={reload} /></div></>;
  if (!data.ticket) return <><Header title="Pedido" /><Empty title="Pedido não encontrado" /></>;
  return (
    <>
      <Header title={data.ticket.subject} />
      <div class="page">
        <Thread messages={data.messages} mine={false} team={MODERACAO.includes(data.ticket.subject) ? MODERADORES : undefined} />
        <form class="sp-form" onSubmit={send} noValidate>
          <textarea data-f="resposta" maxLength={1000} value={text} onInput={(e) => setText(e.target.value)} placeholder={MODERACAO.includes(data.ticket.subject) ? 'Não concorda? Conte por quê' : 'Escreva uma mensagem'} aria-label="Mensagem" />
          <button class="btn" disabled={busy}>Enviar</button>
        </form>
      </div>
    </>
  );
}

// Conversa fixa com o perfil dos moderadores: os avisos de moderação da pessoa, cada um com a sua resposta.
function Moderators() {
  const [data, reload, error] = useAsync(() => q(sb.from('support_tickets').select('*, support_messages(id,content,from_admin)').eq('user_id', me.id).in('subject', MODERACAO).order('updated_at', { ascending: false }).limit(50)), []);
  return (
    <>
      <Header title={MODERADORES} />
      <div class="page">
        <div class="sp-mod"><img src={logo} alt="" width="56" height="56" /><span class="mod-tag">Moderadores</span></div>
        {!data ? <Loading error={error} onRetry={reload} /> : !data.length ? <Empty title="Nenhum aviso" /> : data.map((t) => (
          <button key={t.id} class="card sp-item" onClick={() => go('/support/' + t.id)}>
            <b>{t.subject}</b>
            <span>{[...t.support_messages].sort((a, b) => b.id - a.id).find((m) => m.from_admin)?.content}</span>
            <span class="muted">{stamp(t.updated_at)} · Toque para ver ou contestar</span>
          </button>
        ))}
      </div>
    </>
  );
}

export const routes = [['/moderadores', Moderators], ['/support', Support], ['/support/:id', Ticket]];
