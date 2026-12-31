import { useState } from 'preact/hooks';
import { sb, me, q, friendly } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Cover, Progress, Loading, Empty, useAsync } from '../../ui/index.jsx';
import { STATUS, SIZE, percent, usePages } from './data.js';
import { ReadingCard, NewShelfSheet, More } from './parts.jsx';
import { useOnRead } from './ReadLog.jsx';
import { DrawSheet } from './Draw.jsx';
import { comma } from './insights.js';

const select = () => sb.from('user_books').select('*, book:books(*)').eq('user_id', me.id);
const recent = (query) => query.order('updated_at', { ascending: false }).order('book_id', { ascending: false });

// Ícones que só a Estante usa (mesmo traço dos de ui/icons.jsx).
const PATHS = {
  reading: 'M12 6C10 4 6 4 3 5v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1zM12 6v14',
  want_to_read: 'M6 3h12v18l-6-4-6 4z',
  read: 'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5',
  dnf: 'M4 4v16M9 4v16M14 5l6 15',
  barcode: 'M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 8v8M10 8v8M13 8v8M17 8v8',
};
const Glyph = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

async function summary() {
  const count = async (status) => {
    const { count, error } = await sb.from('user_books').select('book_id', { count: 'exact', head: true }).eq('user_id', me.id).eq('status', status);
    if (error) throw new Error(friendly(error.message));
    return count || 0;
  };
  const [counts, now, shelves] = await Promise.all([
    Promise.all(STATUS.map(([k]) => count(k))),
    q(recent(select().eq('status', 'reading')).limit(1)),
    q(sb.from('shelves').select('id, name, shelf_books(count)').eq('user_id', me.id).order('created_at')),
  ]);
  return { shelves, now: now[0], counts: Object.fromEntries(STATUS.map(([k], i) => [k, counts[i]])) };
}

const Tile = ({ ub }) => {
  const pct = percent(ub);
  const { status } = ub;
  return (
    <button type="button" class="card st-tile st-lift" onClick={() => go('/book/' + ub.book_id)}>
      <span class="st-art"><Cover book={ub.book} width={84} /></span>
      <strong class="st-title">{ub.book.title}</strong>
      {status === 'reading' ? <><span class="muted">{pct !== null ? `${pct}% lido` : `Pág. ${ub.current_page}`}</span><Progress value={pct} /></>
        : <span class="muted">{status === 'want_to_read' ? 'Quero Ler' : status === 'read' && ub.rating ? '★ ' + comma(Number(ub.rating)) : status === 'dnf' && ub.dnf_reason ? ub.dnf_reason : ub.book.author}</span>}
    </button>
  );
};

const EMPTY = {
  reading: ['Nenhum livro em andamento', 'Abra um livro de "Quero Ler" e toque em Lendo, ou adicione um novo.'],
  want_to_read: ['Sua lista está vazia', 'Adicione os livros que você quer ler.'],
  read: ['Nenhum livro terminado ainda', 'Quando terminar um, ele aparece aqui.'],
  dnf: ['Nenhum livro abandonado', 'Os livros que você largar aparecem aqui.'],
};

/** Grade do filtro. `skip` é o livro já mostrado no cartão do topo. */
function Grid({ status, skip, version }) {
  const list = usePages((last) => {
    let query = recent(select().eq('status', status)).limit(SIZE);
    if (last) query = query.or(`updated_at.lt."${last.updated_at}",and(updated_at.eq."${last.updated_at}",book_id.lt.${last.book_id})`);
    return q(query);
  }, [status, version]);
  if (!list.items) return <Loading error={list.error} onRetry={list.reload} />;
  const items = list.items.filter((ub) => ub.book_id !== skip);
  if (!items.length) return list.items.length ? null : <Empty title={EMPTY[status][0]}>{EMPTY[status][1]}</Empty>;
  return (
    <>
      <div class="st-grid">{items.map((ub) => <Tile key={ub.book_id} ub={ub} />)}</div>
      <More list={list} />
    </>
  );
}

export function Shelf() {
  const [data, reload, error] = useAsync(summary, []);
  const [filter, setFilter] = useState('reading');
  const [version, setVersion] = useState(0);
  const [adding, setAdding] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const header = (
    <Header title="Minha Estante" noBack right={
      <button class="icon" onClick={() => go('/add-book?scan=1')} aria-label="Adicionar livro por código de barras ou busca"><Glyph name="barcode" size={24} /></button>
    } />
  );
  const saved = () => { setVersion((v) => v + 1); reload(); };
  useOnRead(saved);
  if (!data) return <>{header}<div class="page"><Loading error={error} onRetry={reload} /></div></>;
  const { now, counts, shelves } = data;
  return (
    <>
      {header}
      <div class="page">
        <button type="button" class="btn" onClick={() => go('/ler')}><Icon name="book" size={18} />Ler agora: clássicos grátis</button>
        <button type="button" class="btn ghost" onClick={() => go('/discover')}><Icon name="search" size={18} />Descobrir livros</button>
        <div class="st-filters" role="tablist">
          {STATUS.map(([k, , label]) => <button type="button" key={k} role="tab" aria-selected={k === filter} class={'chip st-chip' + (k === filter ? ' on' : '')} onClick={() => setFilter(k)}><Glyph name={k} />{label} ({counts[k]})</button>)}
        </div>

        {filter === 'reading' && now && <ReadingCard ub={now} />}
        {filter === 'want_to_read' && counts.want_to_read > 1 && <button type="button" class="btn ghost" onClick={() => setDrawing(true)}>Sortear meu próximo livro</button>}
        <Grid key={filter} status={filter} skip={filter === 'reading' ? now?.book_id : null} version={version} />
        <button type="button" class="btn" onClick={() => go('/add-book')}><Icon name="plus" size={18} />Adicionar livro</button>

        <h2>Minhas estantes</h2>
        {!shelves.length && <p class="muted">Crie estantes com o nome que quiser.</p>}
        <div class="wrap">
          {shelves.map((s) => <button type="button" key={s.id} class="chip" onClick={() => go('/shelves/' + s.id)}>{s.name} ({s.shelf_books?.[0]?.count || 0})</button>)}
        </div>
        <button type="button" class="btn ghost" onClick={() => setAdding(true)}>Nova estante</button>
        {drawing && <DrawSheet onClose={() => setDrawing(false)} />}
        {adding && <NewShelfSheet onClose={() => setAdding(false)} onCreated={(s) => go('/shelves/' + s.id)} />}
      </div>
    </>
  );
}
