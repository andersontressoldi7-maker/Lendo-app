import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Cover, Loading, Empty, Sheet, Progress, useAsync, run, toast } from '../../ui/index.jsx';
import { BOOKS } from '../reader/books.js';
import { PostList } from '../feed/index.jsx';
import { STATUS, day, myBook, saveMyBook, changeStatus, percent } from './data.js';
import { forecast } from './insights.js';
import { BookQuotes } from './Quotes.jsx';
import { Label, NewShelfSheet, Stars } from './parts.jsx';
import { ReadSheet, useOnRead } from './ReadLog.jsx';

async function load(id) {
  const book = await q(sb.from('books').select('*').eq('id', id).maybeSingle());
  if (!book) return { book: null };
  const since = new Date(); since.setDate(since.getDate() - 90);
  const [ub, ratings, log] = await Promise.all([
    myBook(id),
    q(sb.from('user_books').select('rating').eq('book_id', id).not('rating', 'is', null).order('updated_at', { ascending: false }).limit(1000)),
    // Só para a previsão: se falhar, a página do livro abre sem ela.
    q(sb.from('reading_log').select('day,pages,minutes').eq('user_id', me.id).gte('day', day(since)).order('day').limit(100)).catch(() => []),
  ]);
  const avg = ratings.length ? ratings.reduce((s, r) => s + Number(r.rating), 0) / ratings.length : null;
  return { book, ub, avg, votes: ratings.length, log: new Map(log.map((r) => [r.day, r])) };
}

function ShelvesSheet({ bookId, onClose }) {
  const [data, reload, error] = useAsync(async () => {
    const shelves = await q(sb.from('shelves').select('id, name').eq('user_id', me.id).order('created_at'));
    const inside = shelves.length ? await q(sb.from('shelf_books').select('shelf_id').eq('book_id', bookId).in('shelf_id', shelves.map((s) => s.id))) : [];
    return { shelves, inside: new Set(inside.map((r) => r.shelf_id)) };
  }, [bookId]);
  const [creating, setCreating] = useState(false);
  const add = (shelf_id) => q(sb.from('shelf_books').upsert({ shelf_id, book_id: bookId }, { onConflict: 'shelf_id,book_id', ignoreDuplicates: true }));
  const toggle = (s, on) => run(async () => {
    if (on) await add(s.id);
    else await q(sb.from('shelf_books').delete().eq('shelf_id', s.id).eq('book_id', bookId));
  }).then(reload);
  if (creating) return <NewShelfSheet onClose={() => setCreating(false)} onCreated={(s) => run(() => add(s.id)).then(reload)} />;
  return (
    <Sheet title="Minhas estantes" onClose={onClose}>
      {!data ? <Loading error={error} onRetry={reload} /> : !data.shelves.length ? <Empty title="Sem estantes">Crie a primeira.</Empty>
        : data.shelves.map((s) => <label class="check" key={s.id}><input type="checkbox" checked={data.inside.has(s.id)} onChange={(e) => toggle(s, e.target.checked)} />{s.name}</label>)}
      <button type="button" class="btn ghost" onClick={() => setCreating(true)}>Nova estante</button>
    </Sheet>
  );
}

function DnfSheet({ initial, onClose, onSave }) {
  const [reason, setReason] = useState(initial || '');
  return (
    <Sheet title="Abandonar leitura" onClose={onClose}>
      <form class="st-stack" onSubmit={(e) => { e.preventDefault(); onSave(reason.trim()); }}>
        <Label label="Por quê? (opcional)"><textarea maxLength={200} value={reason} onInput={(e) => setReason(e.target.value)} /></Label>
        <button class="btn">Marcar como abandonado</button>
      </form>
    </Sheet>
  );
}

export function BookPage({ id }) {
  const [data, reload, error] = useAsync(() => load(id), [id]);
  const [sheet, setSheet] = useState(null);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  useOnRead(reload);
  if (!data) return <><Header title="Livro" /><div class="page"><Loading error={error} onRetry={reload} /></div></>;
  const { book, ub, avg, votes, log } = data;
  if (!book) return <><Header title="Livro" /><Empty title="Livro não encontrado" /></>;

  async function setStatus(status, reason) {
    setBusy(true);
    await run(async () => {
      await changeStatus(status, ub, book, { reason });
      setSheet(null);
      if (status === 'read' && ub?.status !== 'read') return go('/done/' + book.id);
      toast('Estante atualizada');
      await reload();
    });
    setBusy(false);
  }
  const rate = (n) => run(async () => {
    await saveMyBook(book.id, { status: ub.status, rating: n || null });
    await reload();
  });
  const pct = ub && percent(ub);

  return (
    <>
      <Header title="Livro" />
      <div class="page">
        <div class="row st-head">
          <Cover book={book} width={104} />
          <div class="grow">
            <h2>{book.title}</h2>
            <p>{book.author}</p>
            <p class="muted">{[book.total_pages && `${book.total_pages} páginas`, book.published_year].filter(Boolean).join(' · ')}</p>
            <p class="context">{avg !== null ? `★ ${avg.toFixed(1).replace('.', ',')} · ${votes} ${votes === 1 ? 'nota' : 'notas'}` : 'Sem notas ainda'}</p>
          </div>
        </div>

        {(() => {
          const free = BOOKS.find((b) => book.external_id === 'lendo:' + b.id || (b.title.toLowerCase() === book.title.toLowerCase() && (book.author || '').toLowerCase().includes(b.author.split(' ').at(-1).toLowerCase())));
          return free && <button type="button" class="btn" onClick={() => go('/ler/' + free.id)}><Icon name="book" size={18} />Ler agora no app</button>;
        })()}

        <div class="st-status">
          {!ub || ub.status === 'want_to_read'
            ? <button type="button" disabled={busy} aria-pressed={!!ub} class={'btn' + (ub ? '' : ' ghost')} onClick={() => !ub && setStatus('want_to_read')}>{ub ? '✓ Quero ler' : 'Quero ler'}</button>
            : <button type="button" class="btn ghost" onClick={() => setMore(!more)}>✓ {STATUS.find(([k]) => k === ub.status)?.[1]}</button>}
          <button type="button" class="btn" onClick={() => go('/compose?book=' + book.id)}>Publicar sobre</button>
        </div>

        {ub?.status === 'reading' && (
          <div class="card st-stack">
            {pct !== null && <Progress value={pct} />}
            <p class="muted">{pct !== null ? `${pct}% • Pág. ${ub.current_page} de ${book.total_pages}` : `Pág. ${ub.current_page}`}</p>
            {pct !== null && <p class="muted">{forecast({ ...ub, book }, log)}</p>}
            <button type="button" class="btn" onClick={() => setSheet('page')}><Icon name="book" size={20} />Registrar leitura</button>
          </div>
        )}

        <button type="button" class="btn ghost small" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Menos opções' : 'Mais opções'}</button>
        {more && <>
          <div class="st-status">
            {STATUS.map(([k, label]) => (
              <button type="button" key={k} disabled={busy} aria-pressed={ub?.status === k} class={'btn' + (ub?.status === k ? '' : ' ghost')}
                onClick={() => (k === 'dnf' ? setSheet('dnf') : ub?.status !== k && setStatus(k))}>{label}</button>
            ))}
          </div>
          {ub?.status === 'dnf' && ub.dnf_reason && <p class="muted">Motivo: {ub.dnf_reason}</p>}
          {ub && (
            <div class="row st-rate">
              <strong>Sua nota</strong>
              <Stars value={ub.rating} onChange={rate} />
            </div>
          )}
          {ub?.status === 'read' && <button type="button" class="btn ghost" onClick={() => go('/done/' + book.id)}>Card de conclusão</button>}
          <button type="button" class="btn ghost" onClick={() => setSheet('shelves')}>Adicionar a uma estante</button>
          <BookQuotes bookId={book.id} />
        </>}
        <h2>Publicações</h2>
      </div>
      <PostList bookId={book.id} />
      {sheet === 'shelves' && <ShelvesSheet bookId={book.id} onClose={() => setSheet(null)} />}
      {sheet === 'dnf' && <DnfSheet initial={ub?.dnf_reason} onClose={() => setSheet(null)} onSave={(r) => setStatus('dnf', r)} />}
      {sheet === 'page' && <ReadSheet bookId={book.id} onClose={() => setSheet(null)} />}
    </>
  );
}
