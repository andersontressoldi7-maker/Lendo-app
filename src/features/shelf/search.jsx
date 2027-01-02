// Busca e cadastro de livros (usado em /add-book e no BookPicker).
// Sem <form>: o BookPicker pode ser aberto dentro do formulário de outra tela.
import { fail } from '../../ui/validate.js';
import { useEffect, useRef, useState } from 'preact/hooks';
import { searchBooks, ensureBook } from '../../lib/books.js';
import { friendly } from '../../lib/sb.js';
import { Sheet, Empty, Loading, Filters, toast, run } from '../../ui/index.jsx';
import { BookRow, Label } from './parts.jsx';

const onEnter = (fn) => (e) => { if (e.key === 'Enter') { e.preventDefault(); fn(); } };

export function BookSearch({ initial = '', onPick }) {
  const [term, setTerm] = useState(initial);
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [manual, setManual] = useState(false);
  const [covers, setCovers] = useState(false);
  const [recent, setRecent] = useState(false);
  const seq = useRef(0);
  const picking = useRef(false);

  async function search(t) {
    const n = ++seq.current;
    setBusy(true); setError(''); setResults(null);
    try {
      const r = await searchBooks(t, (part) => { if (n === seq.current) setResults(part); });
      if (n === seq.current) setResults(r);
    } catch (e) {
      if (n === seq.current) { setResults(null); setError(friendly(e.message)); }
    }
    if (n === seq.current) setBusy(false);
  }
  useEffect(() => { if (initial) setTerm(initial); }, [initial]);
  // Busca sozinho enquanto a pessoa digita.
  useEffect(() => {
    if (term.trim().length < 3) { seq.current++; setResults(null); setBusy(false); setError(''); return; }
    const timer = setTimeout(() => search(term), 500);
    return () => clearTimeout(timer);
  }, [term]);

  async function pick(book) {
    if (picking.current) return;
    picking.current = true;
    const row = await run(() => ensureBook(book));
    if (row) await run(() => onPick(row));
    picking.current = false;
  }

  // Filtros só sobre o que já veio; sem "Mais recentes", vale a ordem da busca (o mais parecido primeiro).
  const kept = results && (covers ? results.filter((b) => b.cover_url) : results);
  const shown = kept && (recent ? [...kept].sort((a, b) => (b.published_year || 0) - (a.published_year || 0)) : kept);
  const filters = [
    (covers || results?.some((b) => b.cover_url) && results.some((b) => !b.cover_url)) && ['covers', 'Com capa', covers],
    (recent || new Set(results?.map((b) => b.published_year).filter(Boolean)).size > 1) && ['recent', 'Mais recentes', recent],
  ].filter(Boolean);

  if (manual) return <ManualForm initial={term} onPick={pick} onCancel={() => setManual(false)} />;
  return (
    <div class="st-stack">
      <input type="search" value={term} placeholder="Digite o nome do livro" aria-label="Nome do livro, autor ou ISBN" autocomplete="off" autoFocus onInput={(e) => setTerm(e.target.value)} />
      {results?.length > 0 && filters.length > 0 && <Filters items={filters} onChange={(k) => (k === 'covers' ? setCovers(!covers) : setRecent(!recent))} />}
      {!results && !busy && !error && <p class="muted">Capa, autor e páginas vêm preenchidos. É só tocar no livro.</p>}
      {busy && !results && <Loading />}
      {busy && results && <p class="muted center">Procurando em mais fontes…</p>}
      {error && !busy && <Loading error={error} onRetry={() => search(term)} />}
      {!busy && results?.length === 0 && <Empty title="Nenhum livro encontrado">Tente outro nome ou cadastre só o título.</Empty>}
      {results?.length > 0 && !shown.length && <p class="muted">Nenhum resultado com capa.</p>}
      {shown?.map((b) => <BookRow key={b.external_id || b.id} book={b} onClick={() => pick(b)} />)}
      {(error || results) && <button type="button" class="btn ghost" onClick={() => setManual(true)}>Não achei meu livro</button>}
    </div>
  );
}

function ManualForm({ initial, onPick, onCancel }) {
  const [f, set] = useState({ title: initial, author: '', pages: '' });
  const field = (k) => ({ value: f[k], onInput: (e) => set({ ...f, [k]: e.target.value }), onKeyDown: onEnter(save) });
  function save() {
    const title = f.title.trim();
    const pages = f.pages ? Number(f.pages) : null;
    if (!title) return fail('[data-f=title]', 'Escreva o título do livro.');
    if (pages !== null && !(Number.isInteger(pages) && pages >= 1 && pages <= 20000)) return fail('[data-f=pages]', 'Digite o total de páginas, de 1 a 20000, ou deixe em branco.');
    onPick({ title, author: f.author.trim(), total_pages: pages });
  }
  return (
    <div class="st-stack">
      <Label label="Título"><input maxLength={300} data-f="title" {...field('title')} /></Label>
      <Label label="Autor (opcional)"><input maxLength={200} {...field('author')} /></Label>
      <Label label="Páginas (opcional)"><input type="number" inputMode="numeric" min="1" max="20000" data-f="pages" {...field('pages')} /></Label>
      <button type="button" class="btn" onClick={save}>Adicionar livro</button>
      <button type="button" class="btn ghost" onClick={onCancel}>Voltar para a busca</button>
    </div>
  );
}

/** Contrato: modal de busca de livro. onPick recebe a linha de `books` (já salva). */
export const BookPicker = ({ onPick, onClose }) => (
  <Sheet title="Escolher livro" onClose={onClose}><BookSearch onPick={onPick} /></Sheet>
);
