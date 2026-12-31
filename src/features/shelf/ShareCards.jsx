// Cartões para postar: a semana, o mês ou o ano de leitura, em formato de Stories.
import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { shareCanvas } from '../../lib/share.js';
import { Header, Icon, Loading, useAsync, logo } from '../../ui/index.jsx';
import { day } from './data.js';
import { streaks } from './goals-data.js';
import { MONTHS, duration } from './insights.js';
import { font, palette, lines, footer, loadFonts, loadCover, loadImage } from './card.js';

const STORE = 'https://play.google.com/store/apps/details?id=br.com.andersontressoldi.lendo';
const PERIODS = [['week', 'Semana'], ['month', 'Mês'], ['year', 'Ano']];
const STYLES = [['forest', 'Verde'], ['cream', 'Claro'], ['terra', 'Terracota']];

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
  const title = period === 'week' ? 'MINHA SEMANA' : period === 'month' ? 'MEU MÊS' : 'MEU ANO';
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
  const what = f.title === 'MINHA SEMANA' ? 'Minha semana' : f.title === 'MEU MÊS' ? 'Meu mês' : 'Meu ano';
  const parts = [f.pages && `${f.pages} páginas`, f.days && `${f.days} ${many(f.days, 'dia', 'dias')} de leitura`,
    f.inYear && `${f.inYear} ${many(f.inYear, 'livro', 'livros')} em ${f.year}`].filter(Boolean);
  return `${what} de leitura 📚 ${parts.join(', ')}.\nFeito no app Lendo, a rede social de quem lê: ${STORE}`;
}

function draw(canvas, f, style, mark, covers) {
  const W = 1080, H = 1920;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const c = palette();
  const look = {
    forest: { bg: c.forest, panel: c.cream, main: c.forest, accent: c.terra },
    cream: { bg: c.cream, panel: c.card, main: c.ink, accent: c.forest },
    terra: { bg: c.terra, panel: c.cream, main: c.forest, accent: c.terra },
  }[style];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const box = (x, y, w, h, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); };
  const write = (text, y, size, color, weight = 700, x = W / 2) => { ctx.font = font(size, weight); ctx.fillStyle = color; ctx.fillText(text, x, y); };
  box(0, 0, W, H, 0, look.bg);
  box(48, 48, W - 96, H - 96, 56, look.panel);

  write(f.title, 130, 76, look.main);
  write(f.when, 226, 40, c.muted, 400);

  // O número grande: páginas; sem páginas, os livros do ano.
  const big = f.pages ? [f.pages.toLocaleString('pt-BR'), many(f.pages, 'página lida', 'páginas lidas')] : [String(f.inYear), many(f.inYear, 'livro no ano', 'livros no ano')];
  write(big[0], 320, 230, look.accent);
  write(big[1], 570, 46, look.main);

  const stats = [
    [String(f.books.length), many(f.books.length, 'livro terminado', 'livros terminados')],
    [String(f.days), many(f.days, 'dia de leitura', 'dias de leitura')],
    [f.minutes ? duration(f.minutes) : String(f.streak), f.minutes ? 'lendo' : many(f.streak, 'dia de sequência', 'dias de sequência')],
    [String(f.inYear), `${many(f.inYear, 'livro', 'livros')} em ${f.year}`],
  ];
  stats.forEach(([n, label], i) => {
    const x = 100 + (i % 2) * 450, y = 690 + Math.floor(i / 2) * 200;
    box(x, y, 430, 180, 32, look.bg === c.cream ? c.cream : c.card);
    write(n, y + 30, 70, c.forest, 700, x + 215);
    write(label, y + 122, 32, c.muted, 400, x + 215);
  });

  const shown = f.shelf.slice(0, 4);
  if (shown.length) {
    write(f.books.length ? 'O que terminei' : 'Estou lendo', 1130, 38, look.main);
    const cw = 200, ch = 300, gap = 28;
    let x = (W - shown.length * (cw + gap) + gap) / 2;
    shown.forEach((u, i) => {
      const img = covers[i];
      if (img) {
        const k = Math.max(cw / img.width, ch / img.height), sw = cw / k, sh = ch / k;
        ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, 1200, cw, ch);
      } else {
        box(x, 1200, cw, ch, 14, c.forest);
        ctx.font = font(28, 700); ctx.fillStyle = c.cream;
        const t = lines(ctx, u.book.title, cw - 28, 6);
        t.forEach((l, n) => ctx.fillText(l, x + cw / 2, 1200 + (ch - t.length * 36) / 2 + n * 36));
      }
      x += cw + gap;
    });
  }
  if (f.streak > 1) write(`🔥 ${f.streak} dias seguidos lendo`, 1560, 44, look.accent);
  write('Feito no app', 1690, 30, c.muted, 400);
  footer(ctx, { ...c, forest: look.main }, mark, 1736);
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
