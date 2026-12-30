// Livro enviado numa conversa (privada ou de grupo).
import { go } from '../lib/router.js';
import { Cover } from './index.jsx';

export const BOOK_FIELDS = 'book_id,book:books(id,title,author,cover_url)';
/** Texto da mensagem: é o que aparece na lista de conversas, na busca e em versões antigas do app. */
export const bookText = (b) => `📖 ${b.title}${b.author ? ' — ' + b.author : ''}`.slice(0, 600);

export const BookMsg = ({ book }) => (
  <button type="button" class="book-msg" onClick={() => go('/book/' + book.id)}>
    <Cover book={book} width={44} />
    <span><b>{book.title}</b>{book.author && <span class="muted">{book.author}</span>}</span>
  </button>
);
