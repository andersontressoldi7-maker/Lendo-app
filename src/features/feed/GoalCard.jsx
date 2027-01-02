// A meta de hoje no topo do Início: o quanto já foi, a sequência e um toque para registrar.
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { useAsync } from '../../ui/index.jsx';
import { day } from '../shelf/data.js';
import { loadGoals, streaks } from '../shelf/goals-data.js';
import { ReadSheet, useOnRead } from '../shelf/ReadLog.jsx';

const load = async () => {
  const y = new Date().getFullYear();
  const [goals, log] = await Promise.all([
    loadGoals(y),
    q(sb.from('reading_log').select('day,pages').eq('user_id', me.id).order('day', { ascending: false }).limit(400)),
  ]);
  return { goals, log: new Map(log.map((r) => [r.day, r])) };
};

export function GoalCard() {
  const [data, reload] = useAsync(load, []);
  const [open, setOpen] = useState(false);
  useOnRead(reload);
  if (!data) return null;
  const { goals, log } = data;
  const now = day(), today = log.get(now), pages = today?.pages || 0, target = goals.daily_pages || 0;
  const done = target ? Math.min(1, pages / target) : today ? 1 : 0;
  const streak = streaks([...log.keys()]).current;
  const title = done >= 1 ? 'Meta de hoje batida! 🎉'
    : today ? (pages && target ? `Faltam ${target - pages} páginas hoje` : 'Hoje já conta!')
    : streak ? `Faça ${streak + 1} dias seguidos` : 'Comece hoje';
  const R = 15, C = 2 * Math.PI * R;
  return (
    <section class="fd-goal">
      <button type="button" class="fd-goal-info" onClick={() => go('/goals')} aria-label={`${title}. Meta de hoje: ${Math.round(done * 100)}%. Abrir minhas metas`}>
        <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r={R} /><circle class="on" cx="18" cy="18" r={R} stroke-dasharray={C} stroke-dashoffset={C * (1 - done)} /></svg>
        <span><strong>{title}</strong><small>{streak ? `🔥 ${streak} ${streak === 1 ? 'dia' : 'dias'} · ` : ''}{target ? `${pages} de ${target} páginas` : 'Ver minhas metas'}</small></span>
      </button>
      <button type="button" class="fd-goal-btn" onClick={() => setOpen(true)}>{today ? 'Anotar' : 'Li hoje'}</button>
      {open && <ReadSheet onClose={() => setOpen(false)} />}
    </section>
  );
}
