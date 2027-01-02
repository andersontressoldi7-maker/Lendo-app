// Nome do bichinho: fica na conta (para valer em outro aparelho) e no aparelho (para aparecer na hora).
import { sb, me, q } from '../../lib/sb.js';

export const DEFAULT = 'Lia';
const key = () => 'lendo.bicho.nome.' + me.id;
export const localName = () => { try { return localStorage.getItem(key()) || ''; } catch { return ''; } };
export function keepName(v) {
  try { v ? localStorage.setItem(key(), v) : localStorage.removeItem(key()); } catch { /* sem armazenamento */ }
  dispatchEvent(new Event('bicho'));
}
export async function saveName(v) {
  const name = v.trim().slice(0, 20);
  if (!name) return;
  keepName(name);
  await q(sb.from('reading_prefs').upsert({ user_id: me.id, buddy_name: name }, { onConflict: 'user_id' }));
}

// Visual e jeito de falar. Sem escolha, fica neutro e sem acessórios.
const styleKey = () => 'lendo.bicho.visual.' + me.id;
export function localStyle() {
  try { const s = JSON.parse(localStorage.getItem(styleKey())); return { p: s?.p || 'neutro', a: Array.isArray(s?.a) ? s.a : [] }; } catch { return { p: 'neutro', a: [] }; }
}
export function keepStyle(style) {
  try { localStorage.setItem(styleKey(), JSON.stringify(style)); } catch { /* sem armazenamento */ }
  dispatchEvent(new Event('bicho'));
}
export async function saveStyle(style) {
  keepStyle(style);
  await q(sb.from('reading_prefs').upsert({ user_id: me.id, buddy_style: style }, { onConflict: 'user_id' }));
}
