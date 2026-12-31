import { useEffect, useRef, useState } from 'preact/hooks';
import { run } from '../../ui/index.jsx';

export const PAGE = 20;

/** Capa de quem ainda não tem foto: uma cor fixa por grupo. */
export const tom = (g) => 'g-tom g-tom' + (g.id % 6);

/** Troca a tela atual sem deixá-la no histórico (ex.: depois de salvar um formulário). */
export const replace = (path) => location.replace('#' + path);

/** Data local do aparelho em AAAA-MM-DD. */
export const hoje = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const dataBR = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');
export const membros = (n) => (n === 1 ? '1 membro' : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n) + ' membros');
export const rotulo = (g) => (g.kind === 'marathon' ? `Maratona ${g.is_closed ? 'Fechada' : 'Aberta'}` : `Grupo ${g.is_closed ? 'Fechado' : 'Aberto'}`);
export const ehModeracao = (m) => m?.role === 'admin' || m?.role === 'moderator';

/** Impede toque duplo enquanto a ação roda; mostra o erro em toast. */
export function useBusy() {
  const lock = useRef(false);
  const [busy, set] = useState(false);
  return [busy, async (fn) => {
    if (lock.current) return;
    lock.current = true; set(true);
    await run(fn);
    lock.current = false; set(false);
  }];
}

/** Lista paginada por cursor: fetchPage(último item ou undefined) devolve até PAGE linhas. */
export function usePaged(fetchPage, deps = []) {
  const [state, set] = useState({ items: undefined });
  const version = useRef(0);
  async function load(prev) {
    const v = prev ? version.current : ++version.current;
    set((s) => ({ ...s, loading: true, error: null }));
    try {
      const rows = await fetchPage(prev?.[prev.length - 1]);
      if (v === version.current) set({ items: [...(prev || []), ...rows], more: rows.length === PAGE });
    } catch (e) {
      if (v === version.current) set((s) => ({ ...s, loading: false, error: e.message }));
    }
  }
  useEffect(() => { set({ items: undefined }); load(); }, deps);
  return { ...state, loadMore: () => !state.loading && load(state.items), reload: () => load() };
}

export const More = ({ list }) => (
  <>
    {list.error && list.items && <p class="muted center">{list.error}</p>}
    {list.more && <button class="btn ghost" disabled={list.loading} onClick={list.loadMore}>{list.loading ? 'Carregando…' : 'Ver mais'}</button>}
  </>
);
