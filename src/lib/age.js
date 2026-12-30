// Idade: o Lendo é para 13 anos ou mais; até 16, publicar e conversar só com monitoramento dos pais.
import { Capacitor, registerPlugin } from '@capacitor/core';

const KEY = 'lendo-menor';
const AgeSignal = registerPlugin('AgeSignal');

export function ageFrom(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const now = new Date();
  return now.getFullYear() - y - (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d) ? 1 : 0);
}
// Quem informou menos de 13 não tenta de novo com outra data neste aparelho.
export const markUnderage = () => { try { localStorage.setItem(KEY, '1'); } catch { /* sem armazenamento */ } };
export const markedUnderage = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

/** Teto da faixa de idade informada pela Play Store; nulo quando ela não informa. */
export async function storeAge() {
  if (!Capacitor.isNativePlatform()) return null;
  try { return (await AgeSignal.check()).upper ?? null; } catch { return null; }
}
