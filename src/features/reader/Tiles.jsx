// Os dois convites que ficam em destaque: ler no app e escrever o próprio livro.
import { go } from '../../lib/router.js';
import { BOOKS } from './books.js';
import './reader.css';

export const Tiles = () => (
  <div class="rd-tiles">
    <button type="button" class="rd-tile read" onClick={() => go('/ler')}><span aria-hidden="true">📖</span><b>Ler grátis</b><small>{BOOKS.length} livros no app</small></button>
    <button type="button" class="rd-tile write" onClick={() => go('/escrever')}><span aria-hidden="true">✍️</span><b>Escrever</b><small>Crie o seu livro</small></button>
  </div>
);
