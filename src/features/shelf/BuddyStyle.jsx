// Deixar o bichinho do seu jeito: personalidade e acessórios. Nada é obrigatório.
import { useState } from 'preact/hooks';
import { Sheet, run } from '../../ui/index.jsx';
import { capivara, ACCESSORIES, HATS } from './buddy-art.js';
import { VOICES } from './buddy-voice.js';
import { localStyle, saveStyle } from './buddy-name.js';
import './buddy.css';

export function Custom({ onClose }) {
  const [style, setStyle] = useState(localStyle);
  const change = (next) => { setStyle(next); run(() => saveStyle(next)); };
  const toggle = (id) => {
    const on = style.a.includes(id);
    // Só um chapéu por vez.
    const rest = style.a.filter((x) => x !== id && !(HATS.includes(id) && HATS.includes(x)));
    change({ ...style, a: on ? rest : [...rest, id] });
  };
  return (
    <Sheet title="Personalizar" onClose={onClose}>
      <div class="bd-name">
        <span class="bd-art bd-name-art" dangerouslySetInnerHTML={{ __html: capivara(1, style.a) }} />
        <p class="bd-sample" aria-live="polite">{VOICES[style.p]?.sample}</p>
        <h3>Personalidade</h3>
        <div class="bd-name-row">{Object.entries(VOICES).map(([id, v]) => <button type="button" key={id} class={'chip' + (style.p === id ? ' on' : '')} aria-pressed={style.p === id} onClick={() => change({ ...style, p: id })}>{v.name}</button>)}</div>
        <h3>Acessórios</h3>
        <div class="bd-name-row">{ACCESSORIES.map(([id, label]) => <button type="button" key={id} class={'chip' + (style.a.includes(id) ? ' on' : '')} aria-pressed={style.a.includes(id)} onClick={() => toggle(id)}>{label}</button>)}</div>
      </div>
      <button type="button" class="btn" onClick={onClose}>Pronto</button>
    </Sheet>
  );
}
