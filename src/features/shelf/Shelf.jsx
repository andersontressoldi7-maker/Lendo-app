import { BuddyButton } from './Buddy.jsx';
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
    <button type="button" class="st-book" onClick={() => go('/book/' + ub.book_id)}>
      <Cover book={ub.book} width={92} />
      <strong class="st-title">{ub.book.title}</strong>
      {status === 'reading' ? <><span class="muted">{pct !== null ? `${pct}% lido` : `Pág. ${ub.current_page}`}</span><Progress value={pct} /></>
        : <span class="muted">{status === 'read' && ub.rating ? '★ ' + comma(Number(ub.rating)) : status === 'dnf' && ub.dnf_reason ? ub.dnf_reason : ub.book.author}</span>}
    </button>
  );
};

const EMPTY = {
  reading: ['Comece sua próxima leitura', 'Um livro e uma página já contam.'],
  want_to_read: ['Qual será o próximo?', 'Guarde aqui os livros que quer ler.'],
  read: ['Seu primeiro final vem aí', 'Os livros terminados aparecem aqui.'],
  dnf: ['Nada abandonado', 'Os livros que você largar ficam aqui.'],
};

/** Grade do filtro. `skip` é o livro já mostrado no cartão do topo. */
function Grid({ status, skip, version, children }) {
  const list = usePages((last) => {
    let query = recent(select().eq('status', status)).limit(SIZE);
    if (last) query = query.or(`updated_at.lt."${last.updated_at}",and(updated_at.eq."${last.updated_at}",book_id.lt.${last.book_id})`);
    return q(query);
  }, [status, version]);
  if (!list.items) return <Loading error={list.error} onRetry={list.reload} />;
  const items = list.items.filter((ub) => ub.book_id !== skip);
  if (!items.length) return list.items.length ? null : <div class="st-invite"><Empty title={EMPTY[status][0]}>{EMPTY[status][1]}</Empty>{children}</div>;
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
    <Header title="Minha Estante" noBack right={<>
      <BuddyButton />
      <button type="button" class="icon st-top" onClick={() => go('/discover')} aria-label="Descobrir livros" title="Descobrir livros"><Icon name="search" size={24} /></button>
      <button type="button" class="icon st-top" onClick={() => go('/add-book')} aria-label="Adicionar livro" title="Adicionar livro"><Icon name="plus" size={24} /></button>
    </>} />
  );
  const saved = () => { setVersion((v) => v + 1); reload(); };
  useOnRead(saved);
  if (!data) return <>{header}<div class="page"><Loading error={error} onRetry={reload} /></div></>;
  const { now, counts, shelves } = data;
  return (
    <>
      {header}
      <div class="page st-page">
        <div class="st-tabs" role="tablist">
          {STATUS.map(([k, , label]) => <button type="button" key={k} role="tab" aria-selected={k === filter} class={k === filter ? 'on' : ''} onClick={() => setFilter(k)}><b>{counts[k]}</b><span>{label}</span></button>)}
        </div>

        {filter === 'reading' && now && <ReadingCard ub={now} />}
        <Grid key={filter} status={filter} skip={filter === 'reading' ? now?.book_id : null} version={version}>
          {filter === 'reading' && (counts.want_to_read
            ? <button type="button" class="btn" onClick={() => setFilter('want_to_read')}>Escolher da minha lista</button>
            : <button type="button" class="btn" onClick={() => go('/add-book')}>Adicionar livro</button>)}
          {filter === 'want_to_read' && <button type="button" class="btn" onClick={() => go('/discover')}>Descobrir livros</button>}
        </Grid>
        {filter === 'want_to_read' && counts.want_to_read > 1 && <button type="button" class="btn ghost st-tap" onClick={() => setDrawing(true)}>Sortear meu próximo livro</button>}

        <h2>Minhas estantes</h2>
        <div class="wrap">
          {shelves.map((s) => <button type="button" key={s.id} class="chip" onClick={() => go('/shelves/' + s.id)}>{s.name} ({s.shelf_books?.[0]?.count || 0})</button>)}
          <button type="button" class="chip st-new" onClick={() => setAdding(true)}><Icon name="plus" size={16} />Nova estante</button>
        </div>
        {drawing && <DrawSheet onClose={() => setDrawing(false)} />}
        {adding && <NewShelfSheet onClose={() => setAdding(false)} onCreated={(s) => go('/shelves/' + s.id)} />}
      </div>
    </>
  );
}
