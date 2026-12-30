// Livro sem capa no banco: procura pelo título e autor nas mesmas fontes da busca e guarda no aparelho.
import { useEffect, useState } from 'preact/hooks';
import { searchBooks } from '../lib/books.js';

const clean = (s) => (s || '').normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
const pending = new Map();
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

function find(book) {
  const k = 'capa:' + clean(book.title) + ':' + clean(book.author);
  const known = read(k);
  if (known) return Promise.resolve(known);
  if (!pending.has(k)) {
    pending.set(k, searchBooks(`${book.title} ${book.author || ''}`).then((list) => {
      const hit = list.find((b) => b.cover_url && clean(b.title).startsWith(clean(book.title)));
      if (hit) save(k, hit.cover_url);
      return hit?.cover_url || null;
    }).catch(() => { pending.delete(k); return null; })); // sem internet: tenta de novo depois
  }
  return pending.get(k);
}

export function useCover(book) {
  const [found, setFound] = useState(null);
  const want = !!book && !book.cover_url && !!book.title;
  useEffect(() => {
    setFound(null);
    if (!want) return;
    let live = true;
    find(book).then((url) => live && setFound(url));
    return () => { live = false; };
  }, [book?.title, book?.author, want]);
  return book?.cover_url || found;
}
