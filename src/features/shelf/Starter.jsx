// Primeiro desafio: sete dias lendo um pouco. Some sozinho quando a pessoa completa.
import { go } from '../../lib/router.js';

export function Starter({ days, compact }) {
  if (days >= 7) return null;
  const title = days ? `${days} de 7 dias. Continue!` : 'Leia 5 páginas por dia';
  const steps = <div class="jr-steps" role="img" aria-label={`${days} de 7 dias cumpridos`}>{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} class={i < days ? 'on' : ''}>{i === 6 ? '🏅' : i + 1}</i>)}</div>;
  // No Início é um cartão pequeno, que leva para a Leitura com um toque.
  if (compact) return (
    <button type="button" class="card jr-starter" onClick={() => go('/goals')}>
      <span class="context">Desafio de 7 dias · {title}</span>
      {steps}
    </button>
  );
  return (
    <section class="card st-stack jr-starter">
      <span class="context">Desafio para começar</span>
      <h2>{title}</h2>
      {steps}
      <p class="muted">{days ? 'Cada dia com leitura marca um passo.' : 'Sete dias, um pouquinho por vez. É assim que o hábito começa.'}</p>
      {!days && <button type="button" class="btn small ghost" onClick={() => go('/discover')}>Achar um livro para começar</button>}
    </section>
  );
}
