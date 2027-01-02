// Perfil do app: "Lendo · Moderadores". Não é uma conta; reúne os posts marcados como oficiais.
import { go } from '../../lib/router.js';
import { Header, logo } from '../../ui/index.jsx';
import { Posts } from './lists.jsx';

export const OFFICIAL = 'Lendo · Moderadores';

/** Segunda autoria de uma publicação oficial. */
export const OfficialByline = () => (
  <button type="button" class="fd-plain fd-official" onClick={() => go('/oficial')}>
    <span class="muted">com</span><img src={logo} alt="" width="18" height="18" /><b>{OFFICIAL}</b><span class="mod-tag">Moderadores</span>
  </button>
);

export function Official() {
  return (
    <>
      <Header title="Perfil oficial" />
      <div class="fd-official-top">
        <img src={logo} alt="" width="72" height="72" />
        <h2>{OFFICIAL}</h2>
        <span class="mod-tag">Moderadores</span>
        <p class="muted">Perfil da administração do app. Atualizações e avisos do Lendo aparecem aqui.</p>
      </div>
      <Posts filter={{ official: true }} empty="Nenhum aviso ainda" hint="Quando houver novidade do app, ela aparece aqui." />
    </>
  );
}
