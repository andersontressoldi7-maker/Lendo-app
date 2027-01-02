import { sb, q } from './sb.js';
import { relevant, words } from './fuzzy.js';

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
  const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('falhou');
  return r.json();
};
const googleGet = async (query, restrict = '&langRestrict=pt') =>
  ((await get(`https://www.googleapis.com/books/v1/volumes?maxResults=20&printType=books${restrict}&q=${encodeURIComponent(query)}`)).items || []).map(fromGoogle);
const google = (s, isbn) => googleGet(isbn ? 'isbn:' + s : s);
const openLibrary = async (s, isbn) =>
  (await get(`https://openlibrary.org/search.json?limit=20&lang=pt&fields=key,title,author_name,cover_i,isbn,number_of_pages_median,first_publish_year,editions,editions.title,editions.cover_i,editions.isbn,editions.language&${isbn ? 'isbn' : 'q'}=${encodeURIComponent(s)}`)).docs.map(fromOpen);
// Só para código de barras: a BrasilAPI junta CBL, editoras e outras bases brasileiras.
const brasilApi = async (isbn) => {
  const b = await get('https://brasilapi.com.br/api/isbn/v1/' + isbn);
  return [{
    lang: isbn.startsWith('97885') || isbn.startsWith('97865') || isbn.length === 10 ? 'pt' : '',
    external_id: 'br:' + isbn, isbn_13: isbn.length === 13 ? isbn : null,
    title: (b.title || 'Sem título').slice(0, 300), author: (b.authors || []).join(', ').slice(0, 200),
    cover_url: b.cover_url?.replace('http://', 'https://') || null,
    total_pages: b.page_count > 0 && b.page_count <= 20000 ? b.page_count : null, published_year: b.year || null,
  }];
};
// Livros que alguém já cadastrou no Lendo: chegam antes das bases de fora.
const ours = async (s, isbn) => {
  const word = s.replace(/[,()%*"\\:]/g, ' ').trim();
  if (!word) return [];
  const rows = await q(sb.from('books').select('*').or(isbn ? `isbn_13.eq.${word}` : `title.ilike.%${word}%,author.ilike.%${word}%`).limit(10));
  const found = rows.length || isbn ? rows
    : relevant(s, await q(sb.from('books').select('*').order('id', { ascending: false }).limit(1000)), text).slice(0, 10);
  return found.filter((b) => !/\b(the|of|and)\b/i.test(b.title)).map((b) => ({ ...b, lang: 'pt' }));
};
const text = (b) => b.title + ' ' + b.author;

const key = (b) => (b.title + '|' + b.author.split(',')[0]).normalize('NFD').replace(/[^a-zA-Z0-9|]/g, '').toLowerCase();

// Só edições em português: o `langRestrict` do Google às vezes deixa passar outros idiomas.
const inPortuguese = (b) => b.lang.startsWith('pt');

/** Junta as fontes: o que falta em um resultado (capa, páginas) vem do repetido. O que já está na lista não muda de lugar. */
function merge(seen, list) {
  const score = (b) => (b.cover_url ? 2 : 0) + (b.total_pages ? 1 : 0);
  for (const b of list.filter(inPortuguese).sort((a, b) => score(b) - score(a))) {
    const old = seen.get(key(b));
    if (!old) seen.set(key(b), { ...b });
    else for (const f of ['cover_url', 'total_pages', 'isbn_13', 'published_year']) old[f] ||= b[f];
  }
  return [...seen.values()].map(({ lang, ...b }) => b);
}

/**
 * Consulta várias bases ao mesmo tempo. Aceita título, autor ou ISBN.
 * Com `onPartial` (busca na tela), consulta mais fontes e entrega os resultados conforme chegam.
 */
export async function searchBooks(term, onPartial) {
  const t = term.trim();
  if (!t) return [];
  const isbn = /^\d{13}$|^\d{9}[\dXx]$/.test(t.replace(/-/g, ''));
  const s = isbn ? t.replace(/-/g, '') : t;
  const sources = [google(s, isbn), openLibrary(s, isbn)];
  if (onPartial) {
    sources.unshift(ours(s, isbn));
    if (isbn) sources.push(brasilApi(s));
    else sources.push(googleGet('intitle:' + s), googleGet(s, ''), openLibrary(s + ' language:por'));
  }
  const seen = new Map();
  let list = [], answered = 0;
  // Na busca da tela, o que não parece com o que foi digitado fica de fora e o mais parecido vem primeiro.
  const shown = (all) => (onPartial && !isbn ? relevant(s, all, text) : all);
  const add = (found) => {
    list = shown(merge(seen, found));
    if (list.length) onPartial?.(list.slice(0, 30));
  };
  await Promise.all(sources.map((p, i) => p.then((found) => {
    if (!(onPartial && i === 0)) answered++; // a base do próprio Lendo não conta como "consultou"
    add(found);
  }).catch(() => {})));
  // Nada parecido? Alguma palavra deve estar errada: procura de novo pelo começo das palavras.
  if (onPartial && !isbn && list.length < 3) {
    const typed = words(s).filter((w) => w.length > 2).slice(0, 4);
    const starts = typed.map((w) => (w.length >= 5 ? w.slice(0, 4) + '*' : w)).join(' ');
    const tries = [openLibrary(starts)];
    if (typed.length > 1) typed.forEach((w, i) => tries.push(google(typed.filter((_, j) => j !== i).join(' '))));
    await Promise.all(tries.map((p) => p.then(add).catch(() => {})));
  }
  list = list.slice(0, 30);
  if (!answered && !list.length) throw new Error('Não consegui consultar os livros agora. Confira a internet ou cadastre só o título.');
  return list;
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
