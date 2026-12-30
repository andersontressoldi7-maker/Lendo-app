// Tema claro/escuro: claro por padrão; a pessoa troca pelo botão ou em Configurações.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
const KEY = 'lendo-tema';
const media = matchMedia('(prefers-color-scheme: dark)');
export const themeChoice = () => { try { return localStorage.getItem(KEY) || 'light'; } catch { return 'light'; } };
function apply() {
  const c = themeChoice();
  const dark = c === 'dark' || (c === 'auto' && media.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  dispatchEvent(new Event('tema'));
  if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
}
export function setTheme(c) { try { localStorage.setItem(KEY, c); } catch {} apply(); }
media.addEventListener('change', apply);
apply();
