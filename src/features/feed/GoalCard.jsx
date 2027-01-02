// A meta de hoje no topo do Início: o quanto já foi, a sequência e um toque para registrar.
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { useAsync } from '../../ui/index.jsx';
import { day } from '../shelf/data.js';
import { loadGoals, streaks } from '../shelf/goals-data.js';
import { ReadSheet, useOnRead } from '../shelf/ReadLog.jsx';
import '../shelf/shelf.css';

const load = async () => {
  const y = new Date().getFullYear();
  const [goals, log, books] = await Promise.all([
    loadGoals(y),
    q(sb.from('reading_log').select('day,pages').eq('user_id', me.id).order('day', { ascending: false }).limit(400)),
    q(sb.from('user_books').select('book_id').eq('user_id', me.id).eq('status', 'read').gte('finished_at', `${y}-01-01`).lte('finished_at', `${y}-12-31`).limit(500)),
  ]);
  return { goals, log: new Map(log.map((r) => [r.day, r])), read: books.length };
};

function week() {
  const start = new Date(); start.setHours(12, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return day(d); });
}

export function GoalCard() {
  const [data, reload] = useAsync(load, []);
  const [open, setOpen] = useState(false);
  useOnRead(reload);
  if (!data) return null;
  const { goals, log, read } = data;
  const now = day(), today = log.get(now), pages = today?.pages || 0, target = goals.daily_pages || 0;
  const done = target ? Math.min(1, pages / target) : today ? 1 : 0;
  const streak = streaks([...log.keys()]).current;
  const title = done >= 1 ? 'Meta de hoje batida! 🎉'
    : today ? (pages && target ? `Faltam ${target - pages} páginas para a meta` : 'Hoje já conta. Siga em frente!')
    : streak ? `Leia hoje e chegue a ${streak + 1} dias seguidos` : 'Que tal começar hoje?';
  const R = 52, C = 2 * Math.PI * R;
  return (
    <section class="jr-hero fd-goal">
      <div class="fd-goal-top">
        <button type="button" class="jr-ring" onClick={() => go('/goals')} aria-label={`Meta de hoje: ${Math.round(done * 100)}%. Abrir minhas metas`}>
          <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r={R} /><circle class="on" cx="60" cy="60" r={R} stroke-dasharray={C} stroke-dashoffset={C * (1 - done)} /></svg>
          <div><b>{pages}</b><span>{target ? `de ${target} pág.` : 'pág. hoje'}</span></div>
        </button>
        <div class="fd-goal-text">
          <strong>{title}</strong>
          <span>{streak ? `🔥 ${streak} ${streak === 1 ? 'dia' : 'dias'} de sequência` : '🌱 Sua sequência começa com uma página'}</span>
          <button type="button" class="fd-goal-btn" onClick={() => setOpen(true)}>{today ? 'Anotar mais' : 'Li hoje'}</button>
        </div>
      </div>
      <div class="jr-week">
        {week().map((d, i) => (
          <span key={d} class={(log.has(d) ? 'read' : '') + (d === now ? ' today' : '')} aria-label={`${d}: ${log.has(d) ? 'leu' : 'sem leitura'}`}>
            <small>{'STQQSSD'[i]}</small><i>{log.has(d) ? '✓' : ''}</i>
          </span>
        ))}
      </div>
      {goals.yearly_books > 0 && <button type="button" class="fd-goal-year" onClick={() => go('/goals')}>
        <span>📚 {read} de {goals.yearly_books} livros no ano</span><span>Ver metas ›</span>
        <i><b style={{ width: Math.min(100, (read * 100) / goals.yearly_books) + '%' }} /></i>
      </button>}
      {open && <ReadSheet onClose={() => setOpen(false)} />}
    </section>
  );
}
