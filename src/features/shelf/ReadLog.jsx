// Registrar leitura: o único caminho para anotar página, tempo e "li hoje".
import { useEffect, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Icon, Sheet, Loading, useAsync, run, toast, confirmar } from '../../ui/index.jsx';
import { fail } from '../../ui/validate.js';
import { day, updatePage, changeStatus } from './data.js';
import { addMinutes, markToday } from './goals-data.js';
import { maybeFullAd } from '../../lib/ads.js';

const START = 'lendo-timer', STOPPED = 'lendo-timer-min', BOOK = 'lendo-timer-book';
const read = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const keep = (k, v) => { try { v ? localStorage.setItem(k, String(v)) : localStorage.removeItem(k); } catch { /* sem armazenamento */ } };
const emit = (name) => dispatchEvent(new Event(name));

/** Chama `fn` sempre que uma leitura é registrada. */
export function useOnRead(fn) {
  useEffect(() => { addEventListener('leitura', fn); return () => removeEventListener('leitura', fn); });
}

/** Início do cronômetro (0 = parado) e o relógio, atualizado a cada segundo. */
function useTimer() {
  const [start, setStart] = useState(() => read(START));
  const [, tick] = useState(0);
  useEffect(() => { const f = () => setStart(read(START)); addEventListener('cronometro', f); return () => removeEventListener('cronometro', f); }, []);
  useEffect(() => {
    if (!start) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [start]);
  const secs = start ? Math.max(0, Math.floor((Date.now() - start) / 1000)) : 0;
  const clock = [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60].map((v) => String(v).padStart(2, '0')).join(':');
  return { start, secs, clock };
}

export function startTimer(bookId) {
  if (!read(START)) keep(START, Date.now());
  keep(BOOK, bookId);
  emit('cronometro');
  toast('Cronômetro ligado. Boa leitura!');
}

/** Botão flutuante das telas principais. Com o cronômetro ligado, mostra o tempo. */
export function ReadFab() {
  const [open, setOpen] = useState(false);
  const { start, clock } = useTimer();
  return (
    <>
      <button type="button" class="fab" onClick={() => setOpen(true)}>
        <Icon name={start ? 'clock' : 'book'} />{start ? <span>Lendo <b>{clock}</b></span> : 'Li hoje'}
      </button>
      {open && <ReadSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/** Versão pequena do "Li hoje", usada na linha de atalhos do Início. */
export function ReadChip() {
  const [open, setOpen] = useState(false);
  const { start, clock } = useTimer();
  return (
    <>
      <button type="button" class="chip on" onClick={() => setOpen(true)}>{start ? `⏱ Lendo ${clock}` : '✓ Li hoje'}</button>
      {open && <ReadSheet onClose={() => setOpen(false)} />}
    </>
  );
}

const load = async () => {
  const mine = (status) => q(sb.from('user_books').select('*, book:books(*)').eq('user_id', me.id).eq('status', status).order('updated_at', { ascending: false }).limit(30));
  const [reading, wanted] = await Promise.all([mine('reading'), mine('want_to_read')]);
  return { reading, wanted };
};

/** `bookId` já escolhe o livro (página do livro). */
export function ReadSheet({ bookId, onClose }) {
  const [data, reload, error] = useAsync(load, []);
  return (
    <Sheet title="Li hoje" onClose={onClose}>
      {!data ? <Loading error={error} onRetry={reload} /> : <Form data={data} bookId={bookId} onClose={onClose} />}
    </Sheet>
  );
}

function Form({ data, bookId, onClose }) {
  const { reading, wanted } = data;
  const all = [...reading, ...wanted];
  const [id, setId] = useState(() => {
    const prefer = [bookId, read(BOOK)].map(Number).find((n) => all.some((u) => u.book_id === n));
    return prefer || reading[0]?.book_id || 0;
  });
  const [typed, setPage] = useState(null); // null = a pessoa ainda não mexeu
  const [minutes, setMinutes] = useState(() => String(read(STOPPED) || ''));
  const [busy, setBusy] = useState(false);
  const [saved] = useState(() => ({})); // o que já foi gravado, para uma nova tentativa não somar de novo
  const timer = useTimer();
  const ub = all.find((u) => u.book_id === id);
  const total = ub?.book.total_pages;
  const current = ub ? saved[id] ?? ub.current_page : 0;
  const page = typed ?? String(current);
  const step = (n) => setPage(String(Math.max(0, Math.min(total || 20000, (Number(page) || 0) + n))));

  const begin = () => { keep(STOPPED, 0); startTimer(id); onClose(); };
  function stop() {
    const n = Math.min(600, Math.round(timer.secs / 60));
    const sum = Math.min(1440, (Number(minutes) || 0) + n);
    keep(START, 0); keep(STOPPED, sum); emit('cronometro');
    setMinutes(String(sum || ''));
    if (!n) toast('Menos de um minuto: nada foi somado');
  }
  const done = (msg) => { keep(STOPPED, 0); keep(BOOK, 0); onClose(); emit('leitura'); if (msg) toast(msg); };

  async function save(e) {
    e.preventDefault();
    // Salvar com o cronômetro ligado também soma o tempo dele.
    const running = timer.start ? Math.min(600, Math.round(timer.secs / 60)) : 0;
    const p = page === '' ? null : Number(page), m = Math.min(1440, (minutes === '' ? 0 : Number(minutes)) + running);
    if (p !== null && !(Number.isInteger(p) && p >= 0 && p <= (total || 20000))) return fail('[data-f=pagina]', `Digite a página em que parou, de 0 a ${total || 20000}.`);
    if (!(Number.isInteger(m) && m >= 0 && m <= 1440)) return fail('[data-f=minutos]', 'Um dia tem no máximo 1440 minutos.');
    if ((p === null || p === current) && !m) return onlyMark(); // salvar sem mudar nada marca o dia
    setBusy(true);
    let row = ub;
    const ok = await run(async () => {
      if (ub && p !== null && p !== current) {
        if (ub.status !== 'reading') { await changeStatus('reading', ub, ub.book); ub.status = 'reading'; }
        await updatePage({ ...ub, current_page: current }, p);
        saved[id] = p;
      } else if (ub && ub.status !== 'reading') { await changeStatus('reading', ub, ub.book); ub.status = 'reading'; }
      if (m) await addMinutes(m);
      if (ub) row = { ...ub, current_page: saved[id] ?? ub.current_page };
      return true;
    });
    setBusy(false);
    if (!ok) return;
    if (timer.start) { keep(START, 0); emit('cronometro'); }
    const diff = ub && p !== null ? p - current : 0;
    done(['Leitura registrada', diff > 0 && `+${diff} pág.`, m && `${m} min`].filter(Boolean).join(' · '));
    // Pergunta só depois de fechar o painel, para não empilhar um sobre o outro.
    if (total && p !== null && p >= total && await confirmar('Você terminou o livro?', 'Sim, terminei!')) {
      await run(async () => { await changeStatus('read', row, row.book); go('/done/' + row.book_id); });
    } else maybeFullAd();
  }
  async function onlyMark() {
    setBusy(true);
    const ok = await run(async () => { await markToday(); return true; });
    setBusy(false);
    if (ok) { onClose(); emit('leitura'); toast('Hoje ficou marcado no calendário'); }
  }
  const leave = (path) => { onClose(); go(path); };

  return (
    <form class="rl" onSubmit={save} noValidate>
      {ub ? (
        <>
          {all.length > 1 ? (
            <label class="field">Livro
              <select value={id} onChange={(e) => { setId(Number(e.target.value)); setPage(null); }}>
                {reading.length > 0 && <optgroup label="Estou lendo">{reading.map((u) => <option key={u.book_id} value={u.book_id}>{u.book.title}</option>)}</optgroup>}
                {wanted.length > 0 && <optgroup label="Começar um da lista Quero Ler">{wanted.map((u) => <option key={u.book_id} value={u.book_id}>{u.book.title}</option>)}</optgroup>}
              </select>
            </label>
          ) : <strong class="center">{ub.book.title}</strong>}
          <label class="field center">Parei na página{total ? ` (de ${total})` : ''}
            <input class="rl-page" type="number" inputMode="numeric" min="0" max={total || 20000} data-f="pagina" value={page} onFocus={(e) => e.target.select()} onInput={(e) => setPage(e.target.value)} />
          </label>
          <div class="rl-quick">{[-1, 1, 10].map((n) => <button type="button" key={n} class="chip" onClick={() => step(n)}>{n > 0 ? '+' + n : n}</button>)}</div>
        </>
      ) : all.length ? (
        <label class="field">Qual livro você leu?
          <select value={id} onChange={(e) => { setId(Number(e.target.value)); setPage(null); }}>
            <option value="0">Escolha um livro</option>
            {wanted.map((u) => <option key={u.book_id} value={u.book_id}>{u.book.title}</option>)}
          </select>
        </label>
      ) : <p class="muted">Você ainda não tem um livro na estante. Dá para marcar o dia mesmo assim.</p>}

      <button class="btn big" disabled={busy}>Salvar</button>

      <details class="rl-more" open={!!timer.start || !!minutes}>
        <summary>Tempo, cronômetro e outro livro</summary>
        <div class="st-stack">
          <label class="field">Quantos minutos leu?
            <input type="number" inputMode="numeric" min="0" data-f="minutos" value={minutes} onInput={(e) => setMinutes(e.target.value)} />
          </label>
          {timer.start
            ? <button type="button" class="btn danger" onClick={stop}><Icon name="clock" size={20} />Parar cronômetro · {timer.clock}</button>
            : <button type="button" class="btn ghost" onClick={begin}><Icon name="clock" size={20} />Vou ler agora: ligar cronômetro</button>}
          <button type="button" class="btn link" onClick={() => leave('/add-book')}>Adicionar outro livro</button>
        </div>
      </details>
    </form>
  );
}
