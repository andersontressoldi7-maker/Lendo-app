import { sb, q } from './sb.js';

const fromGoogle = (v) => {
  const i = v.volumeInfo || {};
  return {
    external_id: 'gb:' + v.id,
    isbn_13: i.industryIdentifiers?.find((x) => x.type === 'ISBN_13')?.identifier || null,
    title: (i.title || 'Sem título').slice(0, 300),
    author: (i.authors || []).join(', ').slice(0, 200),
    cover_url: i.imageLinks?.thumbnail?.replace('http://', 'https://') || null,
    total_pages: i.pageCount > 0 ? i.pageCount : null,
    published_year: parseInt(i.publishedDate) || null,
  };
};
const fromOpen = (d) => ({
  external_id: 'ol:' + d.key,
  isbn_13: d.isbn?.find((x) => x.length === 13) || null,
  title: (d.title || 'Sem título').slice(0, 300),
  author: (d.author_name || []).join(', ').slice(0, 200),
  cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
  total_pages: d.number_of_pages_median || null,
  published_year: d.first_publish_year || null,
});

/** Busca no Google Books; se falhar ou vier vazio, tenta a Open Library. Aceita título, autor ou ISBN. */
export async function searchBooks(term) {
  const t = term.trim();
  if (!t) return [];
  const isbn = /^\d{13}$|^\d{9}[\dXx]$/.test(t.replace(/-/g, ''));
  const s = isbn ? t.replace(/-/g, '') : t;
  try {
    const r = await fetch(`https://www.googleapis.com/books/v1/volumes?maxResults=20&q=${encodeURIComponent(isbn ? 'isbn:' + s : s)}`);
    const j = r.ok ? await r.json() : {};
    if (j.items?.length) return j.items.map(fromGoogle);
  } catch { /* tenta a próxima fonte */ }
  const r = await fetch(`https://openlibrary.org/search.json?limit=20&fields=key,title,author_name,cover_i,isbn,number_of_pages_median,first_publish_year&${isbn ? 'isbn' : 'q'}=${encodeURIComponent(s)}`);
  if (!r.ok) throw new Error('Busca de livros indisponível. Cadastre o livro manualmente.');
  return (await r.json()).docs.map(fromOpen);
}

/** Recebe um resultado da busca (ou um livro digitado à mão) e devolve a linha da tabela `books`, criando se preciso. */
export async function ensureBook(book) {
  if (book.id) return book;
  for (const col of ['external_id', 'isbn_13']) {
    if (!book[col]) continue;
    const found = await q(sb.from('books').select('*').eq(col, book[col]).maybeSingle());
    if (found) return found;
  }
  return q(sb.from('books').insert(book).select().single());
}
