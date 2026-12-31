// Passo a passo: uma pergunta por tela, até a pessoa entender o livro que quer escrever.
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Loading, Empty, useAsync, run, toast } from '../../ui/index.jsx';
import { STEPS, filled } from './fields.js';
import './write.css';

const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
const keep = (key, value) => { try { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); } catch { /* sem armazenamento */ } };

/** `book` vazio cria um livro novo. O que foi respondido fica guardado no aparelho até salvar. */
function Wizard({ book }) {
  const key = `lendo-ficha-${me.id}-${book?.id || 'novo'}`;
  const [start] = useState(() => ({ title: book?.title || '', plan: book?.plan || {}, ...load(key) }));
  const [plan, setPlan] = useState(start.plan);
  const [title, setTitle] = useState(start.title);
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const step = STEPS[at];
  const last = at === STEPS.length;
  const answer = (value) => { const next = { ...plan, [step.key]: value }; setPlan(next); keep(key, { title, plan: next }); };
  const rename = (value) => { setTitle(value); keep(key, { title: value, plan }); };
  const move = (n) => { setAt(n); scrollTo(0, 0); };

  async function save() {
    if (!title.trim()) return toast('Dê um nome ao livro. Dá para mudar depois.', 'error');
    setBusy(true);
    await run(async () => {
      const clean = Object.fromEntries(filled(plan).map((s) => [s.key, plan[s.key].trim()]));
      if (book) {
        await q(sb.from('writings').update({ title: title.trim(), plan: clean, updated_at: new Date().toISOString() }).eq('id', book.id));
        keep(key, null); history.back();
      } else {
        const row = await q(sb.from('writings').insert({ title: title.trim(), plan: clean, synopsis: (clean.idea || '').slice(0, 600) }).select('id').single());
        keep(key, null); location.replace('#/escrever/' + row.id);
      }
    });
    setBusy(false);
  }

  return (
    <>
      <Header title={book ? 'Ficha do livro' : 'Meu novo livro'} />
      <div class="page">
        <div class="wr-progress" role="progressbar" aria-valuemin="1" aria-valuemax={STEPS.length + 1} aria-valuenow={at + 1}><i style={{ width: ((at + 1) * 100) / (STEPS.length + 1) + '%' }} /></div>
        {!last ? (
          <>
            <span class="wr-count">Pergunta {at + 1} de {STEPS.length}</span>
            <h2 class="wr-q">{step.q}</h2>
            {step.hint && <p class="muted">{step.hint}</p>}
            {step.chips
              ? <div class="wr-chips">{step.chips.map((c) => <button type="button" key={c} class={'chip' + (plan[step.key] === c ? ' on' : '')} aria-pressed={plan[step.key] === c} onClick={() => answer(plan[step.key] === c ? '' : c)}>{c}</button>)}</div>
              : (
                <>
                  <textarea key={step.key} class="wr-answer" aria-label={step.q} maxLength={step.max} value={plan[step.key] || ''} onInput={(e) => answer(e.target.value)} />
                  <p class="wr-example"><b>Exemplo:</b> {step.ex}</p>
                </>
              )}
            <button type="button" class="btn" onClick={() => move(at + 1)}>{plan[step.key]?.trim() ? 'Continuar' : 'Pular'}</button>
          </>
        ) : (
          <>
            <h2 class="wr-q">Este é o seu livro</h2>
            {filled(plan).length
              ? <dl class="card wr-sheet">{filled(plan).map((s) => <div key={s.key}><dt>{s.short}</dt><dd>{plan[s.key]}</dd></div>)}</dl>
              : <p class="muted">Você pulou as perguntas. Tudo bem: dá para responder depois.</p>}
            <label class="field">Nome do livro<input value={title} maxLength={120} placeholder="Ex.: A casa da rua 7" onInput={(e) => rename(e.target.value)} /></label>
            <button type="button" class="btn" disabled={busy} onClick={save}>{book ? 'Salvar ficha' : 'Criar livro e escrever'}</button>
          </>
        )}
        {at > 0 && <button type="button" class="btn link" onClick={() => move(at - 1)}>Voltar uma pergunta</button>}
      </div>
    </>
  );
}

export const NewPlan = () => <Wizard />;

export function EditPlan({ id }) {
  const [data, reload, error] = useAsync(() => q(sb.from('writings').select('id,title,plan').eq('id', id).maybeSingle()).then((book) => ({ book })), [id]);
  if (!data) return <><Header title="Ficha do livro" /><div class="page"><Loading error={error} onRetry={reload} /></div></>;
  if (!data.book) return <><Header title="Ficha do livro" /><Empty title="Livro não encontrado">Ele pode ter sido apagado.</Empty></>;
  return <Wizard book={data.book} />;
}
