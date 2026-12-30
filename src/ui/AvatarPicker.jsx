// Avatares desenhados para quem não quer usar foto (DiceBear, estilos de uso livre).
import { useState } from 'preact/hooks';
import { Sheet } from './index.jsx';

const STYLES = [['lorelei', 'Traço'], ['notionists', 'Rabisco'], ['open-peeps', 'Pessoas'], ['bottts', 'Robôs'], ['thumbs', 'Carinhas'], ['pixel-art', 'Pixel']];
const SEEDS = ['Capitu', 'Bilbo', 'Alice', 'Sherlock', 'Emilia', 'Quixote', 'Matilda', 'Dorian', 'Iracema', 'Frodo', 'Hermione', 'Bentinho'];
export const avatarUrl = (style, seed) => `https://api.dicebear.com/9.x/${style}/svg?seed=${seed}&backgroundColor=d8e8dc,f6d9c8,d6e4f5,f5ecc8,e8dcf2`;

export function AvatarPicker({ onPick, onClose }) {
  const [style, setStyle] = useState(STYLES[0][0]);
  return (
    <Sheet title="Escolher avatar" onClose={onClose}>
      <div class="av-styles" role="tablist">
        {STYLES.map(([k, label]) => <button type="button" role="tab" aria-selected={style === k} key={k} class={'chip' + (style === k ? ' on' : '')} onClick={() => setStyle(k)}>{label}</button>)}
      </div>
      <div class="av-grid">
        {SEEDS.map((seed) => <button type="button" key={style + seed} aria-label={'Avatar ' + seed} onClick={() => { onPick(avatarUrl(style, seed)); onClose(); }}><img src={avatarUrl(style, seed)} alt="" loading="lazy" /></button>)}
      </div>
    </Sheet>
  );
}
