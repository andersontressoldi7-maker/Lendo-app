// Vitrine de autores novos: publicações do tipo "author", com a mesma moderação das outras.
import { go } from '../../lib/router.js';
import { Header, Icon } from '../../ui/index.jsx';
import { Posts } from './lists.jsx';

export function Authors() {
  return (
    <>
      <Header title="Autores novos" />
      <div class="page">
        <section class="card fd-authors">
          <h2>Dê uma chance a quem está começando</h2>
          <p>Conheça livros de autores novos, curta, comente e ajude a história a chegar mais longe.</p>
          <button type="button" class="btn" onClick={() => go('/compose?type=author')}><Icon name="edit" size={18} />Sou autor: apresentar meu livro</button>
        </section>
      </div>
      <Posts filter={{ type: 'author' }} empty="Nenhum autor por aqui ainda" hint="Escreveu um livro? Seja a primeira pessoa a apresentar." />
    </>
  );
}
