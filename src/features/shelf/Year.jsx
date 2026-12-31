// Retrospectiva: o que foi lido no ano ou no mês, com imagem para compartilhar.
import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q, friendly } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { shareCanvas } from '../../lib/share.js';
import { Header, Icon, Cover, Loading, Empty, useAsync } from '../../ui/index.jsx';
import { year as thisYear } from './data.js';
import { MONTHS, comma, duration, summarize } from './insights.js';
import { yearAssets, drawYear } from './images.js';

/** Em janeiro, o que interessa é o ano que acabou. */
export const recapYear = () => (new Date().getMonth() === 0 ? thisYear() - 1 : thisYear());

async function load(y) {
  const [books, log, quotes] = await Promise.all([
    q(sb.from('user_books').select('*, book:books(*)').eq('user_id', me.id).eq('status', 'read')
      .gte('finished_at', `${y}-01-01`).lte('finished_at', `${y}-12-31`).order('finished_at', { ascending: false }).limit(1000)),
    q(sb.from('reading_log').select('day,pages,minutes').eq('user_id', me.id).gte('day', `${y}-01-01`).lte('day', `${y}-12-31`).order('day').limit(400)),
    sb.from('quotes').select('created_at').eq('user_id', me.id).gte('created_at', `${y}-01-01`).order('created_at').limit(1000),
  ]);
  if (quotes.error) throw new Error(friendly(quotes.error.message));
  return { books, log, quotes: quotes.data.map((x) => new Date(x.created_at)).filter((d) => d.getFullYear() === y) };
}

const Stat = ({ n, label }) => <div class="rv-stat"><b>{n}</b><span>{label}</span></div>;
const Highlight = ({ title, ub, note }) => (
  <button type="button" class="rv-row" onClick={() => go('/book/' + ub.book_id)}>
    <Cover book={ub.book} width={48} />
    <span class="grow"><small>{title}</small><strong>{ub.book.title}</strong><span class="muted">{note}</span></span>
    <Icon name="back" size={18} />
  </button>
);

function Picture({ title, data }) {
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let over = false;
    setReady(false);
    yearAssets(data.books).then((assets) => { if (!over) { drawYear(canvas.current, { title, data }, assets); setReady(true); } });
    return () => { over = true; };
  }, [title, data.books.map((ub) => ub.book_id).join()]);
  return (
    <>
      <h2>Para compartilhar</h2>
      {!ready && <Loading />}
      <canvas class="st-card" ref={canvas} width="1080" height="1920" role="img" aria-label={`Imagem da retrospectiva de ${title}`} />
      <button type="button" class="btn" disabled={!ready} onClick={() => shareCanvas(canvas.current, 'lendo-retrospectiva.png')}><Icon name="share" size={18} />Compartilhar imagem</button>
    </>
  );
}

/** Um ano. Tem `key` pelo ano: a resposta atrasada de outro ano não aparece aqui. */
function Period({ y, month }) {
  const [loaded, reload, error] = useAsync(() => load(y), [y]);
  if (!loaded) return <Loading error={error} onRetry={reload} />;
  const data = summarize(loaded.books, loaded.log, month);
  const title = month ? `${MONTHS[month - 1]} ${y}` : String(y);
  const quotes = loaded.quotes.filter((d) => !month || d.getMonth() + 1 === month).length;
  return !data.books.length && !data.days ? (
    <>
      <Empty title={`Nada anotado em ${title}`}>Os livros que você marcar como lidos e os dias de leitura aparecem aqui.</Empty>
      <button type="button" class="btn" onClick={() => go('/shelf')}>Ir para a estante</button>
    </>
  ) : (
    <>
      <section class="rv-hero">
        <span class="rv-kicker">{title}</span>
        <div class="rv-total">
          <b>{data.books.length || data.days}</b>
          <strong>{data.books.length > 0 ? (data.books.length === 1 ? 'livro terminado' : 'livros terminados') : (data.days === 1 ? 'dia de leitura' : 'dias de leitura')}</strong>
        </div>
        {data.books.length > 0 && <div class="rv-fan">{data.books.slice(0, 5).map((ub) => <button type="button" key={ub.book_id} onClick={() => go('/book/' + ub.book_id)} aria-label={ub.book.title}><Cover book={ub.book} width={54} /></button>)}</div>}
      </section>
      <div class="rv-grid">
        {data.pages > 0 && <Stat n={data.pages.toLocaleString('pt-BR')} label="páginas" />}
        {data.days > 0 && <Stat n={data.days} label={data.days === 1 ? 'dia de leitura' : 'dias de leitura'} />}
        {data.minutes > 0 && <Stat n={duration(data.minutes)} label="lendo" />}
        {data.streak > 0 && <Stat n={data.streak} label={data.streak === 1 ? 'dia de sequência' : 'dias seguidos'} />}
        {data.average > 0 && <Stat n={comma(data.average)} label="nota média" />}
        {quotes > 0 && <Stat n={quotes} label={quotes === 1 ? 'trecho guardado' : 'trechos guardados'} />}
      </div>
      {!month && data.months.some((m) => m.pages > 0) && (
        <section class="card st-stack">
          <h3 class="rv-kicker">Mês a mês</h3>
          <div class="rv-months">{data.months.map((m) => (
            <div key={m.name} class={data.topMonth?.name === m.name ? 'best' : ''} aria-label={`${m.name}: ${m.pages} páginas`}>
              <span><i style={{ height: (m.pages * 100) / Math.max(...data.months.map((x) => x.pages)) + '%' }} /></span><small>{m.name[0]}</small>
            </div>
          ))}</div>
          {data.topMonth?.pages > 0 && <p class="muted">Melhor mês: <b>{data.topMonth.name}</b>, com {data.topMonth.pages} páginas.</p>}
        </section>
      )}
      {(data.favorite || data.author || data.moods.length > 0) && (
        <section class="card rv-list">
          {data.favorite && <Highlight title="Favorito" ub={data.favorite} note={`Nota ${comma(Number(data.favorite.rating))}`} />}
          {data.longest && <Highlight title="Mais longo" ub={data.longest} note={`${data.longest.book.total_pages} páginas`} />}
          {data.shortest && <Highlight title="Mais curto" ub={data.shortest} note={`${data.shortest.book.total_pages} páginas`} />}
          {data.author && <p><small>Autor mais lido</small><strong>{data.author.name}</strong></p>}
          {data.moods.length > 0 && <p><small>Clima das leituras</small><strong>{data.moods.join(', ')}</strong></p>}
        </section>
      )}
      {data.books.length > 0 && (
        <>
          <h2>Livros terminados</h2>
          <div class="rv-books">{data.books.map((ub) => <button type="button" key={ub.book_id} onClick={() => go('/book/' + ub.book_id)} aria-label={ub.book.title}><Cover book={ub.book} width={72} /></button>)}</div>
        </>
      )}
      <Picture title={title} data={data} />
      <p class="muted">Páginas, tempo e dias contam o que você registrou no Lendo. Livros entram pela data em que você terminou.</p>
    </>
  );
}

export function Year() {
  const [y, setYear] = useState(recapYear);
  const [month, setMonth] = useState(0);
  const now = new Date();
  const lastMonth = y === now.getFullYear() ? now.getMonth() + 1 : 12;
  const years = [thisYear() - 2, thisYear() - 1, thisYear()];
  return (
    <>
      <Header title="Retrospectiva" />
      <div class="page">
        <div class="segment">{years.map((v) => <button type="button" key={v} class={v === y ? 'on' : ''} aria-pressed={v === y} onClick={() => { setYear(v); setMonth(0); }}>{v}</button>)}</div>
        <select aria-label="Período" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
          <option value="0">O ano todo</option>
          {MONTHS.slice(0, lastMonth).map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <Period key={y} y={y} month={month} />
      </div>
    </>
  );
}
