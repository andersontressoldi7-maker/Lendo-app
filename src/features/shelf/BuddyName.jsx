// Escolha do nome: quatro sugestões conforme a pessoa, ou o nome que ela escrever.
import { useState } from 'preact/hooks';
import { Sheet, run } from '../../ui/index.jsx';
import { capivara } from './buddy-art.js';
import { DEFAULT, localName, saveName, localStyle } from './buddy-name.js';
import './buddy.css';

// A resposta "menina ou menino" serve só para sugerir nomes: não é guardada.
const NAMES = { f: ['Lia', 'Nina', 'Mel', 'Duda'], m: ['Bento', 'Nico', 'Theo', 'Caco'] };

export function NamePicker() {
  const [who, setWho] = useState('');
  const [name, setName] = useState(localName);
  const [typed, setTyped] = useState('');
  const choose = (v) => { const n = v.trim(); if (!n) return; setName(n); run(() => saveName(n)); };
  return (
    <div class="bd-name">
      <span class="bd-art bd-name-art" dangerouslySetInnerHTML={{ __html: capivara(name ? 2 : 1, localStyle().a) }} />
      <p class="center" aria-live="polite">{name ? <>Combinado! Oi, eu sou <b>{name}</b>.</> : 'Me dá um nome?'}</p>
      <div class="bd-name-row" role="group" aria-label="Sugerir nomes para">
        <span class="muted">Você é</span>
        {[['f', 'Menina'], ['m', 'Menino']].map(([k, label]) => <button type="button" key={k} class={'chip' + (who === k ? ' on' : '')} aria-pressed={who === k} onClick={() => setWho(k)}>{label}</button>)}
      </div>
      {who && <div class="bd-name-row">{NAMES[who].map((n) => <button type="button" key={n} class={'chip' + (name === n ? ' on' : '')} aria-pressed={name === n} onClick={() => { setTyped(''); choose(n); }}>{n}</button>)}</div>}
      <form class="bd-input" onSubmit={(e) => { e.preventDefault(); choose(typed); }}>
        <input value={typed} maxLength={20} placeholder="Ou escreva outro nome" aria-label="Outro nome" onInput={(e) => setTyped(e.target.value)} onBlur={() => choose(typed)} />
        <button class="btn" disabled={!typed.trim()}>Usar</button>
      </form>
    </div>
  );
}

/** Apresentação para quem abre o app e ainda não conhece o bichinho. */
export function Intro({ onClose }) {
  function done() {
    if (!localName()) run(() => saveName(DEFAULT));
    onClose();
  }
  return (
    <Sheet title="Olá!" onClose={onClose}>
      <p class="center">Sou a capivara do Lendo, sua assistente virtual. Vou acompanhar sua leitura, tirar dúvidas e te dar aquela força.</p>
      <NamePicker />
      <button type="button" class="btn" onClick={done}>Pronto</button>
      <button type="button" class="btn link" onClick={onClose}>Agora não</button>
    </Sheet>
  );
}
