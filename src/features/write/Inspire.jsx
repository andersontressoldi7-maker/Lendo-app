// Folha de inspiração: a pessoa pede uma ideia quando quiser.
import { useState } from 'preact/hooks';
import { Sheet, toast } from '../../ui/index.jsx';
import { KINDS, GENRES, idea } from './ideas.js';

/** `onUse` só aparece onde há texto para receber a frase. */
export function Inspire({ onClose, onUse }) {
  const [kind, setKind] = useState('start');
  const [genre, setGenre] = useState('any');
  const [text, setText] = useState(() => idea('start', 'any'));
  const ask = (k = kind, g = genre) => { setKind(k); setGenre(g); setText((old) => idea(k, g, old)); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast('Ideia copiada'); } catch { toast('Não foi possível copiar.', 'error'); }
  };
  return (
    <Sheet title="Inspiração" onClose={onClose}>
      <div class="wr-chips">{KINDS.map(([k, label]) => <button type="button" key={k} class={'chip' + (k === kind ? ' on' : '')} aria-pressed={k === kind} onClick={() => ask(k)}>{label}</button>)}</div>
      {kind === 'start' && <label class="field">Estilo da história<select value={genre} onChange={(e) => ask(kind, e.target.value)}>{GENRES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></label>}
      <p class="wr-idea" aria-live="polite">{text}</p>
      {kind === 'start' && onUse && <button type="button" class="btn" onClick={() => { onUse(text); onClose(); }}>Usar no meu texto</button>}
      <button type="button" class={'btn' + (kind === 'start' && onUse ? ' ghost' : '')} onClick={() => ask()}>Outra ideia</button>
      <button type="button" class="btn link" onClick={copy}>Copiar</button>
    </Sheet>
  );
}
