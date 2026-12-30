import { fail } from '../../ui/validate.js';
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { back } from '../../lib/router.js';
import { Header, Loading, useAsync, run, toast } from '../../ui/index.jsx';
import { year } from './data.js';
import { Label } from './parts.jsx';

function GoalForm({ goal, y }) {
  const [books, setBooks] = useState(goal?.target_books ?? '');
  const [pages, setPages] = useState(goal?.target_pages ?? '');
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    const b = Number(books), p = pages === '' ? null : Number(pages);
    if (!Number.isInteger(b) || b < 1 || b > 2000) return fail('[data-f=livros]', 'Escolha uma meta de 1 a 2000 livros.');
    if (p !== null && !(Number.isInteger(p) && p > 0 && p <= 10000000)) return fail('[data-f=paginas]', 'Digite um número inteiro de páginas ou deixe em branco.');
    setBusy(true);
    await run(async () => {
      await q(sb.from('reading_goals').upsert({ user_id: me.id, year: y, target_books: b, target_pages: p }, { onConflict: 'user_id,year' }));
      toast('Meta salva');
      back();
    });
    setBusy(false);
  }
  return (
    <form class="page" onSubmit={save}>
      <Label label={`Quantos livros você quer ler em ${y}?`}><input type="number" inputMode="numeric" min="1" max="2000" required data-required="Digite quantos livros você quer ler." data-f="livros" value={books} onInput={(e) => setBooks(e.target.value)} /></Label>
      <Label label="Meta de páginas (opcional)"><input type="number" inputMode="numeric" min="1" data-f="paginas" value={pages} onInput={(e) => setPages(e.target.value)} /></Label>
      <button class="btn" disabled={busy}>Salvar meta</button>
    </form>
  );
}

export function Goal() {
  const y = year();
  const [data, reload, error] = useAsync(async () => ({ goal: await q(sb.from('reading_goals').select('*').eq('user_id', me.id).eq('year', y).maybeSingle()) }), []);
  return (
    <>
      <Header title={`Meta de ${y}`} />
      {data ? <GoalForm goal={data.goal} y={y} /> : <div class="page"><Loading error={error} onRetry={reload} /></div>}
    </>
  );
}
