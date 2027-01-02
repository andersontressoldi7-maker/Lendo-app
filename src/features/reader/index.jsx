// Leitura dentro do app: clássicos em domínio público, guardados no próprio app (funcionam sem internet).
import { useEffect, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { ensureBook } from '../../lib/books.js';
import { relevant } from '../../lib/fuzzy.js';
import { Header, Icon, Progress, Filters, useAsync, run, toast, Tabs } from '../../ui/index.jsx';
import { Works } from '../works/List.jsx';
import { changeStatus, syncPage } from '../shelf/data.js';
import { BOOKS } from './books.js';
import { Scene } from './art.jsx';
import { Reading, ReadingLoading, useResume, clean } from './reading.jsx';
import { sendToKindle } from '../../lib/epub.js';
import './reader.css';

const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const posKey = (id) => 'lendo-ler-' + id;

const Art = ({ b }) => <span class="rd-cover"><Scene id={b.id} /><span><b>{b.title}</b><small>{b.author}</small></span></span>;

const KINDS = ['Tudo', 'Romance', 'Contos e narrativas', 'Poesia', 'Teatro'];

let lastShelf = 'classics';

export function Library() {
  const [shelf, setShelf] = useState(lastShelf);
  const novos = me && shelf === 'new'; // os livros dos autores ficam na internet
  const [kind, setKind] = useState('Tudo');
  const [term, setTerm] = useState('');
  const [mine, setMine] = useState(false);
  const started = (b) => !!load(posKey(b.id), null);
  const any = BOOKS.some(started);
  const found = relevant(term, BOOKS.filter((b) => (kind === 'Tudo' || b.kind === kind) && (!mine || started(b))), (b) => b.title + ' ' + b.author);
  // Sem busca, o que já comecei aparece primeiro; buscando, o mais parecido.
  const list = term.trim() ? found : found.sort((a, b) => started(b) - started(a));
  return (
    <>
      <Header title="Ler no Lendo" />
      {me && <Tabs items={[['classics', 'Clássicos'], ['new', 'Autores novos']]} value={shelf} onChange={(t) => { lastShelf = t; setShelf(t); }} />}
      {novos ? <div class="page"><p class="muted">Livros escritos por leitores do Lendo. Leia de graça e dê sua nota.</p><Works /></div> : <div class="page">
        <p class="muted">{BOOKS.length} clássicos grátis para ler aqui mesmo, inclusive sem internet.</p>
        <input type="search" value={term} onInput={(e) => setTerm(e.target.value)} placeholder="Buscar por título ou autor" aria-label="Buscar livro" />
        <Filters items={[...(any ? [['mine', 'Comecei', mine]] : []), ...KINDS.map((k) => [k, k, k === kind])]} onChange={(k) => (k === 'mine' ? setMine(!mine) : setKind(k))} />
        {!list.length && <p class="muted">Nenhum livro encontrado.</p>}
        {list.map((b) => {
          const pos = load(posKey(b.id), null);
          const pct = pos ? Math.round(((pos.c + 1) * 100) / b.chapters) : 0;
          return (
            <button type="button" key={b.id} class="card rd-item" onClick={() => go('/ler/' + b.id)}>
              <Art b={b} />
              <span class="grow">
                <b>{b.title}</b>
                <span class="muted">{b.author} · cerca de {b.hours} h de leitura</span>
                <span>{b.about}</span>
                {pos && <Progress value={pct} />}
                <span class="context">{pos ? `Continuar do capítulo ${pos.c + 1}` : 'Começar a ler'}</span>
              </span>
            </button>
          );
        })}
        <p class="muted">Textos em domínio público, com a grafia da época.</p>
      </div>}
    </>
  );
}

export function Reader({ id }) {
  const meta = BOOKS.find((b) => b.id === id);
  const [book, reload, error] = useAsync(async () => {
    const r = await fetch(`./livros/${meta.id}.json`);
    if (!r.ok) throw new Error('Não foi possível abrir o livro.');
    return r.json();
  }, [id]);
  const [c, setC] = useState(() => load(posKey(id), { c: 0 }).c);
  const [picked, setPicked] = useState(null);
  const [mine, setMine] = useState(null); // { row, ub }: o livro na minha estante

  // Volta ao ponto em que a pessoa parou e guarda conforme ela rola.
  useResume(posKey(id), c, !!book);

  useEffect(() => {
    if (!me) return;
    q(sb.from('books').select('*').eq('external_id', 'lendo:' + id).maybeSingle()).then(async (row) => {
      const ub = row && await q(sb.from('user_books').select('*').eq('user_id', me.id).eq('book_id', row.id).maybeSingle());
      setMine({ row, ub });
    }).catch(() => {});
  }, [id]);

  if (!book) return <ReadingLoading title={meta?.title || 'Livro'} error={error} onRetry={reload} />;
  const chapter = book.chapters[c] || book.chapters[0];
  const total = book.chapters.length;
  const pageAt = (i) => Math.max(1, Math.round((meta.pages * i) / total));

  const ensureRow = async () => mine?.row || ensureBook({ external_id: 'lendo:' + id, title: meta.title, author: meta.author, total_pages: meta.pages, published_year: book.year });
  const add = () => run(async () => {
    const row = await ensureRow();
    let ub = await q(sb.from('user_books').select('*').eq('user_id', me.id).eq('book_id', row.id).maybeSingle());
    if (ub?.status !== 'reading') await changeStatus('reading', ub, row);
    ub = await q(sb.from('user_books').select('*').eq('user_id', me.id).eq('book_id', row.id).maybeSingle());
    setMine({ row, ub });
    toast('Na sua estante. O app acompanha sua leitura.');
  });
  const next = () => {
    setC(c + 1);
    // Avança a página na estante só em leitura em sequência; pular capítulos não conta.
    const page = pageAt(c + 1);
    if (me && mine?.ub?.status === 'reading' && page - mine.ub.current_page <= 15 && page > mine.ub.current_page) {
      syncPage(mine.row.id, page).then(() => setMine((m) => ({ ...m, ub: { ...m.ub, current_page: page } }))).catch(() => {});
    }
  };
  const favorite = () => run(async () => {
    const row = await ensureRow();
    const text = clean(chapter.paras[picked].replaceAll('_', ''));
    await q(sb.from('quotes').insert({ book_id: row.id, content: text.length > 600 ? text.slice(0, 597) + '...' : text, page: pageAt(c) }));
    setMine((m) => ({ ...m, row }));
    setPicked(null);
    toast('Trecho salvo nas suas citações');
  });

  const open = (i) => { setPicked(null); setC(i); };
  return (
    <Reading book={meta.title} titles={book.chapters.map((ch) => ch.title)} index={book.chapters[c] ? c : 0} paras={chapter.paras}
      onGo={open} onNext={() => { setPicked(null); next(); }} picked={picked} onPick={me ? (i) => setPicked(picked === i ? null : i) : null}
      onKindle={() => run(() => sendToKindle({ title: meta.title, author: meta.author, chapters: book.chapters }))}
      end={<p class="notice">Fim. Parabéns, você terminou o livro!</p>}
      bar={picked !== null && (
        <div class="rd-bar">
          <button type="button" class="btn" onClick={favorite}><Icon name="bookmark" size={18} />Salvar trecho</button>
          <button type="button" class="btn ghost" onClick={() => setPicked(null)}>Cancelar</button>
        </div>
      )}>
      {me && mine && mine.ub?.status !== 'reading' && mine.ub?.status !== 'read' && <button type="button" class="btn ghost" onClick={add}><Icon name="plus" size={18} />Adicionar à minha estante</button>}
      {me && <p class="muted">Toque em um parágrafo para salvar o trecho.</p>}
    </Reading>
  );
}

export const routes = [['/ler', Library], ['/ler/:id', Reader]];
