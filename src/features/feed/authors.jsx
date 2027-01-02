// Vitrine de autores novos: publicações do tipo "author", com a mesma moderação das outras.
import { go } from '../../lib/router.js';
import { Header, Icon } from '../../ui/index.jsx';
import { Posts } from './lists.jsx';
import { Works } from '../works/List.jsx';

export function Authors() {
  return (
    <>
      <Header title="Autores novos" />
      <div class="page">
        <section class="card fd-authors">
          <h2>Dê uma chance a quem está começando</h2>
          <p>Leia livros de autores novos, dê sua nota e ajude a história a chegar mais longe.</p>
          <button type="button" class="btn" onClick={() => go('/escrever')}><Icon name="edit" size={18} />Publicar meu livro</button>
        </section>
        <h2>Livros para ler</h2>
        <Works />
        <h2>Apresentações</h2>
      </div>
      <Posts filter={{ type: 'author' }} empty="Nenhum autor por aqui ainda" hint="Escreveu um livro? Seja a primeira pessoa a apresentar." />
    </>
  );
}
