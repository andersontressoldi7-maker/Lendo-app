// Convite ao Lendo Pro no meio das publicações: até 3 vezes por dia, com pelo menos 1 hora entre elas.
import { useState } from 'preact/hooks';
import { go } from '../../lib/router.js';
import { hasAds, noAdsUntil } from '../../lib/ads.js';

const KEY = 'lendo-pro-convite', PER_DAY = 3, GAP = 3600e3;
let current = false, since = 0; // o cartão fica na tela enquanto a vez durar

/** Vê se já é hora e, sendo, conta mais uma aparição de hoje. */
function turn() {
  if (current && Date.now() - since < GAP) return true;
  try {
    const day = new Date().toDateString();
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    const seen = saved?.day === day ? saved : { day, n: 0, at: 0 };
    current = seen.n < PER_DAY && Date.now() - seen.at >= GAP;
    if (current) { since = Date.now(); localStorage.setItem(KEY, JSON.stringify({ day, n: seen.n + 1, at: since })); }
  } catch { current = false; }
  return current;
}

export function ProPromo() {
  const [open, setOpen] = useState(() => hasAds && !noAdsUntil() && turn());
  if (!open) return null;
  return (
    <aside class="card pro-promo">
      <div class="row">
        <b class="grow">Cansado de anúncios?</b>
        <button type="button" class="icon" aria-label="Fechar" onClick={() => { current = false; setOpen(false); }}>✕</button>
      </div>
      <p>Lendo Pro por apenas R$ 4,90 por mês. Em breve!</p>
      <button type="button" class="btn small" onClick={() => go('/pro')}>Conhecer o Lendo Pro</button>
    </aside>
  );
}
