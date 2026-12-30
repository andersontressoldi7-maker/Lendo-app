// Filtro de palavras proibidas antes de enviar: vale para qualquer tela, em um lugar só.
import { hasBanned, BANNED_MSG } from './words.js';

const GUARDED = /\/rest\/v1\/(posts|messages|direct_messages|groups|profiles|poll_options)(\?|$)/;
const FIELDS = ['content', 'bio', 'display_name', 'name', 'description', 'goal_text', 'label'];

export function guardedFetch(input, init) {
  const url = typeof input === 'string' ? input : input.url;
  if (GUARDED.test(url) && /^(POST|PATCH)$/i.test(init?.method || '') && typeof init.body === 'string') {
    const rows = [].concat(JSON.parse(init.body));
    // Mensagem que só encaminha um livro leva o título dele, não um texto da pessoa.
    if (rows.some((r) => !(r.book_id && /^📖 /.test(r.content)) && FIELDS.some((f) => hasBanned(r[f])))) {
      return Promise.resolve(new Response(JSON.stringify({ message: BANNED_MSG }), { status: 400, headers: { 'content-type': 'application/json' } }));
    }
  }
  return fetch(input, init);
}
