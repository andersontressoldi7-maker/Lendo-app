import { fail } from '../../ui/validate.js';
import { useEffect, useRef, useState } from 'preact/hooks';
import { go } from '../../lib/router.js';
import { sb, q } from '../../lib/sb.js';
import { forget } from '../feed/data.js';
import { shareCanvas } from '../../lib/share.js';
import { Header, Loading, Empty, Icon, useAsync, run, toast } from '../../ui/index.jsx';
import { day, myBook, changeStatus } from './data.js';
import { Label } from './parts.jsx';
import { loadAssets, drawCard } from './card.js';

const MOODS = ['devorador', 'emocionante', 'plot twist', 'divertido', 'tenso', 'romântico', 'reflexivo', 'me destruiu'];
const MAX_TAGS = 4;

function readingDays(start, end) {
  if (!start || !end || end < start) return null;
  return Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
}

function Editor({ ub }) {
  const { book } = ub;
  const [rating, setRating] = useState(Number(ub.rating) || 0);
  const [tags, setTags] = useState(ub.mood_tags || []);
  const [quote, setQuote] = useState(ub.favorite_quote || '');
  const [start, setStart] = useState(ub.started_at || '');
  const [end, setEnd] = useState(ub.finished_at || day());
  const [assets, setAssets] = useState(null);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const canvas = useRef(null);
  const saved = useRef(ub);
  useEffect(() => { loadAssets(book).then(setAssets); }, [book.id]);
  useEffect(() => {
    if (assets) drawCard(canvas.current, { book, rating, tags, days: readingDays(start, end), quote: quote.trim() }, assets);
  }, [assets, rating, tags, quote, start, end]);

  const toggle = (t) => {
    if (tags.includes(t)) return setTags(tags.filter((x) => x !== t));
    if (tags.length >= MAX_TAGS) return toast(`Escolha até ${MAX_TAGS} tags`);
    setTags([...tags, t]);
  };
  const datesOk = () => !(start && end && end < start) || (fail('[data-f=fim]', 'A data em que terminou não pode ser antes da data em que começou.'), false);
  const finish = async () => {
    await changeStatus('read', saved.current, book, {
      rating: rating || null, mood_tags: tags, favorite_quote: quote.trim() || null,
      started_at: start || null, finished_at: end || day(),
    });
    saved.current = { ...saved.current, status: 'read' }; // não soma as páginas duas vezes
  };
  async function save(then) {
    if (!datesOk()) return;
    setBusy(true);
    await run(async () => { await finish(); await then(); });
    setBusy(false);
  }
  const share = () => save(() => shareCanvas(canvas.current, `lendo-${book.id}.png`));
  const skip = () => save(() => go('/shelf'));
  function post() {
    const text = review.trim();
    if (!text) return fail('[data-f=resenha]', 'Escreva sua resenha, ou toque em "Agora não".');
    const stars = rating ? '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating)) + '\n' : '';
    save(async () => {
      // Com spoiler, só vê quem já chegou à última página.
      const row = await q(sb.from('posts').insert({
        type: 'review', content: stars + text, book_id: book.id, page_number: book.total_pages || null, has_spoiler: spoiler,
      }).select('id').single());
      forget();
      toast('Resenha publicada');
      location.replace('#/post/' + row.id);
    });
  }

  return (
    <div class="page">
      <section class="card fd-form">
        <h2>Você terminou {book.title}!</h2>
        <p class="muted">Conte para os outros leitores o que achou.</p>
        <span class="st-stars">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} class={n <= Math.round(rating) ? 'on' : ''} aria-label={`${n} de 5`} onClick={() => setRating(rating === n ? 0 : n)}>★</button>)}</span>
        <Label label="Sua resenha"><textarea data-f="resenha" rows={5} maxLength={390} value={review} onInput={(e) => setReview(e.target.value)} placeholder="O que você achou do livro?" /></Label>
        <label class="row check"><input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} /><span class="grow">Contém spoiler</span></label>
        <button type="button" class="btn big" disabled={busy} onClick={post}><Icon name="edit" size={20} />Postar resenha</button>
        <button type="button" class="btn ghost" disabled={busy} onClick={skip}>Agora não</button>
      </section>

      <h2>Card de conclusão</h2>
      {!assets && <Loading />}
      <canvas class="st-card" ref={canvas} width="1080" height="1920" role="img" aria-label={`Card de conclusão de ${book.title}`} />
      <div class="wrap">{MOODS.map((t) => <button type="button" key={t} aria-pressed={tags.includes(t)} class={'chip' + (tags.includes(t) ? ' on' : '')} onClick={() => toggle(t)}>{t}</button>)}</div>
      <Label label="Citação favorita"><textarea maxLength={400} value={quote} onInput={(e) => setQuote(e.target.value)} /></Label>
      <div class="row">
        <div class="grow"><Label label="Comecei em"><input type="date" value={start} max={end || day()} onInput={(e) => setStart(e.target.value)} /></Label></div>
        <div class="grow"><Label label="Terminei em"><input type="date" data-f="fim" value={end} max={day()} onInput={(e) => setEnd(e.target.value)} /></Label></div>
      </div>
      <button type="button" class="btn ghost" disabled={busy || !assets} onClick={share}><Icon name="share" size={18} />Compartilhar card</button>
      <button type="button" class="btn ghost" onClick={() => go('/book/' + book.id)}>Ver o livro</button>
    </div>
  );
}

export function Done({ id }) {
  const [data, reload, error] = useAsync(async () => ({ ub: await myBook(id) }), [id]);
  return (
    <>
      <Header title="Leitura concluída" />
      {!data ? <div class="page"><Loading error={error} onRetry={reload} /></div>
        : data.ub ? <Editor ub={data.ub} />
        : <Empty title="Livro fora da estante">Adicione o livro e marque como lido primeiro.</Empty>}
    </>
  );
}
