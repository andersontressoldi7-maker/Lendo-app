// Selos ao lado do nome: criador do app, moderador, idade (só de adulto) e conta monitorada pelos pais.
// Tudo vem do banco, então ninguém consegue copiar mudando o próprio nome. De menor sem
// monitoramento não aparece nada.
import { useEffect, useState } from 'preact/hooks';
import { status } from '../lib/status.js';
import { sb } from '../lib/sb.js';

const cache = new Map(), waiting = new Map();
let queue = new Set(), timer = 0;

async function flush() {
  const ids = [...queue]; queue = new Set(); timer = 0;
  const { data } = await sb.rpc('people_badges', { ids }).then((r) => r, () => ({}));
  for (const id of ids) {
    const row = data?.find((r) => r.id === id) || null;
    if (data) cache.set(id, row);
    for (const done of waiting.get(id) || []) done(row);
    waiting.delete(id);
  }
}
function useBadge(id) {
  const [row, setRow] = useState(() => cache.get(id));
  useEffect(() => {
    setRow(cache.get(id));
    if (!id || cache.has(id)) return;
    let alive = true;
    waiting.set(id, [...(waiting.get(id) || []), (r) => alive && setRow(r)]);
    queue.add(id);
    timer ||= setTimeout(flush, 30);
    return () => { alive = false; };
  }, [id]);
  return row;
}

export function OwnerTag({ id, full }) {
  const badge = useBadge(id);
  return (
    <>
      {id && id === status.ownerId && <span class="owner-tag" title="Criador do app">★ {full ? 'Criador do app' : 'Criador'}</span>}
      {id && id !== status.ownerId && status.moderators?.includes(id) && <span class="mod-tag" title="Administração do Lendo">Moderador</span>}
      {badge?.age != null && <span class="age-tag">{badge.age} anos</span>}
      {badge?.monitored && <span class="guard-tag"><span aria-hidden="true">🛡 </span>{full ? 'Conta monitorada pelos pais' : 'Monitorada pelos pais'}</span>}
    </>
  );
}
