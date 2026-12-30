import { useEffect, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Sheet, Loading, Progress, Cover, ThemeButton, useAsync, run, toast } from '../../ui/index.jsx';
import { fail } from '../../ui/validate.js';
import { day, year, readInYear } from './data.js';
import { loadGoals, saveGoals, setDay, addMinutes, streaks } from './goals-data.js';
import { Label, PageSheet } from './parts.jsx';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const TIMER = 'lendo-timer';
const started = () => { try { return Number(localStorage.getItem(TIMER)) || 0; } catch { return 0; } };
const remember = (v) => { try { v ? localStorage.setItem(TIMER, String(v)) : localStorage.removeItem(TIMER); } catch { /* sem armazenamento */ } };

async function load() {
  const y = year();
  const [goals, log, read, month, now] = await Promise.all([
    loadGoals(y),
    q(sb.from('reading_log').select('day,pages,minutes').eq('user_id', me.id).order('day', { ascending: false }).limit(1000)),
    readInYear(y),
    q(sb.from('user_books').select('book_id').eq('user_id', me.id).eq('status', 'read').gte('finished_at', day().slice(0, 8) + '01').lte('finished_at', day())),
    q(sb.from('user_books').select('*, book:books(*)').eq('user_id', me.id).eq('status', 'reading').order('updated_at', { ascending: false }).limit(3)),
  ]);
  return { y, goals, log: new Map(log.map((r) => [r.day, r])), read, month: month.length, now };
}

/** "Termina em N dias", pela média de páginas dos últimos 14 dias. */
function forecast(ub, log) {
  const total = ub.book.total_pages;
  if (!total) return null;
  let sum = 0;
  const d = new Date(); d.setHours(12, 0, 0, 0);
  for (let i = 0; i < 14; i++) { sum += log.get(day(d))?.pages || 0; d.setDate(d.getDate() - 1); }
  const left = total - ub.current_page;
  if (left <= 0) return 'Falta só marcar como lido.';
  if (!sum) return `Faltam ${left} páginas.`;
  const days = Math.ceil(left / (sum / 14));
  return `Faltam ${left} páginas. No seu ritmo, termina em ${days} ${days === 1 ? 'dia' : 'dias'}.`;
}

const Goal = ({ label, done, target, unit }) => (
  <div class="mt-goal">
    <div class="row"><span class="grow">{label}</span><b class={done >= target ? 'mt-ok' : ''}>{done}/{target} {unit}</b></div>
    <Progress value={Math.min(100, Math.round((done * 100) / target))} />
  </div>
);

function Timer({ onSaved }) {
  const [start, setStart] = useState(started);
  const [, tick] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!start) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [start]);
  const secs = start ? Math.max(0, Math.floor((Date.now() - start) / 1000)) : 0;
  const clock = [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60].map((v) => String(v).padStart(2, '0')).join(':');
  const begin = () => { const t = Date.now(); remember(t); setStart(t); };
  async function stop() {
    const minutes = Math.min(600, Math.round(secs / 60));
    setBusy(true);
    const ok = await run(async () => { if (minutes) await addMinutes(minutes); return true; });
    setBusy(false);
    if (!ok) return;
    remember(0); setStart(0);
    toast(minutes ? `${minutes} min de leitura registrados` : 'Menos de um minuto: nada foi registrado');
    onSaved();
  }
  return (
    <div class="card row mt-timer">
      <span class="grow"><span class="muted">{start ? 'Lendo agora' : 'Cronômetro de leitura'}</span><b class="mt-clock">{clock}</b></span>
      <button type="button" class={'btn' + (start ? ' danger' : '')} disabled={busy} onClick={start ? stop : begin}>{start ? 'Parar' : 'Começar a ler'}</button>
    </div>
  );
}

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
              aria-label={`Dia ${i + 1}: ${r ? 'leu' : 'sem leitura'}`}>{i + 1}</button>
          );
        })}
      </div>
      <p class="muted center">{inMonth.length} {inMonth.length === 1 ? 'dia' : 'dias'} de leitura · {pages} páginas no mês</p>
      <p class="mt-legend muted"><i class="read" />Leu<i class="full" />Bateu a meta do dia</p>
    </div>
  );
}

const number = (v) => (v === '' ? 0 : Number(v));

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
    if (ok) { onClose(); onSaved(); }
  }
  return (
    <Sheet title={date.split('-').reverse().join('/')} onClose={onClose}>
      <Label label="Páginas lidas (opcional)"><input type="number" inputMode="numeric" min="0" data-f="dp" value={pages} onInput={(e) => setPages(e.target.value)} /></Label>
      <Label label="Minutos lendo (opcional)"><input type="number" inputMode="numeric" min="0" data-f="dm" value={minutes} onInput={(e) => setMinutes(e.target.value)} /></Label>
      <button type="button" class="btn" disabled={busy} onClick={() => save(true)}>Li nesse dia</button>
      {row && <button type="button" class="btn ghost" disabled={busy} onClick={() => save(false)}>Não li nesse dia</button>}
    </Sheet>
  );
}

const FIELDS = [
  ['daily_pages', 'Páginas por dia', 0, 2000],
  ['daily_minutes', 'Minutos por dia', 0, 1440],
  ['monthly_books', 'Livros por mês', 0, 200],
  ['yearly_books', 'Livros no ano', 1, 2000],
];

function GoalsSheet({ y, goals, onClose, onSaved }) {
  const [f, set] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, String(goals[k])])));
  const [busy, setBusy] = useState(false);
  async function save() {
    const out = {};
    for (const [k, label, min, max] of FIELDS) {
      const v = number(f[k]);
      if (!Number.isInteger(v) || v < min || v > max) return fail(`[data-f=${k}]`, `${label}: digite um número de ${min} a ${max}.`);
      out[k] = v;
    }
    setBusy(true);
    const ok = await run(async () => { await saveGoals(y, out); return true; });
    setBusy(false);
    if (ok) { toast('Metas salvas'); onClose(); onSaved(); }
  }
  return (
    <Sheet title="Minhas metas" onClose={onClose}>
      {FIELDS.map(([k, label, min]) => <Label key={k} label={label}><input type="number" inputMode="numeric" min={min} data-f={k} value={f[k]} onInput={(e) => set({ ...f, [k]: e.target.value })} /></Label>)}
      <p class="muted">Use 0 para desligar uma meta diária ou mensal.</p>
      <button type="button" class="btn" disabled={busy} onClick={save}>Salvar metas</button>
    </Sheet>
  );
}

export function Goals() {
  const [data, reload, error] = useAsync(load, []);
  const [picked, setPicked] = useState(null);
  const [editing, setEditing] = useState(false);
  const [updating, setUpdating] = useState(null);
  const header = <Header title="Metas" noBack right={<ThemeButton />} />;
  if (!data) return <>{header}<div class="page"><Loading error={error} onRetry={reload} /></div></>;
  const { y, goals, log, read, month, now } = data;
  const today = log.get(day()) || { pages: 0, minutes: 0 };
  const { current, best } = streaks([...log.keys()]);
  return (
    <>
      {header}
      <div class="page">
        <div class="mt-stats">
          <div class="card"><b>{current}</b><span>{current === 1 ? 'dia seguido' : 'dias seguidos'}</span></div>
          <div class="card"><b>{best}</b><span>recorde</span></div>
          <div class="card"><b>{read}</b><span>{read === 1 ? 'livro no ano' : 'livros no ano'}</span></div>
        </div>

        <div class="card st-stack">
          <div class="row"><h2 class="grow">Minhas metas</h2><button type="button" class="btn ghost small" onClick={() => setEditing(true)}>Editar</button></div>
          {goals.daily_pages > 0 && <Goal label="Hoje, em páginas" done={today.pages} target={goals.daily_pages} unit="pág." />}
          {goals.daily_minutes > 0 && <Goal label="Hoje, em tempo" done={today.minutes} target={goals.daily_minutes} unit="min" />}
          {goals.monthly_books > 0 && <Goal label="Livros neste mês" done={month} target={goals.monthly_books} unit="" />}
          <Goal label={`Livros em ${y}`} done={read} target={goals.yearly_books} unit="" />
          <button type="button" class="btn" onClick={() => setPicked(day())}>{log.has(day()) ? 'Editar leitura de hoje' : 'Marcar que li hoje'}</button>
        </div>

        <Timer onSaved={reload} />
        <Calendar log={log} goals={goals} onPick={setPicked} />

        {now.length > 0 && <h2>Meus livros em andamento</h2>}
        {now.map((ub) => (
          <div key={ub.book_id} class="card row mt-book">
            <button type="button" class="st-hit" onClick={() => go('/book/' + ub.book_id)} aria-label={ub.book.title}><Cover book={ub.book} width={52} /></button>
            <span class="grow"><strong class="st-title">{ub.book.title}</strong><span class="muted st-block">{forecast(ub, log) || `Página ${ub.current_page}`}</span></span>
            <button type="button" class="btn ghost small" onClick={() => setUpdating(ub)}>Página</button>
          </div>
        ))}
        <button type="button" class="btn ghost" onClick={() => go('/quotes')}><Icon name="bookmark" size={18} />Minhas citações</button>
      </div>
      {picked && <DaySheet date={picked} row={log.get(picked)} onClose={() => setPicked(null)} onSaved={reload} />}
      {editing && <GoalsSheet y={y} goals={goals} onClose={() => setEditing(false)} onSaved={reload} />}
      {updating && <PageSheet ub={updating} onClose={() => setUpdating(null)} onSaved={reload} />}
    </>
  );
}
