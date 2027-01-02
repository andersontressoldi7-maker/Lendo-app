import { useCover } from './covers.js';
import { Scene } from '../features/reader/art.jsx';
// Componentes compartilhados. Só o coordenador edita.
import { render } from 'preact';
import { useEffect, useState, useCallback, useRef } from 'preact/hooks';
import { back, go } from '../lib/router.js';
import { Icon } from './icons.jsx';
import logo from './logo.png';
import './validate.js';
import { setTheme } from './theme.js';
export { Icon, logo };

let timer;
export function toast(msg, type = 'ok') {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = msg; el.className = 'on ' + type;
  clearTimeout(timer); timer = setTimeout(() => (el.className = type), type === 'error' ? 5000 : 3200);
}
/** Executa uma ação assíncrona e mostra o erro em toast. */
export const run = async (fn) => { try { return await fn(); } catch (e) { toast(e.message, 'error'); } };

/** const [data, reload, error] = useAsync(() => q(...), [id]); data === undefined enquanto carrega. */
export function useAsync(fn, deps = []) {
  const [state, set] = useState({});
  const load = useCallback(() => fn().then((data) => set({ data }), (e) => set({ error: e.message })), deps);
  useEffect(() => { set({}); load(); }, deps);
  return [state.data, load, state.error];
}
export const Loading = ({ error, onRetry }) => (
  <div class="loading">
    {error ? <p class="alert">{error}</p> : <><span class="spinner" /><p class="muted">Carregando…</p></>}
    {error && onRetry && <button type="button" class="btn ghost small" onClick={onRetry}>Tentar de novo</button>}
  </div>
);
/** Tela de abertura: logo redonda com o anel carregando em volta. */
export const Splash = ({ error, onRetry, children }) => (
  <div class="splash">
    <div class={'orbit' + (error ? ' stop' : '')}><img src={logo} alt="" /></div>
    <h1>Lendo</h1><p class="tagline">A rede social de quem lê</p>
    {error && <><p class="alert">{error}</p>{onRetry && <button type="button" class="btn" onClick={onRetry}>Tentar de novo</button>}{children}</>}
  </div>
);
export const Empty = ({ title, children }) => <div class="empty"><span class="empty-art"><Icon name="book" size={30} /></span><h3>{title}</h3><p class="muted">{children}</p></div>;

/** Botão sol/lua: troca entre claro e escuro. */
export function ThemeButton() {
  const read = () => document.documentElement.dataset.theme === 'dark';
  const [dark, set] = useState(read);
  useEffect(() => { const f = () => set(read()); addEventListener('tema', f); return () => removeEventListener('tema', f); }, []);
  return <button type="button" class="icon" onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Usar modo claro' : 'Usar modo escuro'} title={dark ? 'Modo claro' : 'Modo escuro'}><Icon name={dark ? 'sun' : 'moon'} /></button>;
}

export const Header = ({ title, noBack, right }) => (
  <header class="top">
    {!noBack && <button class="icon" onClick={back} aria-label="Voltar"><Icon name="back" /></button>}
    <h1>{title}</h1><div class="right">{right}</div>
  </header>
);
export const Avatar = ({ user, size = 40 }) => (
  <span class="avatar" style={{ width: size + 'px', height: size + 'px', fontSize: size * 0.42 + 'px' }} onClick={(e) => { e.stopPropagation(); user?.id && go('/user/' + user.id); }}>
    {user?.avatar_url ? <img src={user.avatar_url} alt="" /> : (user?.display_name || '?')[0].toUpperCase()}
  </span>
);
export function Cover({ book, width = 56 }) {
  const classic = book?.external_id?.startsWith('lendo:') && book.external_id.slice(6);
  const url = useCover(classic ? null : book);
  return <span class="cover" style={{ width: width + 'px', height: width * 1.5 + 'px' }}>{classic ? <Scene id={classic} /> : url ? <img src={url} alt="" /> : width < 50 ? <Icon name="book" size={18} /> : <em>{book?.title}</em>}</span>;
}
export const Progress = ({ value }) => <div class="bar"><i style={{ width: Math.min(100, Math.max(0, value || 0)) + '%' }} /></div>;
/** Filtros discretos em uma linha que desliza. items: [[chave, rótulo, ligado?]]; sem o 3º item, liga o que for igual a `value`. */
export const Filters = ({ items, value, onChange, label = 'Filtros' }) => (
  <div class="filters" role="group" aria-label={label}>
    {items.map(([k, text, on = k === value]) => <button type="button" key={k} class={on ? 'on' : ''} aria-pressed={on} onClick={() => onChange(k)}><span>{text}</span></button>)}
  </div>
);
export const Tabs = ({ items, value, onChange }) => (
  <nav class="tabs">{items.map(([k, label]) => <button key={k} class={k === value ? 'on' : ''} onClick={() => onChange(k)}>{label}</button>)}</nav>
);
const sheets = [];
/** Fecha o painel do topo (botão voltar). Devolve false se não houver painel. */
export const closeSheet = () => { const top = sheets.at(-1); top?.current(); return !!top; };

/** Painel inferior. Uso: {open && <Sheet title="..." onClose={...}>...</Sheet>} */
export function Sheet({ title, onClose, children }) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => { sheets.push(ref); return () => { sheets.splice(sheets.indexOf(ref), 1); }; }, []);
  return (
  <div class="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
    <div class="sheet" role="dialog" aria-label={title}>
      <header><h2>{title}</h2><button type="button" class="icon" onClick={onClose} aria-label="Fechar"><Icon name="close" /></button></header>
      {children}
    </div>
  </div>
  );
}
/** await confirmar('Excluir?') -> boolean (nunca use confirm() do navegador) */
export function confirmar(msg, ok = 'Confirmar') {
  return new Promise((res) => {
    const host = document.createElement('div'); document.body.append(host);
    const cancel = () => end(false);
    const end = (v) => { removeEventListener('hashchange', cancel); render(null, host); host.remove(); res(v); };
    addEventListener('hashchange', cancel);
    render(<Sheet title={msg} onClose={() => end(false)}><button type="button" class="btn" onClick={() => end(true)}>{ok}</button><button type="button" class="btn ghost" onClick={() => end(false)}>Cancelar</button></Sheet>, host);
  });
}
