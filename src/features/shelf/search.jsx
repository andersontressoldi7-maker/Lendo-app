// Busca e cadastro de livros (usado em /add-book e no BookPicker).
// Sem <form>: o BookPicker pode ser aberto dentro do formulário de outra tela.
import { fail } from '../../ui/validate.js';
import { useEffect, useRef, useState } from 'preact/hooks';
import { searchBooks, ensureBook } from '../../lib/books.js';
import { friendly } from '../../lib/sb.js';
import { Sheet, Empty, Loading, toast, run } from '../../ui/index.jsx';
import { BookRow, Label } from './parts.jsx';

const onEnter = (fn) => (e) => { if (e.key === 'Enter') { e.preventDefault(); fn(); } };

export function BookSearch({ initial = '', onPick }) {
  const [term, setTerm] = useState(initial);
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [manual, setManual] = useState(false);
  const seq = useRef(0);
  const picking = useRef(false);

  async function search(t = term) {
    if (!t.trim()) return fail('[data-f=busca]', 'Digite o título, o autor ou o ISBN do livro.');
    const n = ++seq.current;
    setBusy(true); setError('');
    try {
      const r = await searchBooks(t);
      if (n === seq.current) setResults(r);
    } catch (e) {
      if (n === seq.current) { setResults(null); setError(friendly(e.message)); }
    }
    if (n === seq.current) setBusy(false);
  }
  useEffect(() => { if (initial) { setTerm(initial); search(initial); } }, [initial]);

  async function pick(book) {
    if (picking.current) return;
    picking.current = true;
    const row = await run(() => ensureBook(book));
    if (row) await run(() => onPick(row));
    picking.current = false;
  }

  if (manual) return <ManualForm initial={term} onPick={pick} onCancel={() => setManual(false)} />;
  return (
    <div class="st-stack">
      <div class="row">
        <input class="grow" type="search" data-f="busca" value={term} placeholder="Título, autor ou ISBN" onInput={(e) => setTerm(e.target.value)} onKeyDown={onEnter(() => search())} />
        <button type="button" class="btn" disabled={busy} onClick={() => search()}>Buscar</button>
      </div>
      {busy && <Loading />}
      {error && !busy && <Loading error={error} onRetry={() => search()} />}
      {!busy && results?.length === 0 && <Empty title="Nenhum livro encontrado">Tente outro termo ou cadastre o livro.</Empty>}
      {!busy && results?.map((b) => <BookRow key={b.external_id} book={b} onClick={() => pick(b)} />)}
      <button type="button" class="btn ghost" onClick={() => setManual(true)}>Cadastrar manualmente</button>
    </div>
  );
}

function ManualForm({ initial, onPick, onCancel }) {
  const digits = initial.replace(/[\s-]/g, '');
  const isIsbn = /^\d{13}$/.test(digits);
  const [f, set] = useState({ title: isIsbn ? '' : initial, author: '', pages: '', isbn: isIsbn ? digits : '', year: '' });
  const field = (k) => ({ value: f[k], onInput: (e) => set({ ...f, [k]: e.target.value }), onKeyDown: onEnter(save) });
  function save() {
    const title = f.title.trim();
    const isbn = f.isbn.replace(/[\s-]/g, '');
    const pages = f.pages ? Number(f.pages) : null;
    if (!title) return fail('[data-f=title]', 'Escreva o título do livro.');
    if (isbn && !/^\d{13}$/.test(isbn)) return fail('[data-f=isbn]', `O ISBN precisa ter 13 números (você digitou ${isbn.replace(/\D/g, '').length}). Ou deixe em branco.`);
    if (pages !== null && !(Number.isInteger(pages) && pages >= 1 && pages <= 20000)) return fail('[data-f=pages]', 'Digite o total de páginas, de 1 a 20000, ou deixe em branco.');
    onPick({ title, author: f.author.trim(), total_pages: pages, isbn_13: isbn || null, published_year: f.year ? parseInt(f.year, 10) || null : null });
  }
  return (
    <div class="st-stack">
      <Label label="Título"><input maxLength={300} data-f="title" {...field('title')} /></Label>
      <Label label="Autor"><input maxLength={200} {...field('author')} /></Label>
      <Label label="Total de páginas"><input type="number" inputMode="numeric" min="1" max="20000" data-f="pages" {...field('pages')} /></Label>
      <Label label="ISBN (opcional)"><input inputMode="numeric" maxLength={17} data-f="isbn" {...field('isbn')} /></Label>
      <Label label="Ano (opcional)"><input type="number" inputMode="numeric" {...field('year')} /></Label>
      <button type="button" class="btn" onClick={save}>Salvar livro</button>
      <button type="button" class="btn ghost" onClick={onCancel}>Voltar para a busca</button>
    </div>
  );
}

/** Contrato: modal de busca de livro. onPick recebe a linha de `books` (já salva). */
export const BookPicker = ({ onPick, onClose }) => (
  <Sheet title="Escolher livro" onClose={onClose}><BookSearch onPick={onPick} /></Sheet>
);
