// Descobrir livros: a pessoa diz do que gosta e marca "Quero ler" em um toque.
import { useEffect, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { searchBooks, ensureBook } from '../../lib/books.js';
import { Header, Icon, Loading, Cover, useAsync, run, toast } from '../../ui/index.jsx';
import { saveMyBook } from './data.js';
import { GENRES } from './genres.js';

const clean = (s) => (s || '').normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

const load = async () => {
  const [prefs, mine, follows] = await Promise.all([
    q(sb.from('reading_prefs').select('genres').eq('user_id', me.id).maybeSingle()),
    q(sb.from('user_books').select('status,rating, book:books(title,author)').eq('user_id', me.id).order('updated_at', { ascending: false }).limit(1000)),
    q(sb.from('follows').select('following_id').eq('follower_id', me.id).limit(100)).catch(() => []),
  ]);
  const theirs = follows.length ? await q(sb.from('user_books').select('book:books(*)').in('user_id', follows.map((f) => f.following_id))
    .in('status', ['reading', 'read']).order('updated_at', { ascending: false }).limit(60)).catch(() => []) : [];
  const owned = mine.map((m) => clean(m.book?.title));
  // Autores de quem a pessoa leu ou está lendo, os mais bem avaliados primeiro.
  const authors = [...new Set(mine.filter((m) => m.status === 'read' || m.status === 'reading')
    .sort((a, b) => (b.rating || 0) - (a.rating || 0)).map((m) => m.book?.author?.split(',')[0].trim()).filter(Boolean))].slice(0, 2);
  const circle = [...new Map(theirs.filter((u) => u.book && !owned.includes(clean(u.book.title))).map((u) => [clean(u.book.title), u.book])).values()].slice(0, 6);
  return { genres: (prefs?.genres || []).filter((id) => GENRES.some((g) => g.id === id)), owned, authors, circle };
};

// A ordem muda a cada dia, para as sugestões não serem sempre as mesmas.
const rotate = (list, by = Math.floor(Date.now() / 86400000)) => list.map((_, i) => list[(i + by) % list.length]);

/** Acha a edição nas buscas (capa e páginas); sem resposta, guarda título e autor. */
async function findBook({ title, author }) {
  const known = await q(sb.from('books').select('*').ilike('title', title).limit(5));
  const same = known.find((b) => clean(b.author).includes(clean(author.split(' ').pop())));
  if (same) return same;
  const list = await searchBooks(`${title} ${author}`).catch(() => []);
  const hit = list.find((b) => clean(b.title).startsWith(clean(title)));
  return ensureBook(hit || { title, author });
}

function Picker({ start, onSave }) {
  const [chosen, setChosen] = useState(start);
  const [busy, setBusy] = useState(false);
  const flip = (id) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  async function save() {
    setBusy(true);
    await run(async () => { await q(sb.from('reading_prefs').upsert({ user_id: me.id, genres: chosen }, { onConflict: 'user_id' })); onSave(chosen); });
    setBusy(false);
  }
  return (
    <section class="card st-stack">
      <h2>Do que você gosta de ler?</h2>
      <p class="muted">Escolha quantos quiser. Dá para mudar depois.</p>
      <div class="wrap">{GENRES.map((g) => <button type="button" key={g.id} class={'chip dc-chip' + (chosen.includes(g.id) ? ' on' : '')} aria-pressed={chosen.includes(g.id)} onClick={() => flip(g.id)}>{g.name}</button>)}</div>
      <button type="button" class="btn" disabled={busy || !chosen.length} onClick={save}>Ver sugestões</button>
    </section>
  );
}

function Card({ book, owned, onWant }) {
  const [busy, setBusy] = useState(false);
  async function act(open) {
    setBusy(true);
    await run(async () => {
      const row = book.id || book.external_id ? await ensureBook(book) : await findBook(book);
      if (open) return go('/book/' + row.id);
      const have = await q(sb.from('user_books').select('book_id').eq('user_id', me.id).eq('book_id', row.id).maybeSingle());
      if (!have) await saveMyBook(row.id, { status: 'want_to_read' });
      onWant(book);
      toast(have ? 'Esse já está na sua estante' : 'Adicionado em Quero Ler');
    });
    setBusy(false);
  }
  return (
    <div class="dc-card">
      <button type="button" class="dc-open" disabled={busy} onClick={() => act(true)} aria-label={'Ver ' + book.title}>
        <Cover book={book} width={104} />
        <strong>{book.title}</strong>
        <span class="muted">{book.author}</span>
      </button>
      <button type="button" class={'btn small' + (owned ? ' ghost' : '')} disabled={busy || owned} onClick={() => act(false)}>{owned ? 'Na estante' : busy ? 'Aguarde…' : 'Quero ler'}</button>
    </div>
  );
}

/** Livros vindos das bases públicas: aparecem sozinhos, sem a pessoa pedir. */
function Online({ title, query, author, isOwned, onWant }) {
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    searchBooks(query).then((found) => {
      const by = author && clean(author.split(' ').pop());
      if (live) setList(found.filter((b) => !by || clean(b.author).includes(by)));
    }).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [query]);
  const shown = list?.filter((b) => !isOwned(b)).slice(0, 8);
  if (failed || (list && !shown.length)) return null;
  return (
    <section class="st-stack">
      <h2>{title}</h2>
      {!shown ? <Loading /> : <div class="dc-grid">{shown.map((b) => <Card key={b.external_id} book={b} onWant={onWant} />)}</div>}
    </section>
  );
}

export function Discover() {
  const [data, reload, error] = useAsync(load, []);
  const [picked, setPicked] = useState(null); // gêneros salvos nesta visita
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState('you');
  const [added, setAdded] = useState([]);
  const header = <Header title="Descobrir livros" />;
  if (!data) return <>{header}<div class="page"><Loading error={error} onRetry={reload} /></div></>;
  const mine = picked || data.genres;
  const has = (b) => data.owned.includes(clean(b.title));
  const owned = (b) => has(b) || added.includes(b.title);
  const want = (x) => setAdded((a) => [...a, x.title]);
  const liked = GENRES.filter((g) => mine.includes(g.id));
  // Intercala os gostos, deixando de fora o que já está na estante.
  const taste = liked.length ? rotate(Array.from({ length: 10 }, (_, i) => liked.map((g) => g.books[i])).flat().filter((b) => b && !has(b))).slice(0, 8) : [];
  const genre = GENRES.find((g) => g.id === tab);
  const grid = (books) => <div class="dc-grid">{books.map((b) => <Card key={b.title} book={b} owned={owned(b)} onWant={want} />)}</div>;
  return (
    <>
      {header}
      <div class="page">
        <button type="button" class="btn" onClick={() => go('/ler')}><Icon name="book" size={18} />Ler agora dentro do app</button>
        <button type="button" class="btn ghost" onClick={() => go('/add-book')}><Icon name="search" size={18} />Procurar um livro específico</button>
        <button type="button" class="btn ghost" onClick={() => go('/autores')}><Icon name="edit" size={18} />Conhecer autores novos</button>
        {editing || !mine.length ? <Picker start={mine} onSave={(g) => { setPicked(g); setEditing(false); setTab('you'); }} />
          : <button type="button" class="btn link" onClick={() => setEditing(true)}>Mudar meus gêneros</button>}
        <div class="dc-tabs" role="tablist">
          {[{ id: 'you', name: 'Para você' }, ...GENRES].map((g) => <button type="button" role="tab" aria-selected={tab === g.id} key={g.id} class={'chip dc-chip' + (tab === g.id ? ' on' : '')} onClick={() => setTab(g.id)}>{g.name}</button>)}
        </div>
        {genre ? (
          <>
            {grid(rotate(genre.books))}
            <Online key={genre.id} title={'Mais de ' + genre.name} query={`subject:"${genre.subject}"`} isOwned={has} onWant={want} />
          </>
        ) : (
          <>
            {data.authors.map((a) => <Online key={a} title={'Porque você leu ' + a} query={a} author={a} isOwned={has} onWant={want} />)}
            {data.circle.length > 0 && <section class="st-stack"><h2>Quem você segue está lendo</h2>{grid(data.circle)}</section>}
            {taste.length > 0 && <section class="st-stack"><h2>Do seu gosto</h2>{grid(taste)}</section>}
            {!taste.length && !data.circle.length && !data.authors.length && <p class="muted">Escolha seus gêneros acima para receber sugestões.</p>}
          </>
        )}
      </div>
    </>
  );
}
