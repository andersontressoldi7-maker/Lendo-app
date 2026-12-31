// Cartões para postar: a semana, o mês ou o ano de leitura, em formato de Stories.
import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { shareCanvas } from '../../lib/share.js';
import { Header, Icon, Loading, useAsync, logo } from '../../ui/index.jsx';
import { day } from './data.js';
import { streaks } from './goals-data.js';
import { MONTHS, duration } from './insights.js';
import { M, font, serif, start, footer, loadFonts, loadCover, loadImage } from './card.js';

const STORE = 'https://play.google.com/store/apps/details?id=br.com.andersontressoldi.lendo';
const PERIODS = [['week', 'Semana'], ['month', 'Mês'], ['year', 'Ano']];
const STYLES = [['forest', 'Verde'], ['cream', 'Claro'], ['night', 'Preto']];

/** Primeiro dia do período. A semana começa na segunda. */
function since(period) {
  const d = new Date(); d.setHours(12, 0, 0, 0);
  if (period === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  else if (period === 'month') d.setDate(1);
  else d.setMonth(0, 1);
  return d;
}

async function load() {
  const year = since('year');
  const week = since('week');
  const from = day(week < year ? week : year); // a semana pode começar no ano anterior
  const [books, log, days] = await Promise.all([
    q(sb.from('user_books').select('finished_at, book:books(*)').eq('user_id', me.id).eq('status', 'read').gte('finished_at', from).order('finished_at', { ascending: false }).limit(1000)),
    q(sb.from('reading_log').select('day,pages,minutes').eq('user_id', me.id).gte('day', from).limit(400)),
    q(sb.from('reading_log').select('day').eq('user_id', me.id).order('day', { ascending: false }).limit(1000)),
  ]);
  const reading = await q(sb.from('user_books').select('book:books(*)').eq('user_id', me.id).eq('status', 'reading').order('updated_at', { ascending: false }).limit(4));
  return { books, log, streak: streaks(days.map((r) => r.day)).current, reading };
}

function facts(data, period) {
  const start = since(period);
  const from = day(start);
  const log = data.log.filter((r) => r.day >= from);
  const books = data.books.filter((u) => u.finished_at >= from);
  const year = String(new Date().getFullYear());
  const title = period === 'week' ? 'Minha semana' : period === 'month' ? 'Meu mês' : 'Meu ano';
  const when = period === 'week' ? `desde ${start.getDate()} de ${MONTHS[start.getMonth()].toLowerCase()}` : period === 'month' ? `${MONTHS[start.getMonth()]} de ${year}` : year;
  return {
    title, when, books, streak: data.streak, year,
    inYear: data.books.filter((u) => u.finished_at.startsWith(year)).length,
    pages: log.reduce((s, r) => s + r.pages, 0),
    minutes: log.reduce((s, r) => s + r.minutes, 0),
    days: log.length,
    shelf: books.length ? books : data.reading,
  };
}

const many = (n, one, more) => (n === 1 ? one : more);

/** Texto que acompanha a imagem (o Stories costuma ignorar; a marca vai também no desenho). */
function caption(f) {
  const parts = [f.pages && `${f.pages} páginas`, f.days && `${f.days} ${many(f.days, 'dia', 'dias')} de leitura`,
    f.inYear && `${f.inYear} ${many(f.inYear, 'livro', 'livros')} em ${f.year}`].filter(Boolean);
  return `${f.title} de leitura 📚 ${parts.join(', ')}.\nFeito no app Lendo, a rede social de quem lê: ${STORE}`;
}

function draw(canvas, f, style, mark, covers) {
  const W = 1080;
  const g = start(canvas, 1920, style);
  const { t, text, kicker } = g;
  kicker(f.when, M, 112, t.accent);
  text(f.title, M, 164, serif(92));
  g.rule(308);

  // O número grande: páginas; sem páginas, os livros do ano.
  const big = f.pages ? [f.pages.toLocaleString('pt-BR'), many(f.pages, 'página lida', 'páginas lidas')] : [String(f.inYear), many(f.inYear, 'livro no ano', 'livros no ano')];
  text(big[0], W / 2, 370, serif(260), t.ink, 'center');
  text(big[1], W / 2, 690, font(46), t.muted, 'center');

  g.figures([
    [f.days, many(f.days, 'dia de leitura', 'dias de leitura')],
    f.minutes ? [duration(f.minutes), 'lendo'] : [f.streak, many(f.streak, 'dia seguido', 'dias seguidos')],
    [f.inYear, `${many(f.inYear, 'livro', 'livros')} em ${f.year}`],
  ], 820);

  const shown = f.shelf.slice(0, 4);
  if (shown.length) {
    kicker(f.books.length ? 'O que terminei' : 'Estou lendo', W / 2, 1090, t.muted, 'center');
    g.row(shown, covers, 1170, shown.length > 2 ? 196 : 270);
  }
  if (f.streak > 1 && f.minutes) text(`${f.streak} dias seguidos lendo`, W / 2, 1650, serif(40), t.accent, 'center');
  footer(g, mark);
}

function Picture({ data }) {
  const [period, setPeriod] = useState('week');
  const [style, setStyle] = useState('forest');
  const [ready, setReady] = useState(false);
  const canvas = useRef(null);
  const f = facts(data, period);
  useEffect(() => {
    let live = true;
    setReady(false);
    (async () => {
      await loadFonts();
      const [mark, ...covers] = await Promise.all([loadImage(logo), ...f.shelf.slice(0, 4).map((u) => loadCover(u.book.cover_url))]);
      if (!live) return;
      draw(canvas.current, f, style, mark, covers);
      setReady(true);
    })();
    return () => { live = false; };
  }, [period, style, data]);
  const empty = !f.pages && !f.days && !f.books.length && !f.inYear;
  return (
    <>
      <div class="segment">{PERIODS.map(([k, label]) => <button type="button" key={k} class={k === period ? 'on' : ''} aria-pressed={k === period} onClick={() => setPeriod(k)}>{label}</button>)}</div>
      {empty && <p class="muted center">Nada anotado neste período ainda. Toque em "Li hoje" na aba Leitura.</p>}
      <canvas class="st-card sc-card" ref={canvas} width="1080" height="1920" role="img" aria-label={`Cartão: ${f.title.toLowerCase()}, ${f.pages} páginas, ${f.books.length} livros terminados`} />
      <div class="jr-modes">{STYLES.map(([k, label]) => <button type="button" key={k} class={'chip' + (k === style ? ' on' : '')} aria-pressed={k === style} onClick={() => setStyle(k)}>{label}</button>)}</div>
      <button type="button" class="btn big" disabled={!ready || empty} onClick={() => shareCanvas(canvas.current, 'lendo-leitura.png', caption(f))}><Icon name="share" size={18} />Compartilhar</button>
    </>
  );
}

export function ShareCards() {
  const [data, reload, error] = useAsync(load, []);
  return (
    <>
      <Header title="Compartilhar leitura" />
      <div class="page">
        {!data ? <Loading error={error} onRetry={reload} /> : <Picture data={data} />}
        <button type="button" class="btn link" onClick={() => go('/retrospectiva')}>Ver a retrospectiva completa</button>
      </div>
    </>
  );
}
