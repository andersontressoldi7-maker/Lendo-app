// Descobrir livros: a pessoa diz do que gosta e marca "Quero ler" em um toque.
import { useState } from 'preact/hooks';
import { sb, me, q, friendly } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { searchBooks, ensureBook } from '../../lib/books.js';
import { Header, Icon, Loading, Cover, useAsync, run, toast } from '../../ui/index.jsx';
import { saveMyBook } from './data.js';
import { BookRow } from './parts.jsx';
import { GENRES } from './genres.js';

const clean = (s) => (s || '').normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

const load = async () => {
  const [prefs, mine] = await Promise.all([
    q(sb.from('reading_prefs').select('genres').eq('user_id', me.id).maybeSingle()),
    q(sb.from('user_books').select('book:books(title)').eq('user_id', me.id).limit(1000)),
  ]);
  return { genres: (prefs?.genres || []).filter((id) => GENRES.some((g) => g.id === id)), owned: mine.map((m) => clean(m.book?.title)) };
};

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
      const row = await findBook(book);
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

/** Mais livros do gênero direto das bases públicas, só quando a pessoa pede. */
function More({ genre }) {
  const [state, set] = useState({ list: null, busy: false, error: '' });
  async function fetchMore() {
    set({ list: null, busy: true, error: '' });
    try {
      const list = await searchBooks(`subject:"${genre.subject}"`);
      set({ list, busy: false, error: '' });
    } catch (e) { set({ list: null, busy: false, error: friendly(e.message) }); }
  }
  const open = async (b) => { const row = await run(() => ensureBook(b)); if (row) go('/book/' + row.id); };
  if (state.busy) return <Loading />;
  if (!state.list) return <>{state.error && <p class="muted">{state.error}</p>}<button type="button" class="btn ghost" onClick={fetchMore}>Buscar mais de {genre.name}</button></>;
  return (
    <div class="st-stack">
      {!state.list.length && <p class="muted">Não encontrei outros em português agora.</p>}
      {state.list.map((b) => <BookRow key={b.external_id} book={b} onClick={() => open(b)} />)}
    </div>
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
  const owned = (b) => data.owned.includes(clean(b.title)) || added.includes(b.title);
  const liked = GENRES.filter((g) => mine.includes(g.id));
  // "Para você": intercala os gostos, deixando de fora o que já está na estante.
  const forYou = liked.length ? Array.from({ length: 10 }, (_, i) => liked.map((g) => g.books[i])).flat()
    .filter((b) => b && (!data.owned.includes(clean(b.title)))).slice(0, 12) : [];
  const genre = GENRES.find((g) => g.id === tab);
  const books = genre ? genre.books : forYou;
  return (
    <>
      {header}
      <div class="page">
        {editing || !mine.length ? <Picker start={mine} onSave={(g) => { setPicked(g); setEditing(false); setTab('you'); }} />
          : <button type="button" class="btn ghost" onClick={() => setEditing(true)}><Icon name="edit" size={18} />Meus gêneros</button>}
        <div class="dc-tabs" role="tablist">
          {[{ id: 'you', name: 'Para você' }, ...GENRES].map((g) => <button type="button" role="tab" aria-selected={tab === g.id} key={g.id} class={'chip dc-chip' + (tab === g.id ? ' on' : '')} onClick={() => setTab(g.id)}>{g.name}</button>)}
        </div>
        {!books.length && <p class="muted">{liked.length ? 'Você já tem todos os sugeridos. Veja outros gêneros.' : 'Escolha seus gêneros acima para montar o "Para você".'}</p>}
        <div class="dc-grid">{books.map((b) => <Card key={b.title} book={b} owned={owned(b)} onWant={(x) => setAdded((a) => [...a, x.title])} />)}</div>
        {genre && <More key={genre.id} genre={genre} />}
      </div>
    </>
  );
}
