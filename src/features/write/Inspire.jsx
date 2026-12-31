// Folha de inspiração: a pessoa pede ideias quando quiser, várias de cada vez.
import { useRef, useState } from 'preact/hooks';
import { Sheet, toast } from '../../ui/index.jsx';
import { KINDS, GENRES, ideas } from './ideas.js';

// Estilo escolhido na ficha do livro -> estilo das ideias.
const FROM_PLAN = { Romance: 'romance', Fantasia: 'fantasy', Suspense: 'mystery', Terror: 'mystery', 'Fé e esperança': 'faith' };

/** `onUse` só aparece onde há texto para receber a frase. */
export function Inspire({ onClose, onUse, plan }) {
  const seen = useRef(new Set());
  const [kind, setKind] = useState('start');
  const [genre, setGenre] = useState(() => FROM_PLAN[plan?.genre] || 'any');
  const [list, setList] = useState(() => ideas('start', FROM_PLAN[plan?.genre] || 'any', seen.current));
  const ask = (k = kind, g = genre) => { setKind(k); setGenre(g); setList(ideas(k, g, seen.current)); };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); toast('Ideia copiada'); } catch { toast('Não foi possível copiar.', 'error'); }
  };
  return (
    <Sheet title="Inspiração" onClose={onClose}>
      <div class="wr-chips">{KINDS.map(([k, label]) => <button type="button" key={k} class={'chip' + (k === kind ? ' on' : '')} aria-pressed={k === kind} onClick={() => ask(k)}>{label}</button>)}</div>
      {kind === 'start' && <label class="field">Estilo da história<select value={genre} onChange={(e) => ask(kind, e.target.value)}>{GENRES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></label>}
      <div class="wr-ideas" aria-live="polite">
        {list.map((text) => (
          <div key={text} class="wr-idea">
            <p>{text}</p>
            <button type="button" class="btn link" onClick={() => (onUse && kind === 'start' ? (onUse(text), onClose()) : copy(text))}>{onUse && kind === 'start' ? 'Usar no meu texto' : 'Copiar'}</button>
          </div>
        ))}
      </div>
      <button type="button" class="btn" onClick={() => ask()}>Mostrar outras ideias</button>
    </Sheet>
  );
}
