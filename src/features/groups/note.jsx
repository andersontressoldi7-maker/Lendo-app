// Recado fixado no topo do grupo (encontro, combinado, aviso). Só a moderação escreve.
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { Icon, Sheet, useAsync, confirmar, toast } from '../../ui/index.jsx';
import { ReportSheet } from '../../ui/report.jsx';
import { fail } from '../../ui/validate.js';
import { useBusy, dataBR } from './util.jsx';

export function Note({ gid, mod }) {
  const [data, reload] = useAsync(async () => ({
    note: await q(sb.from('group_notes').select('content,updated_at,author_id,author:profiles!group_notes_author_id_fkey(display_name)').eq('group_id', gid).maybeSingle()),
  }), [gid]);
  const [text, setText] = useState(null); // texto em edição
  const [reporting, setReporting] = useState(false);
  const [busy, act] = useBusy();
  if (!data) return null; // o recado é um extra: se falhar, a página do grupo segue
  const { note } = data;

  const save = (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) return fail('[data-f=recado]', 'Escreva o recado antes de fixar.');
    act(async () => {
      await q(sb.from('group_notes').upsert({ group_id: gid, content }, { onConflict: 'group_id' }));
      await reload();
      setText(null);
      toast('Recado fixado');
    });
  };
  const remove = async () => {
    setText(null);
    if (!(await confirmar('Tirar o recado do grupo?', 'Tirar recado'))) return;
    act(async () => { await q(sb.from('group_notes').delete().eq('group_id', gid)); await reload(); });
  };
  // Data no fuso do aparelho.
  const when = note && dataBR(new Date(note.updated_at).toLocaleDateString('sv'));

  return (
    <>
      {note ? (
        <section class="card g-note" aria-label="Recado do grupo">
          <h3><Icon name="bookmark" size={16} fill />Recado do grupo</h3>
          <p class="g-text">{note.content}</p>
          <div class="row">
            <span class="muted grow">{note.author?.display_name ? note.author.display_name + ' • ' : ''}{when}</span>
            {mod && <button type="button" class="g-link" onClick={() => setText(note.content)}>Editar</button>}
            {note.author_id && note.author_id !== me.id && <button type="button" class="g-link muted" onClick={() => setReporting(true)}>Denunciar</button>}
          </div>
        </section>
      ) : mod && <button type="button" class="g-link g-pin" onClick={() => setText('')}><Icon name="bookmark" size={16} />Fixar um recado</button>}
      {text !== null && (
        <Sheet title="Recado do grupo" onClose={() => setText(null)}>
          <form class="g-form" onSubmit={save} noValidate>
            <textarea data-f="recado" aria-label="Recado" maxLength={300} value={text} onInput={(e) => setText(e.target.value)} placeholder="Ex.: Sábado às 16h conversamos sobre a parte 1." />
            <span class="muted">{text.length}/300 • aparece no topo do grupo</span>
            <button class="btn" disabled={busy}>Fixar recado</button>
            {note && <button type="button" class="btn ghost" disabled={busy} onClick={remove}>Tirar recado</button>}
          </form>
        </Sheet>
      )}
      {reporting && <ReportSheet title="Denunciar recado" target={{ reported_user_id: note.author_id }} onClose={() => setReporting(false)} />}
    </>
  );
}
