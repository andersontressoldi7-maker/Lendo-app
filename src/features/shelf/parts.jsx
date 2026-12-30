import { fail } from '../../ui/validate.js';
import { useEffect, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Sheet, Loading, Progress, Cover, Icon, toast, run, confirmar } from '../../ui/index.jsx';
import { percent, updatePage, changeStatus, SHELF_IDEAS } from './data.js';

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

/** Modal rápido de página. Se chegar à última, oferece marcar como lido. */
export function PageSheet({ ub, onClose, onSaved }) {
  const total = ub.book.total_pages;
  const [page, setPage] = useState(String(ub.current_page));
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    const n = Number(page);
    if (page === '' || !Number.isInteger(n) || n < 0 || n > (total || 20000)) return fail('[data-f=pagina]', `Digite a página em que parou, de 0 a ${total || 20000}.`);
    setBusy(true);
    const ok = await run(async () => { await savePage(ub, n); return true; });
    setBusy(false);
    if (ok) { onClose(); onSaved(); }
  }
  return (
    <Sheet title="Atualizar página" onClose={onClose}>
      <form class="st-stack" onSubmit={save}>
        <Label label={total ? `Em que página você está? (de ${total})` : 'Em que página você está?'}>
          <input type="number" data-f="pagina" data-label="Página" required inputMode="numeric" min="0" max={total || 20000} value={page} autoFocus onFocus={(e) => e.target.select()} onInput={(e) => setPage(e.target.value)} />
        </Label>
        <button class="btn" disabled={busy}>Salvar</button>
      </form>
    </Sheet>
  );
}

/** Só rejeita se a página não foi salva. */
export async function savePage(ub, page) {
  await updatePage(ub, page);
  const total = ub.book.total_pages;
  if (total && page >= total && ub.status === 'reading' && await confirmar('Você terminou o livro?', 'Sim, terminei!')) {
    await run(async () => {
      await changeStatus('read', { ...ub, current_page: page }, ub.book);
      go('/done/' + ub.book_id);
    });
  } else toast('Progresso salvo');
}

/** Cartão "Lendo agora". */
export function ReadingCard({ ub, onSaved }) {
  const [page, setPage] = useState(ub.current_page);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => setPage(ub.current_page), [ub.current_page, ub.book_id]);
  const total = ub.book.total_pages;
  const pct = percent({ ...ub, current_page: page });
  const open = () => go('/book/' + ub.book_id);
  async function slide(e) {
    setBusy(true);
    const ok = await run(async () => { await savePage(ub, Number(e.target.value)); return true; });
    setBusy(false);
    if (ok) onSaved();
    else setPage(ub.current_page); // falhou: o controle volta para a página salva
  }
  return (
    <div class="card row st-now st-lift">
      <button type="button" class="st-hit" onClick={open} aria-label={ub.book.title}><Cover book={ub.book} width={88} /></button>
      <div class="grow st-stack">
        <div class="row st-now-head">
          <div class="grow"><h3 class="st-title">{ub.book.title}</h3><p class="muted">{ub.book.author}</p></div>
          <button type="button" class="icon st-dots" onClick={open} aria-label="Mais opções do livro"><Icon name="more" /></button>
        </div>
        {pct !== null && <Progress value={pct} />}
        <p class="muted">{pct !== null ? `${pct}% • Pág. ${page} de ${total}` : `Pág. ${page}`}</p>
        <div class="st-update">
          <button type="button" class="btn ghost small" onClick={() => setSheet(true)}><Icon name="plus" size={16} />Atualizar Pág.</button>
          {total && <input class="st-range" type="range" min="0" max={total} value={page} disabled={busy} aria-label="Página atual" onInput={(e) => setPage(Number(e.target.value))} onChange={slide} />}
        </div>
      </div>
      {sheet && <PageSheet ub={ub} onClose={() => setSheet(false)} onSaved={onSaved} />}
    </div>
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
