// Leitura dentro do app: clássicos em domínio público, guardados no próprio app (funcionam sem internet).
import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { ensureBook } from '../../lib/books.js';
import { relevant } from '../../lib/fuzzy.js';
import { Header, Icon, Loading, Sheet, Progress, ThemeButton, Filters, useAsync, run, toast } from '../../ui/index.jsx';
import { changeStatus, syncPage } from '../shelf/data.js';
import { BOOKS } from './books.js';
import { Scene } from './art.jsx';
import './reader.css';

const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sem armazenamento */ } };
const posKey = (id) => 'lendo-ler-' + id;

const Art = ({ b }) => <span class="rd-cover"><Scene id={b.id} /><span><b>{b.title}</b><small>{b.author}</small></span></span>;

const KINDS = ['Tudo', 'Romance', 'Contos e narrativas', 'Poesia', 'Teatro'];

export function Library() {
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
      <div class="page">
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
      </div>
    </>
  );
}

// _trecho_ no texto original vira itálico.
const rich = (text) => text.split('_').map((part, i) => (i % 2 ? <i key={i}>{part}</i> : part));

export function Reader({ id }) {
  const meta = BOOKS.find((b) => b.id === id);
  const [book, reload, error] = useAsync(async () => {
    const r = await fetch(`./livros/${meta.id}.json`);
    if (!r.ok) throw new Error('Não foi possível abrir o livro.');
    return r.json();
  }, [id]);
  const [c, setC] = useState(() => load(posKey(id), { c: 0 }).c);
  const [size, setSize] = useState(() => load('lendo-ler-letra', 19));
  const [index, setIndex] = useState(false);
  const [picked, setPicked] = useState(null);
  const [mine, setMine] = useState(null); // { row, ub }: o livro na minha estante
  const restored = useRef(false);

  // Volta ao ponto em que a pessoa parou e guarda conforme ela rola.
  useEffect(() => {
    if (!book) return;
    const pos = load(posKey(id), null);
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      scrollTo(0, !restored.current && pos?.c === c ? (pos.y || 0) * max : 0);
      restored.current = true;
    });
    let timer;
    const keep = () => { clearTimeout(timer); timer = setTimeout(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      save(posKey(id), { c, y: max > 0 ? scrollY / max : 0 });
    }, 250); };
    save(posKey(id), { c, y: pos?.c === c ? pos.y || 0 : 0 });
    addEventListener('scroll', keep, { passive: true });
    return () => { clearTimeout(timer); removeEventListener('scroll', keep); };
  }, [book, c]);

  useEffect(() => {
    if (!me) return;
    q(sb.from('books').select('*').eq('external_id', 'lendo:' + id).maybeSingle()).then(async (row) => {
      const ub = row && await q(sb.from('user_books').select('*').eq('user_id', me.id).eq('book_id', row.id).maybeSingle());
      setMine({ row, ub });
    }).catch(() => {});
  }, [id]);

  if (!book) return <><Header title={meta?.title || 'Livro'} /><div class="page"><Loading error={error} onRetry={reload} /></div></>;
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
  const zoom = (d) => { const v = Math.min(26, Math.max(15, size + d)); setSize(v); save('lendo-ler-letra', v); };
  const favorite = () => run(async () => {
    const row = await ensureRow();
    const text = chapter.paras[picked].replaceAll('_', '');
    await q(sb.from('quotes').insert({ book_id: row.id, content: text.length > 600 ? text.slice(0, 597) + '...' : text, page: pageAt(c) }));
    setMine((m) => ({ ...m, row }));
    setPicked(null);
    toast('Trecho salvo nas suas citações');
  });

  return (
    <>
      <Header title={meta.title} right={<>
        <button type="button" class="icon rd-zoom" onClick={() => zoom(-2)} aria-label="Diminuir letra">A-</button>
        <button type="button" class="icon rd-zoom" onClick={() => zoom(2)} aria-label="Aumentar letra">A+</button>
        <ThemeButton />
      </>} />
      <article class="rd-text" style={{ fontSize: size + 'px' }}>
        <button type="button" class="rd-index" onClick={() => setIndex(true)}>Capítulo {c + 1} de {total} ▾</button>
        <Progress value={Math.round(((c + 1) * 100) / total)} />
        {chapter.title && <h2>{rich(chapter.title)}</h2>}
        {chapter.paras.map((p, i) => <p key={c + '-' + i} class={picked === i ? 'on' : ''} onClick={() => me && setPicked(picked === i ? null : i)}>{rich(p)}</p>)}
        <div class="rd-nav">
          {c > 0 && <button type="button" class="btn ghost" onClick={() => setC(c - 1)}>Anterior</button>}
          {c < total - 1 ? <button type="button" class="btn" onClick={next}>Próximo capítulo</button> : <p class="notice">Fim. Parabéns, você terminou o livro!</p>}
        </div>
        {me && mine && mine.ub?.status !== 'reading' && mine.ub?.status !== 'read' && <button type="button" class="btn ghost" onClick={add}><Icon name="plus" size={18} />Adicionar à minha estante</button>}
        {me && <p class="muted rd-hint">Toque em um parágrafo para salvar o trecho.</p>}
      </article>
      {picked !== null && (
        <div class="rd-bar">
          <button type="button" class="btn" onClick={favorite}><Icon name="bookmark" size={18} />Salvar trecho</button>
          <button type="button" class="btn ghost" onClick={() => setPicked(null)}>Cancelar</button>
        </div>
      )}
      {index && (
        <Sheet title="Capítulos" onClose={() => setIndex(false)}>
          {book.chapters.map((ch, i) => <button type="button" key={i} class={'rd-row' + (i === c ? ' on' : '')} onClick={() => { setC(i); setPicked(null); setIndex(false); }}>{i + 1}. {ch.title.replaceAll('_', '') || 'Capítulo ' + (i + 1)}</button>)}
        </Sheet>
      )}
    </>
  );
}

export const routes = [['/ler', Library], ['/ler/:id', Reader]];
