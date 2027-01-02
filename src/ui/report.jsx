// Denúncia: a pessoa escolhe o motivo e descreve o que aconteceu.
import { useState } from 'preact/hooks';
import { sb } from '../lib/sb.js';
import { Sheet, toast, run } from './index.jsx';
import { fail } from './validate.js';

export const CATEGORIES = [
  ['spam', 'Spam ou propaganda'], ['harassment', 'Assédio ou bullying'], ['hate', 'Discurso de ódio'], ['sexual', 'Conteúdo sexual'],
  ['violence', 'Violência ou ameaça'], ['child', 'Risco a criança ou adolescente'], ['fake', 'Perfil falso ou golpe'], ['plagiarism', 'Plágio'], ['spoiler', 'Spoiler sem aviso'], ['other', 'Outro'],
];

/** `target` é uma destas: { post_id }, { message_id }, { dm_id } ou { reported_user_id }. */
export function ReportSheet({ title = 'Denunciar', target, onClose }) {
  const [category, setCategory] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(e) {
    e.preventDefault();
    if (!category) return fail('[data-f=motivos]', 'Escolha um motivo.');
    if (!reason.trim()) return fail('[data-f=descricao]', 'Conte o que aconteceu.');
    setBusy(true);
    await run(async () => {
      const { error } = await sb.from('reports').insert({ ...target, category, reason: reason.trim() });
      if (error && error.code !== '23505') throw new Error(error.message);
      toast(error ? 'Você já fez essa denúncia.' : 'Denúncia enviada. A administração vai analisar.');
      onClose();
    });
    setBusy(false);
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <form class="report" onSubmit={send} noValidate>
        <div class="report-reasons" data-f="motivos" role="radiogroup" aria-label="Motivo">
          {CATEGORIES.map(([k, label]) => <button type="button" role="radio" aria-checked={category === k} key={k} class={'chip' + (category === k ? ' on' : '')} onClick={() => setCategory(k)}>{label}</button>)}
        </div>
        <label class="field">O que aconteceu?<textarea data-f="descricao" maxLength={300} value={reason} onInput={(e) => setReason(e.target.value)} placeholder="Descreva o problema" /></label>
        <button class="btn" disabled={busy}>Enviar denúncia</button>
      </form>
    </Sheet>
  );
}
