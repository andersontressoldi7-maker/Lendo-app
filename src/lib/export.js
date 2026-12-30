// "Baixar minha estante": os dados de leitura da pessoa em planilha (CSV), no próprio aparelho.
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { sb, me, q } from './sb.js';

const STATUS = { reading: 'Lendo', want_to_read: 'Quero Ler', read: 'Lido', dnf: 'Abandonado' };
/** Ponto e vírgula e BOM: abre certo no Excel em português. O apóstrofo impede que um texto vire fórmula. */
const cell = (v) => {
  let t = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
export const csv = (rows) => '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';

/** Lê tudo em blocos, por cursor. */
async function all(query, key) {
  const out = [];
  for (let last = null; ;) {
    let page = query().order(key).limit(500);
    if (last !== null) page = page.gt(key, last);
    const rows = await q(page);
    out.push(...rows);
    if (rows.length < 500) return out;
    last = rows[rows.length - 1][key];
  }
}

export async function exportLibrary() {
  const [books, quotes] = await Promise.all([
    all(() => sb.from('user_books').select('*, book:books(*)').eq('user_id', me.id), 'book_id'),
    all(() => sb.from('quotes').select('id,content,page,book:books(title,author)').eq('user_id', me.id), 'id'),
  ]);
  if (!books.length && !quotes.length) return false;
  const files = [['lendo-estante.csv', csv([
    ['Título', 'Autor', 'ISBN', 'Situação', 'Nota', 'Página atual', 'Total de páginas', 'Comecei em', 'Terminei em', 'Motivo do abandono', 'Citação favorita'],
    ...books.map((u) => [u.book.title, u.book.author, u.book.isbn_13, STATUS[u.status], u.rating == null ? '' : String(Number(u.rating)).replace('.', ','),
      u.current_page, u.book.total_pages, u.started_at, u.finished_at, u.dnf_reason, u.favorite_quote]),
  ])]];
  if (quotes.length) files.push(['lendo-citacoes.csv', csv([['Livro', 'Autor', 'Página', 'Trecho'], ...quotes.map((x) => [x.book?.title, x.book?.author, x.page, x.content])])]);

  if (Capacitor.isNativePlatform()) {
    const uris = [];
    for (const [path, data] of files) uris.push((await Filesystem.writeFile({ path, data, directory: Directory.Cache, encoding: Encoding.UTF8 })).uri);
    await Share.share({ files: uris }).catch((e) => { if (!/cancel|abort/i.test(e?.message || '')) throw new Error('Não foi possível compartilhar os arquivos.'); });
  } else {
    for (const [name, data] of files) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }));
      a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  }
  return true;
}
