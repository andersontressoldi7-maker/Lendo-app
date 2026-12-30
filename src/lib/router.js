import { useEffect, useState } from 'preact/hooks';

export const go = (path) => { location.hash = path; };
export const back = () => (history.length > 1 ? history.back() : go('/'));

export function useHash() {
  const [h, set] = useState(location.hash);
  useEffect(() => {
    const on = () => { set(location.hash); scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return h.slice(1) || '/';
}

/** routes: [['/book/:id', Componente]] -> o componente recebe os parâmetros e a query como props. */
export function match(routes, url) {
  const [path, query = ''] = url.split('?');
  const parts = path.split('/');
  for (const [pattern, C] of routes) {
    const p = pattern.split('/');
    if (p.length !== parts.length) continue;
    const params = Object.fromEntries(new URLSearchParams(query));
    if (p.every((s, i) => (s[0] === ':' ? (params[s.slice(1)] = decodeURIComponent(parts[i])) : s === parts[i]))) return [C, params];
  }
  return null;
}
