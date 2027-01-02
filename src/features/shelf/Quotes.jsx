// Citações e anotações: privadas, só o dono vê.
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Loading, Empty, useAsync, run, confirmar, toast } from '../../ui/index.jsx';
import { fail } from '../../ui/validate.js';
import { Label } from './parts.jsx';
import { drawQuote } from './images.js';
import { shareCanvas } from '../../lib/share.js';

/** A mesma citação o dia inteiro, outra amanhã. */
export const quoteOfDay = (list, skip = 0) => list[(Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5) + skip) % list.length];
const share = (x) => run(async () => {
  const canvas = document.createElement('canvas');
  await drawQuote(canvas, x);
  await shareCanvas(canvas, 'lendo-citacao.png');
});

const list = (bookId) => {
  let s = sb.from('quotes').select('id,content,page,book_id,book:books(title,author)').eq('user_id', me.id).order('created_at', { ascending: false }).limit(200);
  if (bookId) s = s.eq('book_id', bookId);
  return q(s);
};
const remove = async (id, reload) => {
  if (!(await confirmar('Apagar esta anotação?', 'Apagar'))) return;
  await run(() => q(sb.from('quotes').delete().eq('id', id)));
  reload();
};
const Item = ({ x, reload, showBook }) => (
  <div class="card st-stack">
    <p class="mt-quote">{x.content}</p>
    {(showBook || x.page) && <span class="muted">{[showBook && x.book?.title, x.page && `pág. ${x.page}`].filter(Boolean).join(' · ')}</span>}
    <div class="wrap">
      <button type="button" class="btn ghost small" onClick={() => share(x)}>Compartilhar</button>
      {showBook && <button type="button" class="btn ghost small" onClick={() => go('/book/' + x.book_id)}>Ver livro</button>}
      <button type="button" class="btn ghost small" onClick={() => remove(x.id, reload)}>Apagar</button>
    </div>
  </div>
);

/** Bloco da página do livro. */
export function BookQuotes({ bookId }) {
  const [data, reload, error] = useAsync(() => list(bookId), [bookId]);
  const [content, setContent] = useState('');
  const [page, setPage] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function save() {
    const text = content.trim(), p = page === '' ? null : Number(page);
    if (!text) return fail('[data-f=citacao]', 'Escreva a citação ou a anotação.');
    if (p !== null && !(Number.isInteger(p) && p >= 1 && p <= 20000)) return fail('[data-f=cit-pag]', 'Digite o número da página ou deixe em branco.');
    setBusy(true);
    const ok = await run(async () => { await q(sb.from('quotes').insert({ book_id: Number(bookId), content: text, page: p })); return true; });
    setBusy(false);
    if (ok) { setContent(''); setPage(''); setOpen(false); toast('Anotação salva'); reload(); }
  }
  return (
    <>
      <h2>Minhas citações e anotações</h2>
      {!data ? <Loading error={error} onRetry={reload} /> : data.map((x) => <Item key={x.id} x={x} reload={reload} />)}
      {!open ? <button type="button" class="btn ghost" onClick={() => setOpen(true)}>Anotar um trecho</button> : (
        <div class="card st-stack">
          <Label label="Trecho ou anotação"><textarea data-f="citacao" maxLength={600} value={content} onInput={(e) => setContent(e.target.value)} /></Label>
          <Label label="Página (opcional)"><input type="number" inputMode="numeric" min="1" data-f="cit-pag" value={page} onInput={(e) => setPage(e.target.value)} /></Label>
          <button type="button" class="btn" disabled={busy} onClick={save}>Salvar anotação</button>
        </div>
      )}
      <p class="muted">Só você vê.</p>
    </>
  );
}

const plain = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function Collection({ data, reload }) {
  const [term, setTerm] = useState('');
  const [skip, setSkip] = useState(0);
  const [bookId, setBookId] = useState('');
  const t = plain(term.trim());
  const books = [...new Map(data.map((x) => [String(x.book_id), x.book?.title || 'Sem título']))].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const book = books.some(([id]) => id === bookId) ? bookId : ''; // apagou a última citação do livro escolhido
  const mine = book ? data.filter((x) => String(x.book_id) === book) : data;
  const found = t ? mine.filter((x) => plain([x.content, x.book?.title, x.book?.author].join(' ')).includes(t)) : mine;
  const today = quoteOfDay(data, skip);
  return (
    <>
      {data.length > 1 && !t && !book && (
        <section class="card st-stack rv-season">
          <span class="context">Para relembrar</span>
          <p class="mt-quote rv-big">“{today.content}”</p>
          <span class="muted">{[today.book?.title, today.page && `pág. ${today.page}`].filter(Boolean).join(' · ')}</span>
          <div class="wrap">
            <button type="button" class="btn small" onClick={() => share(today)}><Icon name="share" size={16} />Compartilhar</button>
            <button type="button" class="btn ghost small" onClick={() => setSkip(skip + 1)}>Ver outra</button>
          </div>
        </section>
      )}
      {data.length > 3 && <input type="search" value={term} placeholder="Buscar no texto, livro ou autor" aria-label="Buscar nas citações" onInput={(e) => setTerm(e.target.value)} />}
      {books.length > 1 && (
        <select class="pick" aria-label="Filtrar por livro" value={book} onChange={(e) => setBookId(e.target.value)}>
          <option value="">Todos os livros</option>{books.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>
      )}
      {!found.length && <p class="muted">Nenhuma citação com esse texto.</p>}
      {found.map((x) => <Item key={x.id} x={x} reload={reload} showBook />)}
    </>
  );
}

export function Quotes() {
  const [data, reload, error] = useAsync(() => list(), []);
  return (
    <>
      <Header title="Minhas citações" />
      <div class="page">
        {!data ? <Loading error={error} onRetry={reload} />
          : !data.length ? <><Empty title="Nenhuma citação ainda">Abra um livro e toque em "Anotar um trecho".</Empty><button type="button" class="btn" onClick={() => go('/shelf')}>Ir para a estante</button></>
          : <Collection data={data} reload={reload} />}
      </div>
    </>
  );
}
