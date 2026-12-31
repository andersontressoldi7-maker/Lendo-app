import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Sheet, Loading, Progress, Cover, ThemeButton, useAsync, run, toast } from '../../ui/index.jsx';
import { fail } from '../../ui/validate.js';
import { day, year } from './data.js';
import { Hero, WeekTiles, Challenge, QuickLog, Chart, Spines, Badges, Ranking, Titles, Projection } from './Journey.jsx';
import { Starter } from './Starter.jsx';
import { loadGoals, saveGoals, setDay, streaks } from './goals-data.js';
import { Label } from './parts.jsx';
import { ReadSheet, useOnRead } from './ReadLog.jsx';
import { MONTHS, forecast } from './insights.js';
import { quoteOfDay } from './Quotes.jsx';
import { recapYear } from './Year.jsx';

async function load() {
  const y = year();
  const [goals, log, finished, now, quotes, stats] = await Promise.all([
    loadGoals(y),
    q(sb.from('reading_log').select('day,pages,minutes').eq('user_id', me.id).order('day', { ascending: false }).limit(1000)),
    q(sb.from('user_books').select('book_id,finished_at, book:books(title,total_pages)').eq('user_id', me.id).eq('status', 'read').gte('finished_at', `${y}-01-01`).lte('finished_at', `${y}-12-31`).order('finished_at').limit(500)),
    q(sb.from('user_books').select('*, book:books(*)').eq('user_id', me.id).eq('status', 'reading').order('updated_at', { ascending: false }).limit(3)),
    // Lembrança do dia: se falhar, a tela abre sem ela.
    q(sb.from('quotes').select('id,content,page,book:books(title,author)').eq('user_id', me.id).order('created_at', { ascending: false }).limit(200)).catch(() => []),
    q(sb.rpc('reading_stats')),
  ]);
  return { y, goals, log: new Map(log.map((r) => [r.day, r])), read: finished.length, finished, month: finished.filter((u) => u.finished_at.startsWith(day().slice(0, 7))).length, now, quote: quoteOfDay(quotes), stats };
}

const Goal = ({ label, done, target, unit }) => (
  <div class="mt-goal">
    <div class="row"><span class="grow">{label}</span><b class={done >= target ? 'mt-ok' : ''}>{done}/{target} {unit}</b></div>
    <Progress value={Math.min(100, Math.round((done * 100) / target))} />
  </div>
);

function Calendar({ log, goals, onPick }) {
  const [offset, setOffset] = useState(0);
  const base = new Date(); base.setDate(1); base.setHours(12, 0, 0, 0); base.setMonth(base.getMonth() + offset);
  const length = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const today = day();
  const dates = Array.from({ length }, (_, i) => day(new Date(base.getFullYear(), base.getMonth(), i + 1, 12)));
  const inMonth = dates.filter((d) => log.has(d));
  const pages = inMonth.reduce((s, d) => s + log.get(d).pages, 0);
  const full = (r) => (goals.daily_pages && r.pages >= goals.daily_pages) || (goals.daily_minutes && r.minutes >= goals.daily_minutes);
  return (
    <div class="card mt-cal">
      <div class="row">
        <button type="button" class="icon" onClick={() => setOffset(offset - 1)} aria-label="Mês anterior"><Icon name="back" /></button>
        <h2 class="grow center">{MONTHS[base.getMonth()]} {base.getFullYear()}</h2>
        <button type="button" class="icon mt-next" disabled={offset >= 0} onClick={() => setOffset(offset + 1)} aria-label="Próximo mês"><Icon name="back" /></button>
      </div>
      <div class="mt-grid">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((w, i) => <span key={'w' + i} class="mt-week">{w}</span>)}
        {Array.from({ length: base.getDay() }, (_, i) => <span key={'e' + i} />)}
        {dates.map((d, i) => {
          const r = log.get(d);
          return (
            <button type="button" key={d} disabled={d > today} onClick={() => onPick(d)}
              class={'mt-day' + (r ? (full(r) ? ' full' : ' read') : '') + (d === today ? ' today' : '')}
              aria-label={`Dia ${i + 1}: ${r ? 'leu' : 'sem leitura'}`}><span>{i + 1}</span></button>
          );
        })}
      </div>
      <p class="muted center">{inMonth.length} {inMonth.length === 1 ? 'dia' : 'dias'} de leitura · {pages} páginas no mês</p>
      <p class="mt-legend muted"><i class="read" />Leu<i class="full" />Bateu a meta do dia</p>
      <p class="muted mt-hint">Toque em um dia para corrigir o que foi anotado.</p>
    </div>
  );
}

const number = (v) => (v === '' ? 0 : Number(v));

/** Correção de um dia do calendário (registrar leitura nova é no botão flutuante). */
function DaySheet({ date, row, onClose, onSaved }) {
  const [pages, setPages] = useState(row?.pages || '');
  const [minutes, setMinutes] = useState(row?.minutes || '');
  const [busy, setBusy] = useState(false);
  async function save(read) {
    const p = number(pages), m = number(minutes);
    if (read && !(Number.isInteger(p) && p >= 0 && p <= 20000)) return fail('[data-f=dp]', 'Digite as páginas lidas, de 0 a 20000.');
    if (read && !(Number.isInteger(m) && m >= 0 && m <= 1440)) return fail('[data-f=dm]', 'Um dia tem no máximo 1440 minutos.');
    setBusy(true);
    const ok = await run(async () => { await setDay(date, { read, pages: p, minutes: m }); return true; });
    setBusy(false);
    if (ok) { toast(read ? 'Dia salvo' : 'Dia desmarcado'); onClose(); onSaved(); }
  }
  return (
    <Sheet title={'Dia ' + date.split('-').reverse().join('/')} onClose={onClose}>
      <p class="muted">Total do dia. Aqui a página do livro não muda.</p>
      <Label label="Páginas lidas no dia"><input type="number" inputMode="numeric" min="0" data-f="dp" value={pages} onInput={(e) => setPages(e.target.value)} /></Label>
      <Label label="Minutos lendo no dia"><input type="number" inputMode="numeric" min="0" data-f="dm" value={minutes} onInput={(e) => setMinutes(e.target.value)} /></Label>
      <button type="button" class="btn" disabled={busy} onClick={() => save(true)}>{row ? 'Salvar' : 'Marcar que li nesse dia'}</button>
      {row && <button type="button" class="btn ghost" disabled={busy} onClick={() => save(false)}>Não li nesse dia</button>}
    </Sheet>
  );
}

const FIELDS = {
  daily_pages: ['Páginas', 0, 2000],
  daily_minutes: ['Minutos', 0, 1440],
  monthly_books: ['Por mês', 0, 200],
  yearly_books: ['No ano', 1, 2000],
};

function GoalsSheet({ y, goals, onClose, onSaved }) {
  const [f, set] = useState(() => Object.fromEntries(Object.keys(FIELDS).map((k) => [k, String(goals[k])])));
  const [reminder, setReminder] = useState(goals.reminder_hour ?? '');
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    const out = { reminder_hour: reminder === '' ? null : Number(reminder) };
    for (const [k, [label, min, max]] of Object.entries(FIELDS)) {
      const v = number(f[k]);
      if (!Number.isInteger(v) || v < min || v > max) return fail(`[data-f=${k}]`, `${label}: de ${min} a ${max}.`);
      out[k] = v;
    }
    setBusy(true);
    const ok = await run(async () => { await saveGoals(y, out); return true; });
    setBusy(false);
    if (ok) { toast('Metas salvas'); onClose(); onSaved(); }
  }
  const input = (k) => <div class="grow"><Label label={FIELDS[k][0]}><input type="number" inputMode="numeric" min={FIELDS[k][1]} data-f={k} value={f[k]} onInput={(e) => set({ ...f, [k]: e.target.value })} /></Label></div>;
  return (
    <Sheet title="Editar metas" onClose={onClose}>
      <form class="st-stack" onSubmit={save} noValidate>
        <h3>Quanto ler por dia</h3>
        <div class="row mt-pair">{input('daily_pages')}{input('daily_minutes')}</div>
        <h3>Quantos livros terminar</h3>
        <div class="row mt-pair">{input('monthly_books')}{input('yearly_books')}</div>
        <p class="muted">Coloque 0 para não ter meta por dia ou por mês.</p>
        <Label label="Lembrete para ler">
          <select value={reminder} onChange={(e) => setReminder(e.target.value)}>
            <option value="">Desligado</option>
            {[7, 9, 12, 15, 18, 19, 20, 21, 22].map((h) => <option key={h} value={h}>Às {h}h (horário de Brasília)</option>)}
          </select>
        </Label>
        <button class="btn" disabled={busy}>Salvar metas</button>
      </form>
    </Sheet>
  );
}

export function Goals() {
  const [data, reload, error] = useAsync(load, []);
  const [picked, setPicked] = useState(null);
  const [editing, setEditing] = useState(false);
  const [registering, setRegistering] = useState(false);
  useOnRead(reload);
  const header = <Header title="Minha leitura" noBack right={<ThemeButton />} />;
  if (!data) return <>{header}<div class="page"><Loading error={error} onRetry={reload} /></div></>;
  const { y, goals, log, read, finished, month, now, quote, stats } = data;
  // Em dezembro e janeiro a retrospectiva ganha destaque no topo.
  const season = [11, 0].includes(new Date().getMonth());
  const today = log.get(day()) || { pages: 0, minutes: 0 };
  const run_ = streaks([...log.keys()]);
  // Hoje sem registro abre o fluxo normal; dia já anotado (ou passado) abre a correção.
  const pick = (d) => (d === day() && !log.has(d) ? setRegistering(true) : setPicked(d));
  return (
    <>
      {header}
      <div class="page">
        <Hero today={today} goals={goals} streak={run_} stats={stats} log={log} />
        <Projection log={log} read={read} finished={finished} />
        <Starter days={log.size} />
        <QuickLog books={now} />
        <WeekTiles log={log} />
        <button type="button" class="btn ghost" onClick={() => go('/compartilhar')}><Icon name="share" size={18} />Compartilhar minha leitura</button>
        <Challenge year={y} read={read} target={goals.yearly_books} finished={finished} />
        <Titles xp={stats.xp} />
        {season && (
          <section class="card st-stack rv-season">
            <h2>Sua retrospectiva de {recapYear()}</h2>
            <p class="muted">Livros, páginas, favoritos e uma imagem para compartilhar.</p>
            <button type="button" class="btn" onClick={() => go('/retrospectiva')}>Ver retrospectiva</button>
          </section>
        )}
        <Ranking joined={!!goals.in_rank} onChange={reload} />
        <Chart log={log} />

        <section class="card st-stack">
          <h2>Livros</h2>
          {goals.monthly_books > 0 && <Goal label="Neste mês" done={month} target={goals.monthly_books} unit="" />}
          <Spines books={finished} />
          <button type="button" class="btn ghost" onClick={() => setEditing(true)}><Icon name="edit" size={18} />Editar metas</button>
          {!season && <button type="button" class="btn ghost" onClick={() => go('/retrospectiva')}><Icon name="trophy" size={18} />Retrospectiva</button>}
        </section>

        <Calendar log={log} goals={goals} onPick={pick} />

        <Badges stats={stats} best={run_.best} />

        {now.length > 0 && <h2>Quando você termina</h2>}
        {now.map((ub) => (
          <button type="button" key={ub.book_id} class="card row mt-book" onClick={() => go('/book/' + ub.book_id)}>
            <Cover book={ub.book} width={52} />
            <span class="grow"><strong class="st-title">{ub.book.title}</strong><span class="muted st-block">{forecast(ub, log) || `Página ${ub.current_page}`}</span></span>
          </button>
        ))}
        {quote && (
          <button type="button" class="card st-stack rv-remember" onClick={() => go('/quotes')}>
            <span class="context">Para relembrar</span>
            <span class="rv-clip">“{quote.content}”</span>
            <span class="muted">{[quote.book?.title, quote.page && `pág. ${quote.page}`].filter(Boolean).join(' · ')}</span>
          </button>
        )}
        <button type="button" class="btn ghost" onClick={() => go('/quotes')}><Icon name="bookmark" size={18} />Minhas citações</button>
      </div>
      {picked && <DaySheet date={picked} row={log.get(picked)} onClose={() => setPicked(null)} onSaved={reload} />}
      {editing && <GoalsSheet y={y} goals={goals} onClose={() => setEditing(false)} onSaved={reload} />}
      {registering && <ReadSheet onClose={() => setRegistering(false)} />}
    </>
  );
}
