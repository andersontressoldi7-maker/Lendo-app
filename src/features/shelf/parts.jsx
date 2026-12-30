import { fail } from '../../ui/validate.js';
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Sheet, Loading, Progress, Cover, run } from '../../ui/index.jsx';
import { percent, SHELF_IDEAS } from './data.js';

export const Label = ({ label, children }) => <label class="field">{label}{children}</label>;

export const More = ({ list }) => (
  <>
    {list.error && <Loading error={list.error} onRetry={list.more ? undefined : list.reload} />}
    {list.more && <button type="button" class="btn ghost" disabled={list.busy} onClick={list.next}>Carregar mais</button>}
  </>
);

export const BookRow = ({ book, onClick, children }) => (
  <div class="card row">
    <button type="button" class="st-hit row grow" onClick={onClick}>
      <Cover book={book} width={48} />
      <span class="grow">
        <strong class="st-title">{book.title}</strong>
        <span class="muted st-block">{[book.author, book.published_year, book.total_pages && book.total_pages + ' pág.'].filter(Boolean).join(' · ')}</span>
      </span>
    </button>
    {children}
  </div>
);

/** Cartão "Lendo agora". Registrar fica no botão flutuante da tela. */
export function ReadingCard({ ub }) {
  const total = ub.book.total_pages;
  const pct = percent(ub);
  return (
    <button type="button" class="card row st-now" onClick={() => go('/book/' + ub.book_id)}>
      <Cover book={ub.book} width={72} />
      <span class="grow st-stack">
        <span><strong class="st-title">{ub.book.title}</strong><span class="muted st-block">{ub.book.author}</span></span>
        {pct !== null && <Progress value={pct} />}
        <span class="muted">{pct !== null ? `${pct}% • Pág. ${ub.current_page} de ${total}` : `Pág. ${ub.current_page}`}</span>
      </span>
    </button>
  );
}

/** Modal para criar estante, com as sugestões da especificação. */
export function NewShelfSheet({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  async function create(e) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return fail('[data-f=estante]', 'Dê um nome para a estante, como “Favoritos”.');
    setBusy(true);
    const row = await run(async () => {
      const found = await q(sb.from('shelves').select('id').eq('user_id', me.id).eq('name', n).maybeSingle());
      if (found) return fail('[data-f=estante]', 'Você já tem uma estante com esse nome. Escolha outro.');
      return q(sb.from('shelves').insert({ user_id: me.id, name: n }).select().single());
    });
    setBusy(false);
    if (row) { onClose(); onCreated(row); }
  }
  return (
    <Sheet title="Nova estante" onClose={onClose}>
      <div class="wrap">{SHELF_IDEAS.map((s) => <button type="button" key={s} class={'chip' + (s === name ? ' on' : '')} onClick={() => setName(s)}>{s}</button>)}</div>
      <form class="st-stack" onSubmit={create}>
        <input data-f="estante" value={name} maxLength={60} placeholder="Nome da estante" onInput={(e) => setName(e.target.value)} />
        <button class="btn" disabled={busy}>Criar estante</button>
      </form>
    </Sheet>
  );
}
