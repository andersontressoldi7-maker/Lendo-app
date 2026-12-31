import { sb, q } from './sb.js';

const fromGoogle = (v) => {
  const i = v.volumeInfo || {};
  return {
    lang: i.language || '',
    external_id: 'gb:' + v.id,
    isbn_13: i.industryIdentifiers?.find((x) => x.type === 'ISBN_13')?.identifier || null,
    title: (i.title || 'Sem título').slice(0, 300),
    author: (i.authors || []).join(', ').slice(0, 200),
    cover_url: i.imageLinks?.thumbnail?.replace('http://', 'https://') || null,
    total_pages: i.pageCount > 0 && i.pageCount <= 20000 ? i.pageCount : null,
    published_year: parseInt(i.publishedDate) || null,
  };
};
const fromOpen = (d) => {
  const pt = d.editions?.docs?.find((e) => e.language?.includes('por'));
  const cover = pt?.cover_i;
  const isbns = [...(pt?.isbn || []), ...(d.isbn || [])].filter((x) => x.length === 13);
  return {
    lang: pt ? 'pt' : '',
    external_id: 'ol:' + d.key,
    isbn_13: isbns.find((x) => x.startsWith('97885') || x.startsWith('97865')) || isbns[0] || null,
    title: (pt?.title || d.title || 'Sem título').slice(0, 300),
    author: (d.author_name || []).join(', ').slice(0, 200),
    cover_url: cover ? `https://covers.openlibrary.org/b/id/${cover}-M.jpg` : null,
    total_pages: d.number_of_pages_median > 0 && d.number_of_pages_median <= 20000 ? d.number_of_pages_median : null,
    published_year: d.first_publish_year || null,
  };
};

const get = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('falhou');
  return r.json();
};
const google = async (s, isbn) =>
  ((await get(`https://www.googleapis.com/books/v1/volumes?maxResults=20&printType=books&langRestrict=pt&q=${encodeURIComponent(isbn ? 'isbn:' + s : s)}`)).items || []).map(fromGoogle);
const openLibrary = async (s, isbn) =>
  (await get(`https://openlibrary.org/search.json?limit=15&lang=pt&fields=key,title,author_name,cover_i,isbn,number_of_pages_median,first_publish_year,editions,editions.title,editions.cover_i,editions.isbn,editions.language&${isbn ? 'isbn' : 'q'}=${encodeURIComponent(s)}`)).docs.map(fromOpen);

const key = (b) => (b.title + '|' + b.author.split(',')[0]).normalize('NFD').replace(/[^a-zA-Z0-9|]/g, '').toLowerCase();

// Só edições em português: o `langRestrict` do Google às vezes deixa passar outros idiomas.
const inPortuguese = (b) => b.lang.startsWith('pt');

/** Junta as duas fontes: o que falta em um resultado (capa, páginas) vem do repetido. */
function merge(lists) {
  const seen = new Map();
  for (const b of lists.flat().filter(inPortuguese)) {
    const old = seen.get(key(b));
    if (!old) seen.set(key(b), { ...b });
    else for (const f of ['cover_url', 'total_pages', 'isbn_13', 'published_year']) old[f] ||= b[f];
  }
  const score = (b) => (b.cover_url ? 2 : 0) + (b.total_pages ? 1 : 0);
  return [...seen.values()].sort((a, b) => score(b) - score(a)).slice(0, 20).map(({ lang, ...b }) => b);
}

/** Consulta o Google Books e a Open Library ao mesmo tempo. Aceita título, autor ou ISBN. */
export async function searchBooks(term) {
  const t = term.trim();
  if (!t) return [];
  const isbn = /^\d{13}$|^\d{9}[\dXx]$/.test(t.replace(/-/g, ''));
  const s = isbn ? t.replace(/-/g, '') : t;
  const results = await Promise.allSettled([google(s, isbn), openLibrary(s, isbn)]);
  const ok = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!ok.length) throw new Error('Não consegui consultar os livros agora. Confira a internet ou cadastre só o título.');
  return merge(ok);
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
