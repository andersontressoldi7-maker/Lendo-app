// Partes visuais de "Minha leitura": resumo do dia, lançamento rápido, gráfico, estante, conquistas e ranking.
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Icon, Cover, Progress, Avatar, useAsync, run } from '../../ui/index.jsx';
import { day, percent } from './data.js';
import { ReadSheet } from './ReadLog.jsx';
import { MONTHS, forecast } from './insights.js';

const PHRASES = [
  'Dez páginas também contam.',
  'Ler um pouco hoje vale mais que prometer muito amanhã.',
  'Seu ritmo é seu. Sem comparação, sem pressa.',
  'Todo livro grande foi lido uma página de cada vez.',
  'Voltar depois de uma pausa também é ler.',
  'Um capítulo pode mudar o seu dia.',
  'Deixe o livro por perto: a vontade vem junto.',
];
export const phraseOfDay = () => PHRASES[Math.floor(Date.now() / 86400000) % PHRASES.length];

const NAMES = ['Explorador de histórias', 'Leitor em movimento', 'Leitor constante', 'Leitor ávido', 'Leitor experiente', 'Devorador de livros', 'Leitor mestre', 'Lenda da estante'];
/** Cada nível pede um pouco mais que o anterior. */
export function level(xp) {
  let n = 1, floor = 0, need = 200;
  while (xp >= floor + need) { floor += need; need += 150; n++; }
  return { n, name: NAMES[Math.min(NAMES.length - 1, Math.floor((n - 1) / 2))], into: xp - floor, need };
}

/** XP em que o nível n começa. */
const floorOf = (n) => (n - 1) * 200 + (150 * (n - 1) * (n - 2)) / 2;

/** Nível, título atual e o caminho até o próximo. */
export function Titles({ xp }) {
  const lv = level(xp);
  const i = NAMES.indexOf(lv.name);
  return (
    <section class="card st-stack jr-title">
      <span class="context">Nível {lv.n}</span>
      <h2>{lv.name}</h2>
      <div class="jr-level"><span>Próximo nível</span><span>{lv.into}/{lv.need}</span></div>
      <Progress value={(lv.into * 100) / lv.need} />
      {i < NAMES.length - 1 && <p class="muted">Faltam {floorOf(i * 2 + 3) - xp} pontos para <b>{NAMES[i + 1]}</b>.</p>}
      <details>
        <summary>Ver todos os títulos</summary>
        <ol class="jr-ladder">{NAMES.map((name, k) => <li key={name} class={k === i ? 'mine' : k < i ? 'done' : ''}>{name}{k === i ? ' · você está aqui' : k < i ? ' ✓' : ''}</li>)}</ol>
      </details>
    </section>
  );
}

/** Quantos livros cabem no ano. Nunca mostra zero: sem ritmo ainda, mostra o que dá para alcançar. */
export function Projection({ log, read, finished }) {
  let pages = 0;
  const d = noon();
  for (let k = 0; k < 30; k++) { pages += log.get(day(d))?.pages || 0; d.setDate(d.getDate() - 1); }
  const perDay = pages / 30;
  const sizes = finished.map((u) => u.book.total_pages).filter(Boolean);
  const size = sizes.length ? sizes.reduce((a, b) => a + b, 0) / sizes.length : 250;
  const year = new Date().getFullYear();
  const left = Math.ceil((new Date(year + 1, 0, 1) - Date.now()) / 864e5);
  // Perto da virada, "até o fim do ano" não diz nada: projeta os próximos 12 meses.
  const short = left < 60;
  const books = (rate) => Math.floor((short ? 0 : read) + (rate * (short ? 365 : left)) / size);
  const n = perDay > 0 ? books(perDay) : 0;
  const when = short ? 'nos próximos 12 meses' : `em ${year}`;
  const count = (v) => (v === 1 ? 'livro' : 'livros');
  const tips = [10, 20, 30].map((rate) => [rate, books(rate)]).filter(([, v]) => v >= 1);
  return (
    <details class="jr-proj-box">
      <summary>{n >= 1 ? `Nesse ritmo: ${n} ${count(n)} ${when}` : 'Quantos livros cabem no seu ano?'}</summary>
      <div class="jr-year">
      {n >= 1 ? (
        <>
          <p>Nesse ritmo de {Math.round(perDay) > 1 ? `${Math.round(perDay)} páginas` : '1 página'} por dia.{books(perDay + 5) > n && ` Com 5 a mais, seriam ${books(perDay + 5)}.`}</p>
          {n < 6 && <div class="jr-year-tips">{tips.filter(([, v]) => v > n).map(([rate, v]) => <div key={rate}><b>{v}</b><span>{count(v)}</span><small>{rate} pág. por dia</small></div>)}</div>}
        </>
      ) : (
        <>
          <p>Escolha um ritmo. Poucas páginas por dia já somam muito:</p>
          <div class="jr-year-tips">{tips.map(([rate, v]) => <div key={rate}><b>{v}</b><span>{count(v)}</span><small>{rate} pág. por dia</small></div>)}</div>
          <p>Anote o que ler hoje e a sua projeção aparece aqui.</p>
        </>
      )}
      </div>
    </details>
  );
}

const noon = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
/** Os 7 dias desta semana (de segunda a domingo), deslocados `back` semanas. */
function weekDays(back = 0) {
  const start = noon(); start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - back * 7);
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return day(d); });
}

export function Hero({ today, goals, streak, log, onEdit }) {
  const done = Math.min(1, Math.max(goals.daily_pages ? today.pages / goals.daily_pages : 0, goals.daily_minutes ? today.minutes / goals.daily_minutes : 0));
  const R = 52, C = 2 * Math.PI * R;
  const now = day();
  return (
    <section class="jr-hero">
      <div class="jr-top">
        <div class="jr-ring" role="img" aria-label={`Meta de hoje: ${Math.round(done * 100)}%`}>
          <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r={R} /><circle class="on" cx="60" cy="60" r={R} stroke-dasharray={C} stroke-dashoffset={C * (1 - done)} /></svg>
          <div><b>{today.pages}</b><span>{goals.daily_pages ? `de ${goals.daily_pages} pág.` : 'pág. hoje'}</span>{goals.daily_minutes > 0 && <span>{today.minutes}/{goals.daily_minutes} min</span>}</div>
        </div>
        <div class="jr-streak">
          <b>{streak.current ? '🔥' : '🌱'} {streak.current}</b>
          <span>{streak.current === 1 ? 'dia de sequência' : 'dias de sequência'}</span>
          <small>Recorde: {streak.best}</small>
          <button type="button" class="jr-edit" onClick={onEdit}><Icon name="edit" size={16} />Editar metas</button>
        </div>
      </div>
      <div class="jr-week">
        {weekDays().map((d, i) => (
          <span key={d} class={(log.has(d) ? 'read' : '') + (d === now ? ' today' : '')} aria-label={`${d}: ${log.has(d) ? 'leu' : 'sem leitura'}`}>
            <small>{'STQQSSD'[i]}</small><i>{log.has(d) ? '✓' : ''}</i>
          </span>
        ))}
      </div>
      <p class="jr-phrase">{done >= 1 ? 'Meta de hoje batida! 🎉' : phraseOfDay()}</p>
    </section>
  );
}

/** Páginas e minutos da semana, comparados com a anterior. */
export function WeekTiles({ log }) {
  const sum = (back, field) => weekDays(back).reduce((s, d) => s + (log.get(d)?.[field] || 0), 0);
  const pages = sum(0, 'pages');
  // Compara com os mesmos dias da semana passada, não com a semana inteira.
  const before = weekDays(1).slice(0, weekDays().indexOf(day()) + 1).reduce((s, d) => s + (log.get(d)?.pages || 0), 0);
  const change = before ? Math.round(((pages - before) * 100) / before) : null;
  return (
    <div class="jr-tiles">
      <div><b>{pages}</b><span>páginas na semana</span>{change !== null && <small class={change >= 0 ? 'up' : ''}>{change >= 0 ? '▲' : '▼'} {Math.abs(change)}%</small>}</div>
      <div><b>{sum(0, 'minutes')}</b><span>minutos lendo</span></div>
    </div>
  );
}

/** Livros do ano: quanto falta, o mês, a projeção e a estante dos terminados. */
export function Challenge({ year, read, target, finished, month, monthTarget, log }) {
  const elapsed = (Date.now() - new Date(year, 0, 1)) / (new Date(year + 1, 0, 1) - new Date(year, 0, 1));
  const diff = read - Math.floor(target * Math.min(1, elapsed));
  const pace = read >= target ? 'Desafio concluído! 🎉' : diff > 0 ? `${diff} à frente do ritmo` : diff < 0 ? `${-diff} atrás do ritmo` : 'No ritmo';
  return (
    <section class="card st-stack jr-challenge">
      <span class="context">Desafio {year}</span>
      {target > 0 && (
        <>
          <div class="jr-count"><b>{read}</b><span>de {target} {target === 1 ? 'livro' : 'livros'}</span></div>
          <Progress value={Math.min(100, (read * 100) / target)} />
          <p class="muted">{pace}{monthTarget > 0 && ` · neste mês ${month}/${monthTarget}`}</p>
        </>
      )}
      <Spines books={finished} />
      <Projection log={log} read={read} finished={finished} />
    </section>
  );
}

export function QuickLog({ books, log }) {
  const [open, setOpen] = useState(null);
  return (
    <section class="st-stack">
      <h2>Lendo agora</h2>
      {!books.length && <button type="button" class="btn" onClick={() => go('/add-book')}><Icon name="plus" size={18} />Escolher um livro</button>}
      {!books.length && <button type="button" class="btn ghost" onClick={() => go('/discover')}>Descobrir livros por gênero</button>}
      {books.map((ub) => (
        <div key={ub.book_id} class="card jr-now">
          <button type="button" class="jr-book" onClick={() => go('/book/' + ub.book_id)}>
            <Cover book={ub.book} width={44} />
            <span class="grow">
              <strong class="st-title">{ub.book.title}</strong>
              <span class="muted st-block">{ub.book.total_pages ? `Pág. ${ub.current_page} de ${ub.book.total_pages}` : `Página ${ub.current_page}`}</span>
              {ub.book.total_pages > 0 && <Progress value={percent(ub)} />}
            </span>
          </button>
          <button type="button" class="btn" onClick={() => setOpen(ub.book_id)}>Li hoje</button>
        </div>
      ))}
      {books.some((ub) => forecast(ub, log)) && (
        <details class="jr-forecast">
          <summary>Quando você termina</summary>
          {books.map((ub) => forecast(ub, log) && <p key={ub.book_id} class="muted"><b>{ub.book.title}:</b> {forecast(ub, log)}</p>)}
        </details>
      )}
      {open && <ReadSheet bookId={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

export function Chart({ log }) {
  const [mode, setMode] = useState('days');
  const pages = (date) => log.get(day(date))?.pages || 0;
  const bars = [];
  if (mode === 'days') {
    for (let i = 6; i >= 0; i--) { const d = noon(); d.setDate(d.getDate() - i); bars.push({ label: 'DSTQQSS'[d.getDay()], value: pages(d), name: day(d) }); }
  } else if (mode === 'weeks') {
    for (let w = 7; w >= 0; w--) {
      const start = noon(); start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - w * 7);
      let sum = 0;
      for (let i = 0; i < 7; i++) { const d = new Date(start); d.setDate(d.getDate() + i); sum += pages(d); }
      bars.push({ label: `${start.getDate()}/${start.getMonth() + 1}`, value: sum, name: 'semana' + w });
    }
  } else {
    const y = new Date().getFullYear();
    MONTHS.forEach((name, i) => {
      const prefix = `${y}-${String(i + 1).padStart(2, '0')}`;
      let sum = 0;
      for (const [date, r] of log) if (date.startsWith(prefix)) sum += r.pages;
      bars.push({ label: name[0], value: sum, name });
    });
  }
  const max = Math.max(1, ...bars.map((b) => b.value));
  const total = bars.reduce((s, b) => s + b.value, 0);
  return (
    <section class="card st-stack">
      <div class="row"><h2 class="grow">Páginas lidas</h2><b>{total}</b></div>
      <div class="jr-modes">{[['days', '7 dias'], ['weeks', '8 semanas'], ['months', 'No ano']].map(([k, label]) => <button type="button" key={k} class={'chip' + (mode === k ? ' on' : '')} aria-pressed={mode === k} onClick={() => setMode(k)}>{label}</button>)}</div>
      <div class="jr-chart">
        {bars.map((b) => (
          <div key={b.name} class="jr-col" aria-label={`${b.name}: ${b.value} páginas`}>
            <span class="jr-val">{b.value || ''}</span>
            <span class="jr-track"><i style={{ height: (b.value * 100) / max + '%' }} /></span>
            <span class="muted">{b.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

const SPINES = ['#2F5D50', '#8A3B2E', '#4A3F73', '#23456B', '#8A5A22', '#3F7355'];
/** Os livros terminados no ano, como lombadas numa prateleira. */
export function Spines({ books }) {
  if (!books.length) return <p class="muted">Os livros que você terminar vão enchendo esta prateleira.</p>;
  return (
    <div class="jr-shelf">
      {books.map((ub, i) => (
        <button type="button" key={ub.book_id} onClick={() => go('/book/' + ub.book_id)} aria-label={ub.book.title}
          style={{ background: SPINES[ub.book_id % SPINES.length], height: 110 + ((ub.book.total_pages || 200) % 40) + 'px' }}>
          <span>{ub.book.title}</span>
        </button>
      ))}
    </div>
  );
}

export function Badges({ stats, best }) {
  const list = [
    ['👣', 'Primeiro passo', 'Anote um dia de leitura', best, 1],
    ['🔥', 'Semana firme', '7 dias de sequência', best, 7],
    ['🏆', 'Mês de ouro', '30 dias de sequência', best, 30],
    ['📕', 'Primeiro livro', 'Termine um livro', stats.books, 1],
    ['📚', 'Pilha alta', 'Termine 5 livros', stats.books, 5],
    ['🏛️', 'Biblioteca viva', 'Termine 12 livros', stats.books, 12],
    ['📄', 'Cem páginas', 'Leia 100 páginas', stats.pages, 100],
    ['🚀', 'Mil páginas', 'Leia 1.000 páginas', stats.pages, 1000],
    ['⏳', 'Dez horas', 'Cronometre 10 horas', stats.minutes, 600],
  ];
  return (
    <section class="card st-stack">
      <div class="row"><h2 class="grow">Conquistas</h2><b>{list.filter((b) => b[3] >= b[4]).length}/{list.length}</b></div>
      <div class="jr-badges">
        {list.map(([emoji, name, how, have, need]) => (
          <div key={name} class={'jr-badge' + (have >= need ? ' won' : '')}>
            <span class="jr-emoji">{emoji}</span>
            <b>{name}</b>
            <span class="muted">{have >= need ? 'Conquistado' : how}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Ranking({ joined, onChange }) {
  const [rows, reload, error] = useAsync(() => (joined ? q(sb.rpc('reading_rank')) : Promise.resolve([])), [joined]);
  const [busy, setBusy] = useState(false);
  async function join(on) {
    setBusy(true);
    await run(async () => { await q(sb.from('reading_prefs').upsert({ user_id: me.id, in_rank: on }, { onConflict: 'user_id' })); onChange(); });
    setBusy(false);
  }
  if (!joined) return (
    <section class="card st-stack">
      <h2>Ranking da semana</h2>
      <p class="muted">Dispute pontos de leitura com quem você segue. Quem também participar vê seu nome e seus pontos da semana, nunca os seus livros.</p>
      <button type="button" class="btn" disabled={busy} onClick={() => join(true)}>Entrar no ranking</button>
    </section>
  );
  return (
    <section class="card st-stack">
      <h2>Ranking da semana</h2>
      {!rows && <p class="muted">{error || 'Carregando…'}</p>}
      {error && <button type="button" class="btn small ghost" onClick={reload}>Tentar de novo</button>}
      {rows?.map((r, i) => (
        <button type="button" key={r.user_id} class={'jr-rank' + (r.user_id === me.id ? ' mine' : '')} onClick={() => go('/user/' + r.user_id)}>
          <b>{['🥇', '🥈', '🥉'][i] || i + 1}</b>
          <Avatar user={r} size={34} />
          <span class="grow">{r.user_id === me.id ? 'Você' : r.display_name}</span>
          <span class="muted">{r.xp} pts</span>
        </button>
      ))}
      {rows?.length === 1 && <p class="muted">Siga leitores que participam para ter companhia no ranking.</p>}
      <p class="muted">Recomeça toda segunda. Valem os dias lidos, páginas, minutos e livros terminados.</p>
      <button type="button" class="btn link" disabled={busy} onClick={() => join(false)}>Sair do ranking</button>
    </section>
  );
}
