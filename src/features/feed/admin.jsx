import { sb, q } from '../../lib/sb.js';
import { Header, Loading, Empty, useAsync, confirmar, toast, run } from '../../ui/index.jsx';

const TIPO = { post: 'Publicação', message: 'Mensagem de chat', user: 'Usuário', dm: 'Mensagem privada' };

export function Admin() {
  const [items, reload, error] = useAsync(() => q(sb.rpc('admin_reports')), []);
  async function moderate(r, remove) {
    const msg = remove ? (r.kind === 'user' ? `Apagar a conta de @${r.author} e tudo que ela publicou?` : 'Apagar este conteúdo?') : 'Manter e encerrar a denúncia?';
    if (!(await confirmar(msg, remove ? 'Apagar' : 'Manter'))) return;
    await run(async () => {
      await q(sb.rpc('admin_moderate', { kind: r.kind, target: r.target, remove }));
      toast(remove ? 'Apagado' : 'Denúncia encerrada');
      await reload();
    });
  }
  return (
    <>
      <Header title="Denúncias" />
      <div class="page">
        {!items ? <Loading error={error} onRetry={reload} /> : !items.length ? <Empty title="Nenhuma denúncia">Quando alguém denunciar, aparece aqui.</Empty>
          : items.map((r) => (
            <article key={r.kind + r.target} class="card fd-form">
              <p class="context">{TIPO[r.kind]} de @{r.author} • {r.total} denúncia(s)</p>
              {r.content && <p>{r.content}</p>}
              {r.media_url && <img src={r.media_url} alt="Imagem denunciada" />}
              <p class="muted">Motivo: {r.reasons}</p>
              <div class="row">
                <button class="btn danger small" onClick={() => moderate(r, true)}>Apagar</button>
                <button class="btn ghost small" onClick={() => moderate(r, false)}>Manter</button>
              </div>
            </article>
          ))}
      </div>
    </>
  );
}
