import { fail } from '../../ui/validate.js';
import { useEffect, useRef, useState } from 'preact/hooks';
import { go } from '../../lib/router.js';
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
  async function save(share) {
    if (start && end && end < start) return fail('[data-f=fim]', 'A data em que terminou não pode ser antes da data em que começou.');
    setBusy(true);
    await run(async () => {
      await changeStatus('read', saved.current, book, {
        rating: rating || null, mood_tags: tags, favorite_quote: quote.trim() || null,
        started_at: start || null, finished_at: end || day(),
      });
      saved.current = { ...saved.current, status: 'read' }; // não soma as páginas duas vezes
      if (share) await shareCanvas(canvas.current, `lendo-${book.id}.png`);
      else toast('Salvo');
    });
    setBusy(false);
  }

  return (
    <div class="page">
      {!assets && <Loading />}
      <canvas class="st-card" ref={canvas} width="1080" height="1920" role="img" aria-label={`Card de conclusão de ${book.title}`} />
      <div class="row">
        <strong>Sua nota</strong>
        <span class="st-stars">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} class={n <= Math.round(rating) ? 'on' : ''} aria-label={`${n} de 5`} onClick={() => setRating(rating === n ? 0 : n)}>★</button>)}</span>
      </div>
      <div class="wrap">{MOODS.map((t) => <button type="button" key={t} aria-pressed={tags.includes(t)} class={'chip' + (tags.includes(t) ? ' on' : '')} onClick={() => toggle(t)}>{t}</button>)}</div>
      <Label label="Citação favorita"><textarea maxLength={400} value={quote} onInput={(e) => setQuote(e.target.value)} /></Label>
      <div class="row">
        <div class="grow"><Label label="Comecei em"><input type="date" value={start} max={end || day()} onInput={(e) => setStart(e.target.value)} /></Label></div>
        <div class="grow"><Label label="Terminei em"><input type="date" data-f="fim" value={end} max={day()} onInput={(e) => setEnd(e.target.value)} /></Label></div>
      </div>
      <button type="button" class="btn" disabled={busy || !assets} onClick={() => save(true)}><Icon name="share" size={18} />Compartilhar</button>
      <button type="button" class="btn ghost" disabled={busy} onClick={() => save(false)}>Salvar</button>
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
