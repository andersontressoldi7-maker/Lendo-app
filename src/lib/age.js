// Idade: o Lendo é só para maiores de 18.
import { Capacitor, registerPlugin } from '@capacitor/core';

const KEY = 'lendo-menor';
const AgeSignal = registerPlugin('AgeSignal');

export function ageFrom(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const now = new Date();
  return now.getFullYear() - y - (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d) ? 1 : 0);
}
// Quem informou menos de 18 não tenta de novo com outra data neste aparelho.
export const markUnderage = () => { try { localStorage.setItem(KEY, '1'); } catch { /* sem armazenamento */ } };
export const markedUnderage = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

/** true só quando a Play Store informa que a pessoa tem menos de 18. */
export async function storeSaysMinor() {
  if (!Capacitor.isNativePlatform()) return false;
  try { const { upper } = await AgeSignal.check(); return upper != null && upper < 18; } catch { return false; }
}
