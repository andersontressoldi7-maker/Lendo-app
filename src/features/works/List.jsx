// Livros publicados no Lendo, na vitrine de Autores novos.
import { useState } from 'preact/hooks';
import { sb, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Icon, Loading, Filters, useAsync } from '../../ui/index.jsx';
import { relevant } from '../../lib/fuzzy.js';
import { AiTag } from '../write/Ai.jsx';
import { FIELDS, summary } from './data.js';
import './works.css';

export const WorkCover = ({ work, big }) => (
  <span class={'wk-cover' + (big ? ' big' : '')}>{work.cover_url ? <img src={work.cover_url} alt="" /> : <Icon name="book" size={big ? 36 : 22} />}</span>
);

const ORDER = [['new', 'Mais recentes'], ['top', 'Mais bem avaliados']];

export function Works() {
  const [list, reload, error] = useAsync(() => q(sb.from('publications').select(FIELDS).order('published_at', { ascending: false }).limit(200)), []);
  const [term, setTerm] = useState('');
  const [order, setOrder] = useState('new');
  if (!list) return <Loading error={error} onRetry={reload} />;
  if (!list.length) return <p class="muted center">Nenhum livro publicado ainda. O primeiro pode ser o seu.</p>;
  let shown = term.trim() ? relevant(term, list, (p) => `${p.title} ${p.author?.display_name || ''} ${p.genre}`) : list;
  // Nota com peso: uma única avaliação 5 não passa na frente de várias avaliações boas.
  if (order === 'top') shown = [...shown].sort((a, b) => (b.stars_sum + 9) / (b.ratings + 3) - (a.stars_sum + 9) / (a.ratings + 3));
  return (
    <>
      <input type="search" class="wk-search" placeholder="Buscar livro, autor ou estilo" aria-label="Buscar livro publicado" value={term} onInput={(e) => setTerm(e.target.value)} />
      <Filters items={ORDER} value={order} onChange={setOrder} />
      {!shown.length && <p class="muted center">Nenhum livro encontrado.</p>}
      {shown.map((p) => (
        <button type="button" key={p.id} class="card row wk-item" onClick={() => go('/obra/' + p.id)}>
          <WorkCover work={p} />
          <span class="grow"><b>{p.title} {p.ai && <AiTag />}</b><span class="muted">{p.author?.display_name}{p.genre && ` · ${p.genre}`}</span><span class="muted">{summary(p)}</span></span>
        </button>
      ))}
    </>
  );
}
